# Stoner

A free, open-source Discord music bot. No paywalls, no voting walls. AGPL-3.0.

Built on Lavalink v4 + youtube-source, discord.js, Postgres and Redis.

## Run it

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/).
2. In the [Discord Developer Portal](https://discord.com/developers/applications): create an application, add a bot, copy its token and the application ID.
3. `cp .env.example .env` and fill in `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and new random values for `LAVALINK_PASSWORD` and `POSTGRES_PASSWORD`. Set `DEV_GUILD_ID` to your test server's ID so commands show up at once (global commands can take up to an hour).
4. Invite the bot: `https://discord.com/oauth2/authorize?client_id=<DISCORD_CLIENT_ID>&scope=bot+applications.commands&permissions=3165184`
5. `docker compose up -d --build`, then `docker compose logs -f bot` until you see `Lavalink node main connected`.

### YouTube sign-in (optional)

If YouTube starts asking to "confirm you're not a bot", set `YOUTUBE_OAUTH_ENABLED=true`, restart Lavalink and follow the device-code link in `docker compose logs lavalink`. Use a spare Google account. Lavalink prints a refresh token; put it in `YOUTUBE_REFRESH_TOKEN` so you only do this once.

## Music sources

YouTube, YouTube Music and SoundCloud work out of the box. Apple Music works too: Lavalink fetches its token on its own. The others need you to set `*_ENABLED=true` in `.env` and fill in their keys, then run `docker compose up -d lavalink`.

> **SoundCloud is broken in Lavalink 4.2.2.** SoundCloud now serves only AAC/HLS streams, and lavaplayer (up to 2.2.7) can't play them, so SoundCloud links and searches fail with "Did not detect any supported formats". See [lavaplayer#204](https://github.com/lavalink-devs/lavaplayer/issues/204). It will work again once a Lavalink release ships the fix.

| Source | `.env` keys | Where to get them |
| --- | --- | --- |
| Spotify | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_SP_DC` (optional) | Optional. Create an app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard); Spotify only serves its API when the app owner has Premium. `sp_dc` is a cookie from open.spotify.com (DevTools → Application → Cookies); it is only needed for lyrics. |
| Deezer | `DEEZER_ARL`, `DEEZER_MASTER_KEY` | `arl` is a cookie from deezer.com after you log in. The master decryption key is not published by Deezer; see the [LavaSrc README](https://github.com/topi314/LavaSrc#deezer). |
| Apple Music | `APPLE_MUSIC_TOKEN` (optional) | Leave it empty to auto-fetch. Set it only if auto-fetch breaks. |
| Yandex Music | `YANDEX_TOKEN` | Follow the [LavaSrc guide](https://github.com/topi314/LavaSrc#yandex-music). The token lasts a year. Full catalogue only from CIS countries or with Plus. |

Spotify and Apple Music links play through a matching track on YouTube (then Deezer). With Spotify off (`SPOTIFY_ENABLED=false`), the bot still takes Spotify track, album, playlist and artist links: it reads the songs from Spotify's public embed page (up to 100) and plays each from YouTube Music, and a Spotify search goes to YouTube Music. Any search source that isn't set up falls back to YouTube Music the same way. Deezer and Yandex play directly. Use spare accounts for the cookies and tokens; they give access to the account. `COUNTRY_CODE` sets the region for Spotify and Apple Music.

## Commands

Every command also works with the `.s` prefix: `.s play <song or link>`, `.s volume 80`, `.s playlist remove "road trip" 3`. Arguments go in the slash command's order. The last text argument takes the rest of the line, and you can name any argument (`source:deezer`, `genre:"2000s pop"`). `.s` alone lists the commands. The prefix needs **Message Content Intent** turned on in the Developer Portal (Bot tab); without it the bot runs with slash commands only.

| Area | Commands |
| --- | --- |
| Play | `/play` (links or search with autocomplete; optional `source:` picks where to search), `/queue`, `/nowplaying`, `/lyrics`, `/history` |
| Control | `/join` (your channel, or a channel ID/link/#mention; moves me if I am elsewhere), `/leave`, `/pause`, `/resume`, `/skip`, `/stop`, `/seek`, `/restart`, `/volume`, `/shuffle`, `/loop`, `/remove`, `/move`, `/clear` |
| Effects | `/effect` (bassboost low–extreme, nightcore, vaporwave, slowed, 8d, karaoke, tremolo, vibrato, lowpass, reset), `/speed`, `/pitch`, `/eq preset`, `/eq band`, `/reset` (all effects off) |
| Radio | `/radio start [song]`, `/radio artist`, `/radio genre`, `/radio favourites`, `/radio stop`, `/radio fav add/remove/list` |
| Playlists | `/playlist create/add/save/remove/play/show/list/delete`, each with `scope: mine` (default) or `server` |
| Fun | `/quiz start [rounds] [genre] [playlist]`, `/quiz stop`, `/quiz leaderboard`, `/sleep in/after-track/cancel` |
| Server | `/settings dj-role`, `/settings voteskip`, `/settings show`, `/247` (all need Manage Server) |

The now-playing card has pause, skip, loop, shuffle and stop buttons, volume down/up, plus 👍 / 👎. Queues and radio survive a bot restart.

When the last person leaves the bot's voice channel, it says so and leaves. With `/247` on it says it is staying instead. It also leaves a channel that has had nobody in it for a minute, and leaves 3 minutes after the queue ends.

## DJ role and vote skip

By default everyone can control playback. Set `/settings dj-role` to limit pause, stop, seek, volume, shuffle, loop, queue edits, effects, the sleep timer and stopping radio to that role and admins. Anyone alone with the bot counts as a DJ.

Skipping: DJs and whoever queued the track skip at once. With `/settings voteskip enabled:true`, everyone else votes (50% of listeners by default). Server playlists can only be edited by DJs and admins.

## Lyrics

`/lyrics` posts lyrics for the current track. When synced lyrics exist it keeps one message updated to the current line (every 5 seconds) and follows the queue; `live:false` posts them once. Lyrics come from Spotify (needs `SPOTIFY_SP_DC`), Deezer, Yandex Music, YouTube Music and LRCLIB.

## Music quiz

`/quiz start` plays 20-second clips in your voice channel. Press **Answer** and type the title: 3 points plus up to 2 for speed, and the first correct title ends the round. The artist alone is worth 1 point. Songs come from a playlist, a genre search, or the server's play history (topped up with popular songs). Scores add up on `/quiz leaderboard`.

## Radio

When the queue runs out, radio adds 5 more tracks similar to something that played recently. It looks for them in this order: the source's own recommendations (Deezer, Yandex, Spotify mixes), then Spotify by ISRC, then the YouTube mix for the track. Artist and genre radio also mix in search results for that artist or genre, so they don't drift.

It learns per server:

- 👍 on the card, or a track played to the end, makes that artist (and track) more likely.
- 👎, or skipping in the first 30 seconds, makes them less likely. Enough dislikes ban a track or artist from radio.
- Your favourite artists (`/radio fav add`) get a boost when you started the radio.

It skips anything played in the last 50 tracks, livestreams, clips under a minute and mixes over 12 minutes, and plays at most 2 songs by one artist per batch.

## Development

```
cd bot
npm install
npm test
npm run build
npm run db:generate   # after changing src/db/schema.ts
```

## Roadmap

- Web dashboard
