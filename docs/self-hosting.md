# Hosting Stoner

Start with the [quick start](../README.md#quick-start). This page covers the rest.

- [What runs](#what-runs)
- [Settings](#settings)
- [YouTube sign-in](#youtube-sign-in)
- [Music sources](#music-sources)
- [Discord permissions](#discord-permissions)
- [Update](#update)
- [Back up and restore](#back-up-and-restore)
- [Troubleshooting](#troubleshooting)

## What runs

| Service | Job |
| --- | --- |
| `bot` | The Discord bot |
| `lavalink` | Finds and streams the audio |
| `yt-cipher` | Decodes YouTube's stream signatures for Lavalink ([yt-cipher](https://github.com/kikkia/yt-cipher)) |
| `postgres` | Settings, playlists, history, favourites, radio ratings and quiz scores |
| `redis` | Queues, so they survive a restart, and skip votes |

No ports are published, so nothing is reachable from outside.

## Settings

All settings are in `.env`. Run `docker compose up -d` after changing it.

| Key | Meaning |
| --- | --- |
| `DISCORD_TOKEN` | Required. The bot token from the Developer Portal. |
| `DISCORD_CLIENT_ID` | Required. The application ID. |
| `DEV_GUILD_ID` | Optional. Registers slash commands only in this server, for testing. |
| `LAVALINK_PASSWORD` | Required. Any long random string. |
| `POSTGRES_PASSWORD` | Required. Use letters and digits only, because it becomes part of a URL. Choose it before the first start; see [Troubleshooting](#troubleshooting). |
| `YOUTUBE_OAUTH_ENABLED`, `YOUTUBE_REFRESH_TOKEN` | See [YouTube sign-in](#youtube-sign-in) |
| `COUNTRY_CODE` | Region for Spotify and Apple Music, `US` by default |
| `SPOTIFY_*`, `APPLE_MUSIC_*`, `DEEZER_*`, `YANDEX_*` | See [Music sources](#music-sources) |

Keep `.env` private. Anyone with the bot token controls your bot.

## YouTube sign-in

YouTube often blocks playback from data-center IPs ("This video requires login" in `docker compose logs lavalink`). If that happens, let Lavalink sign in with a Google account:

1. Set `YOUTUBE_OAUTH_ENABLED=true` in `.env` and run `docker compose up -d lavalink`.
2. `docker compose logs lavalink` shows a code. Enter it at https://www.google.com/device.
3. **Use a spare Google account, never your main one.** YouTube may suspend accounts used this way.
4. Lavalink then logs `Token retrieved successfully` with a refresh token (`1//…`). Put it in `YOUTUBE_REFRESH_TOKEN` and run `docker compose up -d lavalink` so you only do this once.

The YouTube plugin is pinned to a youtube-source snapshot that has fixes not yet released; switch `lavalink/application.yml` back to a release once one newer than 1.18.2 is out.

## Music sources

YouTube and YouTube Music work out of the box. Apple Music works too: Lavalink fetches its token on its own. The others need `*_ENABLED=true` and their keys in `.env`, then `docker compose up -d lavalink`.

| Source | `.env` keys | Where to get them |
| --- | --- | --- |
| Spotify | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_SP_DC` (optional) | Optional. Create an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard); Spotify only serves its API when the app owner has Premium. `sp_dc` is a cookie from open.spotify.com, only needed for Spotify lyrics. |
| Deezer | `DEEZER_ARL`, `DEEZER_MASTER_KEY` | `arl` is a cookie from deezer.com after you log in. For the master key, see the [LavaSrc README](https://github.com/topi314/LavaSrc#deezer). |
| Apple Music | `APPLE_MUSIC_TOKEN` (optional) | Leave empty to auto-fetch. Set it only if auto-fetch breaks. |
| Yandex Music | `YANDEX_TOKEN` | Follow the [LavaSrc guide](https://github.com/topi314/LavaSrc#yandex-music). The full catalogue needs a CIS country or Yandex Plus. |

With Spotify off, the bot still takes Spotify links: it reads the songs from Spotify's public embed page (up to 100) and plays each one from YouTube Music. A search on a source that isn't set up goes to YouTube Music. Spotify and Apple Music tracks play through a matching YouTube track (or Deezer, if that is set up). Use spare accounts for any cookies and tokens; they give access to the account.

> **SoundCloud is broken for now.** SoundCloud only serves AAC/HLS streams, which lavaplayer (up to 2.2.7) can't play. See [lavaplayer#204](https://github.com/lavalink-devs/lavaplayer/issues/204).

## Discord permissions

The invite link in the quick start asks for View Channels, Send Messages, Embed Links, Connect and Speak. If a channel overrides these for the bot's role, allow them there too.

The `.s` prefix needs **Message Content Intent** (Developer Portal → your application → Bot). Without it the bot runs on slash commands only.

The bot's status shows the song it is playing to everyone who shares a server with it. [Bot status and banner](usage.md#bot-status-and-banner) explains what it shows when several servers play music. The bot also changes its own banner in each server to the cover art; this needs no extra permission.

## Update

```bash
git pull
docker compose up -d --build
```

The bot saves queues before it stops and picks them up again when it starts. Database changes are applied on start.

## Back up and restore

Everything worth keeping is in Postgres. Save it to a file:

```bash
docker compose exec -T postgres pg_dump -U stoner stoner > stoner.sql
```

To restore on a new machine, load the file before the bot starts for the first time:

```bash
docker compose up -d --wait postgres
docker compose exec -T postgres psql -U stoner stoner < stoner.sql
docker compose up -d --build
```

`docker compose down` keeps your data. `docker compose down -v` deletes it.

## Troubleshooting

Look at the logs first: `docker compose logs --tail 100 bot` and `docker compose logs --tail 100 lavalink`.

| Problem | Fix |
| --- | --- |
| "This video requires login" in the Lavalink log | Set up [YouTube sign-in](#youtube-sign-in) |
| "The music server is offline" | Lavalink is still starting or has stopped. Wait a minute, then check its log. |
| Lavalink can't write or load its plugins | Run `sudo chown 322:322 lavalink/plugins`, then `docker compose restart lavalink` |
| `.s` commands do nothing | Turn on Message Content Intent in the Developer Portal, then `docker compose restart bot` |
| Slash commands only show up in one server | `DEV_GUILD_ID` is set. Empty it and run `docker compose up -d bot`. |
| No now-playing card | Give the bot View Channel, Send Messages and Embed Links in that text channel |
| `password authentication failed` in the bot log | `POSTGRES_PASSWORD` changed after the first start. Postgres keeps the old one, so put that back in `.env`. |
| "links aren't supported on this bot" | That [music source](#music-sources) isn't set up |
