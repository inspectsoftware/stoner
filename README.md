# Stoner

A free, open-source Discord music bot. No paywalls, no vote walls, no premium tier. You host it yourself; everything runs from one `docker compose up`.

Built on [Lavalink v4](https://github.com/lavalink-devs/Lavalink) with [youtube-source](https://github.com/lavalink-devs/youtube-source), [LavaSrc](https://github.com/topi314/LavaSrc) and [LavaLyrics](https://github.com/topi314/LavaLyrics), plus discord.js, Postgres and Redis. Licensed under AGPL-3.0.

**Docs:** [Using the bot](docs/usage.md) · [Hosting it](docs/self-hosting.md)

## Features

- **Sources:** YouTube and YouTube Music; Spotify links (track, album, playlist, artist) even without Spotify keys; Apple Music, Deezer and Yandex Music. SoundCloud is [broken for now](docs/self-hosting.md#music-sources).
- **Player:** queue, skip, seek, restart, volume, shuffle, loop track/queue, move or remove tracks, and a now-playing card with buttons.
- **Status:** the bot's Discord profile shows the song it is playing, and its nickname in each server changes to that song and artist.
- **Effects:** bassboost (4 levels), nightcore, vaporwave, slowed, 8D, karaoke, tremolo, vibrato, low pass, speed, pitch, and an equalizer with presets.
- **Radio:** starts from a song, an artist or a genre and keeps the queue going; 👍 / 👎 and early skips steer it.
- **Autoplay:** plays similar songs when the queue runs out.
- **Extras:** live synced lyrics, saved playlists (per user and per server), a guess-the-song quiz, a sleep timer, play history and 24/7 mode.
- **Server controls:** an optional DJ role and vote skip.
- **Two ways in:** slash commands, or the `.s` prefix (`.s play <song>`).
- Queues and radio survive a restart.

## Quick start

You need a machine with [Docker](https://docs.docker.com/get-docker/) and about 1.5 GB of free memory.

1. In the [Discord Developer Portal](https://discord.com/developers/applications), create an application and add a bot. Copy the bot token and the application ID. To use the `.s` prefix, also turn on **Message Content Intent** on the Bot tab.
2. Clone this repository and create your settings:
   ```bash
   git clone https://github.com/inspectsoftware/stoner.git && cd stoner
   cp .env.example .env
   ```
3. In `.env`, fill in `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`, and replace both `change-me` passwords with long random strings (for example `openssl rand -hex 24`).
4. Let Lavalink write its plugins folder (it runs as user 322):
   ```bash
   mkdir -p lavalink/plugins && sudo chown 322:322 lavalink/plugins
   ```
5. Start everything:
   ```bash
   docker compose up -d --build
   docker compose logs -f bot
   ```
   Wait for `Lavalink node main connected`.
6. Invite the bot: `https://discord.com/oauth2/authorize?client_id=<DISCORD_CLIENT_ID>&scope=bot+applications.commands&permissions=70274048`
7. Join a voice channel and run `/play`.

If a song won't play, YouTube is probably blocking your server's IP: see [YouTube sign-in](docs/self-hosting.md#youtube-sign-in). The [hosting guide](docs/self-hosting.md) also covers every setting, other music sources, updates, backups and troubleshooting.

## Commands

| Area | Commands |
| --- | --- |
| Play | `/play`, `/queue`, `/nowplaying`, `/lyrics`, `/history` |
| Voice | `/join`, `/leave` |
| Control | `/pause`, `/resume`, `/skip`, `/stop`, `/seek`, `/restart`, `/volume`, `/shuffle`, `/loop`, `/remove`, `/move`, `/clear` |
| Effects | `/effect`, `/speed`, `/pitch`, `/eq`, `/reset` |
| Radio | `/radio` |
| Playlists | `/playlist` |
| Fun | `/quiz`, `/sleep` |
| Server | `/settings`, `/247` |

Every option, the `.s` prefix, radio, quiz and DJ rules are explained in [Using the bot](docs/usage.md).

## Development

The bot is TypeScript in `bot/`. Lavalink's config is `lavalink/application.yml`.

```bash
cd bot
npm install
npm test               # vitest
npm run build          # tsc
npm run db:generate    # after changing src/db/schema.ts
```

| Folder in `bot/src` | What is in it |
| --- | --- |
| `commands/` | One file per command or group; `index.ts` lists them all |
| `prefix/` | Turns `.s` messages into the same command calls |
| `interactions/` | Card buttons and quiz answers |
| `player/` | Queue, voice, now-playing card, status and nickname, effects, saving and restoring players |
| `radio/`, `quiz/`, `lyrics/`, `playlists/` | One feature each |
| `db/` | Postgres schema and the Redis connection |

Migrations in `bot/drizzle/` run when the bot starts.

Pull requests are welcome. Please run `npm test` and `npm run build` first, and keep changes focused.

## Roadmap

- A second bot instance, so music can play in two voice channels of one server
- Web dashboard

## License

[AGPL-3.0](LICENSE). If you run a modified version as a public bot, you have to share your changes under the same license.
