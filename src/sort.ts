function compareString(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

type NamedEntity = { name: string; id: string };

export function compareNamedEntity(a: NamedEntity, b: NamedEntity) {
  return compareString(a.name, b.name) || compareString(a.id, b.id);
}

function compareDateString(a: string, b: string): number {
  return new Date(b).getTime() - new Date(a).getTime();
}

function compareSaved<
  T extends
    | SpotifyApi.SavedAlbumObject
    | SpotifyApi.SavedTrackObject
    | SpotifyApi.SavedShowObject
    | SpotifyApi.SavedEpisodeObject,
>(a: T, b: T): number {
  return compareDateString(a.added_at, b.added_at);
}

export function compareTrack(
  a: SpotifyApi.SavedTrackObject,
  b: SpotifyApi.SavedTrackObject,
): number {
  return (
    compareSaved(a, b) ||
    compareNamedEntity(a.track.artists[0], b.track.artists[0]) ||
    compareNamedEntity(a.track.album, b.track.album) ||
    a.track.disc_number - b.track.disc_number ||
    a.track.track_number - b.track.track_number
  );
}

export function compareAlbum(
  a: SpotifyApi.SavedAlbumObject,
  b: SpotifyApi.SavedAlbumObject,
): number {
  return (
    compareSaved(a, b) ||
    compareNamedEntity(a.album.artists[0], b.album.artists[0]) ||
    compareNamedEntity(a.album, b.album)
  );
}

export function compareEpisode(
  a: SpotifyApi.SavedEpisodeObject,
  b: SpotifyApi.SavedEpisodeObject,
): number {
  return (
    compareSaved(a, b) ||
    compareNamedEntity(a.episode.show, b.episode.show) ||
    compareDateString(a.episode.release_date, b.episode.release_date)
  );
}

export function compareShow(
  a: SpotifyApi.SavedShowObject,
  b: SpotifyApi.SavedShowObject,
): number {
  return compareSaved(a, b) || compareNamedEntity(a.show, b.show);
}

export function comparePlaylist(
  a: SpotifyApi.PlaylistObjectSimplified,
  b: SpotifyApi.PlaylistObjectSimplified,
): number {
  return (
    compareString(a.owner.display_name || "", b.owner.display_name || "") ||
    compareString(a.owner.id, b.owner.id) ||
    compareNamedEntity(a, b)
  );
}
