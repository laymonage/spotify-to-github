import type { Client } from "./client.ts";
import { chunk, log } from "./functions.ts";

const NAME = "Liked Songs (Mirror)";
const DESCRIPTION =
  "Shareable Liked Songs playlist synchronised by spotify-to-github.";

type PlaylistItem = { item: { uri: string } | null };

export function isMirror(
  playlist: SpotifyApi.PlaylistObjectSimplified,
  userId: string,
) {
  return (
    playlist.owner.id === userId &&
    playlist.name.toLowerCase() === NAME.toLowerCase() &&
    !!playlist.description?.toLowerCase().includes("spotify-to-github")
  );
}

/** Makes the mirror playlist contain the same tracks as the saved tracks. */
export async function syncMirror(
  client: Client,
  mirror: SpotifyApi.PlaylistObjectSimplified | undefined,
  tracks: SpotifyApi.SavedTrackObject[],
) {
  const { id } =
    mirror ??
    (await client.request<SpotifyApi.CreatePlaylistResponse>(
      "POST",
      "/me/playlists",
      { name: NAME, description: DESCRIPTION },
    ));
  const path = `/playlists/${id}/items`;

  const items = await client.getAll<PlaylistItem>(path, {
    limit: 100,
    fields: "limit,total,items(item(uri))",
  });
  const mirrored = new Set(items.flatMap(({ item }) => item?.uri ?? []));
  const saved = new Set(tracks.map(({ track }) => track.uri));
  const removed = [...mirrored.difference(saved)];
  const added = [...saved.difference(mirrored)];

  // Changes to a playlist have to be made one at a time to keep their order.
  for (const uris of chunk(removed, 100)) {
    const items = uris.map((uri) => ({ uri }));
    await client.request("DELETE", path, { items });
  }
  for (const uris of chunk(added, 100)) {
    await client.request("POST", path, { uris });
  }
  log(
    `Mirrored saved tracks: ${added.length} added, ${removed.length} removed.`,
  );
}
