interface SavedTrackSimplified {
  id: string;
  name: string;
  added_at: string;
  popularity: number;
  url: string;
  duration_ms: number;
  explicit: boolean;
  preview_url: string | null;
  album: {
    id: string;
    name: string;
    release_date: string;
    image_url: string;
    url: string;
  };
  artists: Array<{
    id: string;
    name: string;
    url: string;
  }>;
}

interface SavedAlbumSimplified {
  id: string;
  name: string;
  added_at: string;
  popularity: number;
  url: string;
  image_url: string;
  type: SpotifyApi.AlbumObjectSimplified["album_type"];
  total_tracks: number;
  release_date: string;
  genres: string[];
  artists: Array<{
    id: string;
    name: string;
    url: string;
  }>;
}

export function simplifySavedTrack(
  saved: SpotifyApi.SavedTrackObject,
): SavedTrackSimplified {
  return {
    id: saved.track.id,
    name: saved.track.name,
    added_at: saved.added_at,
    popularity: saved.track.popularity,
    duration_ms: saved.track.duration_ms,
    explicit: saved.track.explicit,
    url: saved.track.external_urls.spotify,
    preview_url: saved.track.preview_url,
    album: {
      id: saved.track.album.id,
      name: saved.track.album.name,
      release_date: saved.track.album.release_date,
      image_url: saved.track.album.images[0]?.url ?? "",
      url: saved.track.album.external_urls.spotify,
    },
    artists: saved.track.artists.map((a) => ({
      id: a.id,
      name: a.name,
      url: a.external_urls.spotify,
    })),
  };
}

export function simplifySavedAlbum(
  saved: SpotifyApi.SavedAlbumObject,
): SavedAlbumSimplified {
  return {
    id: saved.album.id,
    name: saved.album.name,
    added_at: saved.added_at,
    type: saved.album.album_type,
    total_tracks: saved.album.total_tracks,
    url: saved.album.external_urls.spotify,
    image_url: saved.album.images[0]?.url ?? "",
    release_date: saved.album.release_date,
    artists: saved.album.artists.map((a) => ({
      id: a.id,
      name: a.name,
      url: a.external_urls.spotify,
    })),
    genres: saved.album.genres,
    popularity: saved.album.popularity,
  };
}
