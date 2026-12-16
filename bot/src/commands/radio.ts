import { EmbedBuilder, MessageFlags, type ChatInputCommandInteraction } from "discord.js";
import type { Track } from "lavalink-client";
import { lavalink, type Requester } from "../client.js";
import { controlFor, UserError } from "../player/guard.js";
import { refreshCard } from "../player/nowPlaying.js";
import { joinVoice, search, voiceChannelFor } from "../player/session.js";
import { startRadio, stopRadio, type RadioKind } from "../radio/radio.js";
import { normalizeArtist } from "../radio/scoring.js";
import { addFav, listFavs, removeFav, type FavKind } from "../radio/store.js";
import { slash, type Command } from "./types.js";

const KINDS = [
  { name: "artist", value: "artist" },
  { name: "genre", value: "genre" },
];

async function firstTrack(query: string, requester: Requester, preferArtist?: string): Promise<Track> {
  const result = await search(query, /^https?:\/\//i.test(query) ? undefined : "ytmsearch", requester);
  const wanted = preferArtist && normalizeArtist(preferArtist);
  const track = result.tracks.find((t) => wanted && normalizeArtist(t.info.author) === wanted) ?? result.tracks[0];
  if (!track) throw new UserError(`Nothing found for "${query}".`);
  return track;
}

async function begin(i: ChatInputCommandInteraction<"cached">, kind: RadioKind, label: string, seed: Track | null) {
  const voice = voiceChannelFor(i);
  const player = await joinVoice(i, voice.id);
  const requester: Requester = { id: i.user.id, username: i.user.username };
  const added = await startRadio(player, { kind, label, startedBy: requester }, seed);
  await refreshCard(player);
  if (!added && !seed) throw new UserError("Couldn't find anything similar. Try another song.");
  return i.editReply(`📻 Radio on: **${label}**. 👍 and 👎 on the now-playing card steer what comes next.`);
}

async function run(i: ChatInputCommandInteraction<"cached">) {
  const group = i.options.getSubcommandGroup();
  const sub = i.options.getSubcommand();
  const requester: Requester = { id: i.user.id, username: i.user.username };

  if (group === "fav") {
    if (sub === "list") {
      const favs = await listFavs(i.user.id);
      const line = (kind: FavKind) => favs.filter((f) => f.kind === kind).map((f) => f.value).join(", ") || "none";
      return i.reply({
        embeds: [new EmbedBuilder().setTitle("Your favourites").setDescription(`**Artists:** ${line("artist")}\n**Genres:** ${line("genre")}`)],
        flags: MessageFlags.Ephemeral,
      });
    }
    const kind = i.options.getString("kind", true) as FavKind;
    const value = i.options.getString("name", true);
    if (sub === "add") {
      await addFav(i.user.id, kind, value);
      return i.reply({ content: `Added **${value}** to your favourite ${kind}s.`, flags: MessageFlags.Ephemeral });
    }
    const removed = await removeFav(i.user.id, kind, value);
    return i.reply({ content: removed ? `Removed **${value}**.` : `**${value}** isn't in your favourites.`, flags: MessageFlags.Ephemeral });
  }

  if (sub === "stop") {
    const player = await controlFor(i);
    stopRadio(player);
    await refreshCard(player);
    return i.reply("📻 Radio and autoplay off. The music stops when the queue ends.");
  }

  voiceChannelFor(i);
  await i.deferReply();

  if (sub === "start") {
    const song = i.options.getString("song");
    if (song) {
      const seed = await firstTrack(song, requester);
      return begin(i, "track", `${seed.info.title} — ${seed.info.author}`, seed);
    }
    const current = lavalink.getPlayer(i.guildId)?.queue.current;
    if (!current) throw new UserError("Give me a song, or play something first. `/radio favourites` uses your favourites.");
    return begin(i, "track", `${current.info.title} — ${current.info.author}`, null);
  }

  if (sub === "artist") {
    const name = i.options.getString("name", true);
    return begin(i, "artist", name, await firstTrack(name, requester, name));
  }

  if (sub === "genre") {
    const name = i.options.getString("name", true);
    return begin(i, "genre", name, await firstTrack(`${name} music`, requester));
  }

  const favs = await listFavs(i.user.id);
  const fav = favs[Math.floor(Math.random() * favs.length)];
  if (!fav) throw new UserError("You have no favourites yet. Add some with `/radio fav add`.");
  return fav.kind === "artist"
    ? begin(i, "artist", fav.value, await firstTrack(fav.value, requester, fav.value))
    : begin(i, "genre", fav.value, await firstTrack(`${fav.value} music`, requester));
}

export const radio: Command = {
  data: slash("radio", "Endless music that learns from your likes and skips")
    .addSubcommand((s) =>
      s
        .setName("start")
        .setDescription("Start radio from a song (or from what's playing)")
        .addStringOption((o) => o.setName("song").setDescription("Song name or link")),
    )
    .addSubcommand((s) =>
      s
        .setName("artist")
        .setDescription("Radio around an artist")
        .addStringOption((o) => o.setName("name").setDescription("Artist").setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName("genre")
        .setDescription("Radio for a genre")
        .addStringOption((o) => o.setName("name").setDescription("For example lofi, phonk, synthwave").setRequired(true)),
    )
    .addSubcommand((s) => s.setName("favourites").setDescription("Radio from one of your favourite artists or genres"))
    .addSubcommand((s) => s.setName("stop").setDescription("Turn off radio and autoplay of similar songs"))
    .addSubcommandGroup((g) =>
      g
        .setName("fav")
        .setDescription("Your favourite artists and genres")
        .addSubcommand((s) =>
          s
            .setName("add")
            .setDescription("Add a favourite")
            .addStringOption((o) => o.setName("kind").setDescription("Artist or genre").setRequired(true).addChoices(...KINDS))
            .addStringOption((o) => o.setName("name").setDescription("Name").setRequired(true).setMaxLength(100)),
        )
        .addSubcommand((s) =>
          s
            .setName("remove")
            .setDescription("Remove a favourite")
            .addStringOption((o) => o.setName("kind").setDescription("Artist or genre").setRequired(true).addChoices(...KINDS))
            .addStringOption((o) => o.setName("name").setDescription("Name").setRequired(true)),
        )
        .addSubcommand((s) => s.setName("list").setDescription("Show your favourites")),
    ),
  run,
};
