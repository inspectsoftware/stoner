# Using Stoner

Join a voice channel and run `/play` with a song name or a link. The bot joins you, starts playing, and posts a card with buttons. Run `/play` again to add more to the queue.

- [Commands](#commands)
- [Prefix commands](#prefix-commands)
- [Now-playing card](#now-playing-card)
- [Bot status and nickname](#bot-status-and-nickname)
- [Effects](#effects)
- [Radio](#radio)
- [Playlists](#playlists)
- [Lyrics](#lyrics)
- [Music quiz](#music-quiz)
- [DJ role and vote skip](#dj-role-and-vote-skip)
- [When the bot leaves](#when-the-bot-leaves)

## Commands

`<angle brackets>` are required, `[square brackets]` are optional.

### Play

| Command | What it does |
| --- | --- |
| `/play <query> [source]` | Plays a link or a search, or adds it to the queue. Suggestions appear as you type. Searches use YouTube Music unless you pick a `source`; links pick their own. The reply shows the cover art, length, source and place in the queue. |
| `/queue [page]` | Shows the queue, 10 tracks a page |
| `/nowplaying` | Posts a fresh now-playing card |
| `/lyrics [live]` | Shows [lyrics](#lyrics) for the current track |
| `/history` | Shows the last 15 songs played in this server |

### Voice

| Command | What it does |
| --- | --- |
| `/join [channel]` | Brings the bot to your channel, or to a channel ID, link or #mention. Moves it if it is elsewhere. |
| `/leave` | Disconnects the bot and clears the queue |

### Control

| Command | What it does |
| --- | --- |
| `/pause`, `/resume` | Pauses or resumes |
| `/skip` | Skips the current track, or counts as a [vote](#dj-role-and-vote-skip) |
| `/stop` | Stops, clears the queue and leaves |
| `/seek <time>` | Jumps to a time, such as `1:23` or `83` (seconds) |
| `/restart` | Plays the current track again from the start |
| `/volume <percent>` | 0 to 150. A new session starts at 80. |
| `/shuffle` | Shuffles the queue |
| `/loop <mode>` | `off`, `track` or `queue` |
| `/remove <position>` | Removes a track; positions are the numbers in `/queue` |
| `/move <from> <to>` | Moves a track to another position |
| `/clear` | Removes every upcoming track and keeps the current one playing |

### Fun

| Command | What it does |
| --- | --- |
| `/quiz start`, `/quiz stop`, `/quiz leaderboard` | [Music quiz](#music-quiz) |
| `/sleep in <minutes>` | Stops the music and leaves after 1 to 720 minutes |
| `/sleep after-track` | Stops when the current track ends |
| `/sleep cancel` | Cancels the sleep timer |

### Server

These need the **Manage Server** permission.

| Command | What it does |
| --- | --- |
| `/settings dj-role [role]` | Limits playback control to a [DJ role](#dj-role-and-vote-skip). Leave `role` empty to let everyone in again. |
| `/settings voteskip <enabled> [percent]` | Turns vote skip on or off and sets the share of listeners needed |
| `/settings show` | Shows the current settings |
| `/247 <enabled>` | Keeps the bot in your voice channel around the clock, also after a restart |

`/effect`, `/speed`, `/pitch`, `/eq`, `/reset`, `/radio` and `/playlist` have their own sections below.

## Prefix commands

Every command also works as a message that starts with `.s`:

```
.s play fakemink music and me
.s volume 80
.s playlist remove "road trip" 3
.s play source:deezer daft punk
.s quiz start genre:"2000s pop"
```

- Arguments go in the same order as in the slash command.
- The last text argument takes the rest of the line. Put quotes around other names with spaces.
- Any argument can be named, like `source:deezer`.
- `.s` on its own lists the commands.
- Replies that only you see with a slash command are visible to everyone with `.s`.

If `.s` does nothing, the bot's owner has to turn on [Message Content Intent](self-hosting.md#troubleshooting).

## Now-playing card

The bot posts a card in the text channel for each track, with the cover art, artist, source and who asked for it, and keeps its progress up to date.

| Button | Action |
| --- | --- |
| ⏸️ / ▶️ | Pause or resume |
| ⏭️ | Skip, or vote to skip |
| 🔁 | Switch loop between off, track and queue |
| 🔀 | Shuffle the queue |
| ⏹️ | Stop and leave |
| 👍 / 👎 | Rate the track; this steers [radio](#radio) |
| 🔉 / 🔊 | Volume down or up by 10 |

## Bot status and nickname

While a song plays, the bot's profile shows **Listening to** the song and its artist. The status follows within about 5 seconds and clears when the music is paused or stops. Quiz songs never appear in it.

A Discord bot has one status for all its servers. If music plays in more than one server, it shows "music in 3 servers" instead of a song. With only one server playing, people in the bot's other servers can see that song.

The bot also renames itself to the song and its artist, so people outside the voice channel can see what is playing. Each server sees its own song. Long names are cut to Discord's limit of 32 characters, and the artist is left out when the title already has it. The old nickname comes back when the music is paused or stops, and quiz songs never appear. Each change adds an entry to the server's audit log.

## Effects

| Command | What it does |
| --- | --- |
| `/effect <name> [level]` | Turns an effect on, or off if it is on: `bassboost`, `nightcore`, `vaporwave`, `slowed`, `8d`, `karaoke`, `tremolo`, `vibrato`, `lowpass`. `level` is for bassboost: `low`, `medium` (default), `high`, `extreme`. |
| `/speed <value>` | 0.5 to 2, without changing the pitch |
| `/pitch <value>` | 0.5 to 2, without changing the speed |
| `/eq preset <name>` | `flat`, `music`, `rock`, `classic`, `pop`, `electronic`, `full`, `gaming` |
| `/eq band <band> <gain>` | Sets one of 15 bands (0 is the lowest) from -0.25 to 1; 0 is neutral |
| `/reset` | Turns everything above off |

Bassboost uses the equalizer, so it replaces an `/eq` preset and the other way round.

## Radio

Radio keeps the queue going with similar songs.

| Command | What it does |
| --- | --- |
| `/radio start [song]` | From a song, or from what is playing |
| `/radio artist <name>` | Around an artist |
| `/radio genre <name>` | For a genre, such as `lofi` or `synthwave` |
| `/radio favourites` | From one of your favourites, picked at random |
| `/radio stop` | Turns off radio and [autoplay](#autoplay); queued tracks stay |
| `/radio fav add <kind> <name>`, `/radio fav remove <kind> <name>`, `/radio fav list` | Manages your favourite artists and genres |

When the queue runs out, radio adds 5 more tracks similar to something that played recently. It looks for them in this order: the source's own recommendations (Deezer, Yandex, Spotify mixes), then Spotify by ISRC, then the YouTube mix for the track. Artist and genre radio also mix in search results for that artist or genre, so they don't drift.

It learns per server:

- 👍 on the card, or a track played to the end, makes that artist (and track) more likely.
- 👎, or skipping in the first 30 seconds, makes them less likely. Enough dislikes ban a track or artist from radio.
- Your favourite artists get a boost when you started the radio.

It skips anything played in the last 50 tracks, livestreams, clips under a minute and mixes over 12 minutes, and plays at most 2 songs by one artist per batch.

### Autoplay

When the queue runs out and radio is off, the bot keeps going by itself: it picks a random one of the 5 best matches for what played recently, one song at a time. Anything you queue plays right after the current song. Likes, skips and the limits above count here too.

Autoplay is on by default. `/radio stop` turns it off until the bot leaves the channel or someone starts a radio. It also stops when nobody is listening, when it finds nothing similar, or when 3 songs in a row fail to load.

## Playlists

| Command | What it does |
| --- | --- |
| `/playlist create <name>` | Creates an empty playlist |
| `/playlist add <name> [song]` | Adds a song, a link, a whole playlist link, or what is playing if you leave `song` empty |
| `/playlist save <name>` | Adds the current track and the whole queue |
| `/playlist play <name> [shuffle]` | Queues the playlist |
| `/playlist show <name> [page]` | Lists its tracks |
| `/playlist remove <name> <position>` | Removes a track; positions are the numbers in `/playlist show` |
| `/playlist list` | Lists your playlists |
| `/playlist delete <name>` | Deletes a playlist |

All of them take `scope`: `mine` (default) or `server`. Your own playlists follow you to every server the bot is in. Everyone can play server playlists, but only DJs and admins can edit them. You can have 25 playlists, a server can have 25, and each holds up to 500 tracks.

## Lyrics

`/lyrics` posts lyrics for the current track. When synced lyrics exist it keeps one message updated to the current line (every 5 seconds) and follows the queue; `live:false` posts them once. Lyrics come from Spotify, Deezer, Yandex Music, YouTube Music and LRCLIB, depending on [what the host set up](self-hosting.md#music-sources).

## Music quiz

`/quiz start [rounds] [genre] [playlist]` plays 20-second clips in your voice channel, for 3 to 20 rounds (10 by default). Stop the music first.

Press **Answer** and type the title: 3 points plus up to 2 for speed, and the first correct title ends the round. The artist alone is worth 1 point. You get 5 guesses per round.

Songs come from a playlist, a genre search, or the server's play history (topped up with popular songs). Scores add up on `/quiz leaderboard`. Whoever started the quiz, a DJ or an admin can end it with `/quiz stop`.

## DJ role and vote skip

By default everyone in the bot's voice channel can control playback. Once `/settings dj-role` is set, only that role and people with Manage Server can:

- pause, resume, stop, seek, restart, loop and change the volume
- shuffle, move, remove and clear the queue
- change effects
- set the sleep timer and stop radio or autoplay
- move or disconnect the bot while others listen

Anyone alone with the bot counts as a DJ.

DJs and whoever queued a track skip at once. With `/settings voteskip enabled:true`, everyone else votes (50% of listeners by default). With a DJ role and no vote skip, everyone else can't skip.

## When the bot leaves

- When the last person leaves the voice channel, the bot says so and leaves too.
- When nobody has been in its channel for a minute.
- 3 minutes after the music ends. With [autoplay](#autoplay) on, that only happens when it finds nothing to play.

With `/247` on it stays in all these cases.
