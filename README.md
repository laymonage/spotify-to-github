# spotify-to-github

Save your Spotify data into a GitHub repository, updated daily by GitHub
Actions.

To use this repository with your Spotify account, click on "Use this template"
and "Create a new repository". Then, go to the repository's "Settings >
Actions > General > Workflow permissions" and enable "Read and write
permissions". Finally, go to "Settings > Secrets and Variables > Actions" and
configure the following secrets:

- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `SPOTIFY_REFRESH_TOKEN`

For more details on how to obtain those values, see
[Spotify Web API docs][spotify-api]. The refresh token needs the following
scopes:

- `playlist-modify-private`
- `playlist-modify-public`
- `playlist-read-collaborative`
- `playlist-read-private`
- `user-follow-read`
- `user-library-read`
- `user-read-playback-position`
- `user-read-private`
- `user-top-read`

Refresh tokens [expire after 6 months][token-expiration]. When the workflow
fails with `invalid_grant`, authorize the app again and update the secret.

For playlists, you can set the `SPOTIFY_PUBLIC_PLAYLISTS_ONLY` variable to
`true` if you only want to save public playlists. Otherwise, all playlists will
be saved.

Your saved tracks are also synchronised to a "Liked Songs (Mirror)" playlist on
your account, as Spotify does not let you share the original.

The workflow is run every day to update the data, but you can trigger it
[manually][manual-workflow] or by pushing a new commit to the repository. The
data can then be found inside the `data` directory on the `data` branch. Some
noisy fields, such as `available_markets`, are left out to keep the history
small.

Saved tracks that can't be played in your country are listed in
`unavailable.json`, so its history shows when a track disappears or comes back.

## Development

With [Node.js][node] 24 or later, put the secrets in a `.env` file and run
`npm start`. The data will be written to the `data` directory.

To lint the code, run `npm install` once, then `npm run lint`.

The `data` branch is large, so clone with `--single-branch` if you only need the
code.

[spotify-api]: https://developer.spotify.com/documentation/web-api/
[token-expiration]: https://developer.spotify.com/blog/2026-06-18-refresh-token-expiration
[node]: https://nodejs.org
[manual-workflow]: https://docs.github.com/en/actions/managing-workflow-runs/manually-running-a-workflow
