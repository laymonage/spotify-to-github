import { createClient } from "./client.ts";
import { log } from "./functions.ts";
import {
  getPlaylists,
  saveAlbums,
  saveEpisodes,
  saveFollowing,
  savePlaylists,
  saveProfile,
  saveShows,
  saveTopItems,
  saveTracks,
  saveUnavailable,
} from "./library.ts";
import { isMirror, syncMirror } from "./mirror.ts";

function getEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const client = await createClient(
  getEnv("SPOTIFY_CLIENT_ID"),
  getEnv("SPOTIFY_CLIENT_SECRET"),
  getEnv("SPOTIFY_REFRESH_TOKEN"),
);
const publicOnly = process.env.SPOTIFY_PUBLIC_PLAYLISTS_ONLY === "true";

const [me, playlists, tracks] = await Promise.all([
  saveProfile(client),
  getPlaylists(client),
  saveTracks(client),
  saveAlbums(client),
  saveEpisodes(client),
  saveFollowing(client),
  saveShows(client),
  saveTopItems(client, "artists", "short_term"),
  saveTopItems(client, "artists", "medium_term"),
  saveTopItems(client, "artists", "long_term"),
  saveTopItems(client, "tracks", "short_term"),
  saveTopItems(client, "tracks", "medium_term"),
  saveTopItems(client, "tracks", "long_term"),
]);

const mirror = playlists.find((playlist) => isMirror(playlist, me.id));
await Promise.all([
  saveUnavailable(client, me.country),
  savePlaylists(
    client,
    publicOnly ? playlists.filter((playlist) => playlist.public) : playlists,
    mirror,
  ),
]);

// Only touch the user's account once everything has been saved.
await syncMirror(client, mirror, tracks);

log("Done!");
