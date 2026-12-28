import type { Client } from "./client.ts";
import { log, writeJSON } from "./functions.ts";
import { simplifySavedAlbum, simplifySavedTrack } from "./simplify.ts";
import {
  compareAlbum,
  compareEpisode,
  compareNamedEntity,
  comparePlaylist,
  compareShow,
  compareTrack,
} from "./sort.ts";

type Playlist = SpotifyApi.PlaylistObjectFull & {
  // The replacement for `tracks`, not in @types/spotify-api yet.
  items: SpotifyApi.PlaylistTrackResponse;
};

export async function saveProfile(client: Client) {
  // Strip email from profile data to prevent exposure.
  const { email: _email, ...me } =
    await client.get<SpotifyApi.CurrentUsersProfileResponse>("/me");
  await writeJSON("me", me);
  log(`Logged in as ${me.display_name} (${me.id}).`);
  return me;
}

export async function saveTracks(client: Client) {
  const tracks = await client.getAll<SpotifyApi.SavedTrackObject>("/me/tracks");
  tracks.sort(compareTrack);

  const total = tracks.length;
  await writeJSON("tracks", { total, tracks });
  await writeJSON("tracks_simplified", {
    total,
    tracks: tracks.map(simplifySavedTrack),
  });
  log(`Saved ${total} tracks.`);
  return tracks;
}

/** Saves the saved tracks that can't be played in the given country. */
export async function saveUnavailable(client: Client, market: string) {
  // available_markets is not reliable for this, as it's empty for old tracks
  // that Spotify replaces with a newer copy when played. Requesting a market
  // applies the replacement, with the original track in linked_from.
  const saved = await client.getAll<SpotifyApi.SavedTrackObject>("/me/tracks", {
    market,
  });
  const tracks = saved
    .filter(({ track }) => track.is_playable === false)
    .sort(compareTrack)
    .map(({ added_at, track }) => ({
      id: track.linked_from?.id ?? track.id,
      name: track.name,
      artists: track.artists.map(({ name }) => name).join(", "),
      album: track.album.name,
      added_at,
    }));

  await writeJSON("unavailable", { total: tracks.length, market, tracks });
  log(`Saved ${tracks.length} unavailable tracks (${market}).`);
}

export async function saveAlbums(client: Client) {
  const albums = await client.getAll<SpotifyApi.SavedAlbumObject>("/me/albums");
  albums.sort(compareAlbum);

  const total = albums.length;
  await writeJSON("albums", { total, albums });
  await writeJSON("albums_simplified", {
    total,
    albums: albums.map(simplifySavedAlbum),
  });
  log(`Saved ${total} albums.`);
}

export async function saveEpisodes(client: Client) {
  const episodes =
    await client.getAll<SpotifyApi.SavedEpisodeObject>("/me/episodes");
  episodes.sort(compareEpisode);

  await writeJSON("episodes", { total: episodes.length, episodes });
  log(`Saved ${episodes.length} episodes.`);
}

export async function saveTopItems(
  client: Client,
  type: "artists" | "tracks",
  timeRange: "short_term" | "medium_term" | "long_term",
) {
  // Only the first 50 items are meant to be available, but an offset of 49 is
  // still accepted, which gives 49 more.
  const pages = await Promise.all(
    [
      { limit: 49, offset: 0 },
      { limit: 50, offset: 49 },
    ].map((query) =>
      client.get<SpotifyApi.PagingObject<object>>(`/me/top/${type}`, {
        ...query,
        time_range: timeRange,
      }),
    ),
  );
  const items = pages.flatMap((page) => page.items);

  await writeJSON(`top/${type}/${timeRange}`, {
    total: items.length,
    [type]: items,
  });
  log(`Saved ${items.length} top ${type} (${timeRange}).`);
}

export async function saveFollowing(client: Client) {
  const artists: SpotifyApi.ArtistObjectFull[] = [];
  let after: string | null = null;
  do {
    const response: SpotifyApi.UsersFollowedArtistsResponse = await client.get(
      "/me/following",
      { type: "artist", limit: 50, ...(after && { after }) },
    );
    artists.push(...response.artists.items);
    after = response.artists.cursors.after;
  } while (after);
  artists.sort(compareNamedEntity);

  await writeJSON("following", { total: artists.length, artists });
  log(`Saved ${artists.length} followed artists.`);
}

export async function saveShows(client: Client) {
  const shows = await client.getAll<SpotifyApi.SavedShowObject>("/me/shows");
  shows.sort(compareShow);
  await writeJSON("shows", { total: shows.length, shows });

  await Promise.all(
    shows.map(async ({ show: { id } }) => {
      const { episodes: firstPage, ...show } =
        await client.get<SpotifyApi.ShowObjectFull>(`/shows/${id}`);
      const episodes = await client.getRest(`/shows/${id}/episodes`, firstPage);
      await writeJSON(`shows/${id}`, { ...show, episodes });
    }),
  );
  log(`Saved ${shows.length} shows.`);
}

export async function getPlaylists(client: Client) {
  const playlists =
    await client.getAll<SpotifyApi.PlaylistObjectSimplified>("/me/playlists");
  // Spotify may repeat the last playlist of a page at the start of the next.
  const unique = new Map(playlists.map((playlist) => [playlist.id, playlist]));
  return [...unique.values()].sort(comparePlaylist);
}

export async function savePlaylists(
  client: Client,
  playlists: SpotifyApi.PlaylistObjectSimplified[],
  mirror?: SpotifyApi.PlaylistObjectSimplified,
) {
  await writeJSON("playlists", { total: playlists.length, playlists });

  // The mirror has the same tracks as the saved tracks, so only list it.
  const others = playlists.filter((playlist) => playlist !== mirror);

  await Promise.all(
    others.map(async ({ id }) => {
      const {
        items: firstPage,
        tracks: _tracks,
        ...playlist
      } = await client.get<Playlist>(`/playlists/${id}`);
      const tracks = await client.getRest(`/playlists/${id}/items`, firstPage);
      await writeJSON(`playlists/${id}`, { ...playlist, tracks });
    }),
  );
  log(`Saved ${playlists.length} playlists.`);
}
