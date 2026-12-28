import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Large or frequently changing fields that would only bloat the data's history.
const OMITTED_FIELDS = new Set(["available_markets", "href", "snapshot_id"]);

export function log(message: string) {
  console.log(`[${new Date().toISOString()}]: ${message}`);
}

export async function writeJSON(name: string, data: object) {
  const path = `data/${name}.json`;
  await mkdir(dirname(path), { recursive: true });
  const json = JSON.stringify(
    data,
    (key, value) => (OMITTED_FIELDS.has(key) ? undefined : value),
    2,
  );
  await writeFile(path, `${json}\n`);
}

export function* chunk<T>(arr: T[], n: number) {
  for (let i = 0; i < arr.length; i += n) {
    yield arr.slice(i, i + n);
  }
}

/** Returns a function that runs at most `max` of the given tasks at a time. */
export function createLimiter(max: number) {
  const waiting: (() => void)[] = [];
  let active = 0;

  return async <T>(task: () => Promise<T>) => {
    if (active < max) active++;
    else await new Promise<void>((resolve) => waiting.push(resolve));

    try {
      return await task();
    } finally {
      // Hand over the slot to the next task, if any.
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}
