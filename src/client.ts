import { setTimeout as sleep } from "node:timers/promises";
import { createLimiter, log } from "./functions.ts";

const API_URL = "https://api.spotify.com/v1";
const TOKEN_URL = "https://accounts.spotify.com/api/token";

const MAX_CONCURRENCY = 4;
const MAX_ATTEMPTS = 5;
const MAX_RETRY_AFTER = 60;
const TIMEOUT = 30_000;

type Method = "GET" | "POST" | "DELETE";
type Query = Record<string, string | number>;
type Page<T> = Pick<SpotifyApi.PagingObject<T>, "items" | "limit" | "total">;

class ResponseError extends Error {
  status: number;
  retryAfter: number;

  constructor(name: string, response: Response, body: string) {
    super(`${name} failed (${response.status}): ${body}`);
    this.status = response.status;
    this.retryAfter = Number(response.headers.get("Retry-After"));
  }
}

async function getAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string,
) {
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) {
    // invalid_grant means the refresh token has been revoked or has expired,
    // which happens 6 months after it was authorized.
    throw new ResponseError("Token refresh", response, await response.text());
  }
  const { access_token } = await response.json();
  return access_token as string;
}

export type Client = Awaited<ReturnType<typeof createClient>>;

export async function createClient(
  clientId: string,
  clientSecret: string,
  refreshToken: string,
) {
  const accessToken = await getAccessToken(
    clientId,
    clientSecret,
    refreshToken,
  );
  const limit = createLimiter(MAX_CONCURRENCY);
  // The rate limit applies to the whole app, so pause all requests when hit.
  let resumeAt = 0;

  async function send<T>(method: Method, path: string, body?: object) {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new ResponseError(`${method} ${path}`, response, text);
    }
    return (await response.json()) as T;
  }

  async function sendWithRetry<T>(method: Method, path: string, body?: object) {
    for (let attempt = 1; ; attempt++) {
      while (resumeAt > Date.now()) await sleep(resumeAt - Date.now());

      try {
        return await send<T>(method, path, body);
      } catch (error) {
        const { status = 0, retryAfter = 0 } =
          error instanceof ResponseError ? error : {};
        const isRateLimited = status === 429;
        // Other failed writes may have gone through, so don't repeat them.
        const isTransient = method === "GET" && (!status || status >= 500);

        if (
          !(isRateLimited || isTransient) ||
          attempt === MAX_ATTEMPTS ||
          retryAfter > MAX_RETRY_AFTER
        ) {
          throw error;
        }

        const delay = retryAfter || 2 ** (attempt - 1);
        const reason = isRateLimited ? "Rate limited" : `${error}`;
        log(`${reason}, retrying ${path} in ${delay}s…`);
        if (isRateLimited) {
          resumeAt = Math.max(resumeAt, Date.now() + delay * 1000);
        } else {
          await sleep(delay * 1000);
        }
      }
    }
  }

  async function request<T>(method: Method, path: string, body?: object) {
    return limit(() => sendWithRetry<T>(method, path, body));
  }

  async function get<T>(path: string, query: Query = {}) {
    const params = new URLSearchParams(
      Object.entries(query).map(([key, value]) => [key, `${value}`]),
    );
    return request<T>("GET", params.size ? `${path}?${params}` : path);
  }

  /** Gets all items of a paginated endpoint, given its first page. */
  async function getRest<T>(path: string, first: Page<T>, query: Query = {}) {
    const pages: Promise<Page<T>>[] = [];
    const { limit, total } = first;
    for (let offset = limit; offset < total; offset += limit) {
      pages.push(get(path, { ...query, limit, offset }));
    }
    const rest = await Promise.all(pages);
    return [first, ...rest].flatMap(({ items }) => items);
  }

  async function getAll<T>(path: string, query: Query = {}) {
    const first = await get<Page<T>>(path, { limit: 50, ...query });
    return getRest(path, first, query);
  }

  return { request, get, getRest, getAll };
}
