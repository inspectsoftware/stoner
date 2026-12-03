import { EmbedBuilder, MessageFlags, type AutocompleteInteraction, type ChatInputCommandInteraction } from "discord.js";
import type { Track } from "lavalink-client";
import { lavalink, type Requester } from "../client.js";
import { getGuildSettings } from "../db/index.js";
import { isDjMember, UserError } from "../player/guard.js";
import { joinVoice, search, voiceChannelFor } from "../player/session.js";
import {
  addTracks,
  createPlaylist,
  deletePlaylist,
  findPlaylist,
  getTracks,
  listPlaylists,
  removeTrack,
  type OwnerType,
} from "../playlists/store.js";
import { shuffled } from "../util/shuffle.js";
import { formatMs } from "../util/time.js";
import { slash, type Command } from "./types.js";

const PAGE_SIZE = 15;

type Interaction = ChatInputCommandInteraction<"cached"> | AutocompleteInteraction<"cached">;

function ownerOf(i: Interaction): { ownerType: OwnerType; ownerId: string; label: string } {
  return i.options.getString("scope") === "server"
    ? { ownerType: "guild", ownerId: i.guildId, label: "server" }
    : { ownerType: "user", ownerId: i.user.id, label: "your" };
}

async function assertCanEdit(i: ChatInputCommandInteraction<"cached">, ownerType: OwnerType) {
  if (ownerType === "user") return;
  if (!isDjMember(i.member, await getGuildSettings(i.guildId))) {
    throw new UserError("Only DJs and admins can edit server playlists.");
  }
}

async function tracksToAdd(i: ChatInputCommandInteraction<"cached">): Promise<Track[]> {
  const song = i.options.getString("song");
  if (!song) {
    const current = lavalink.getPlayer(i.guildId)?.queue.current;
    if (!current) throw new UserError("Give a song, or play something first.");
    return [current];
  }
  const result = await search(song, /^https?:\/\//i.test(song) ? undefined : "ytmsearch", i.user);
  if (!result.tracks.length) throw new UserError("No results found.");
  return result.loadType === "playlist" ? result.tracks : result.tracks.slice(0, 1);
}

async function run(i: ChatInputCommandInteraction<"cached">) {
  const sub = i.options.getSubcommand();
  const { ownerType, ownerId, label } = ownerOf(i);
  const name = i.options.getString("name") ?? "";

  if (sub === "list") {
    const rows = await listPlaylists(ownerType, ownerId);
    const lines = rows.map((p) => `• **${p.name}** — ${p.tracks} track(s)`);
    return i.reply({
      embeds: [new EmbedBuilder().setTitle(`${label === "your" ? "Your" : "Server"} playlists`).setDescription(lines.join("\n") || "None yet. `/playlist create` makes one.")],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (sub === "create") {
    await assertCanEdit(i, ownerType);
    await createPlaylist(ownerType, ownerId, name, i.user.id);
    return i.reply(`Created ${label} playlist **${name}**.`);
  }

  const playlist = await findPlaylist(ownerType, ownerId, name);

  if (sub === "show") {
    const tracks = await getTracks(playlist.id);
    const pages = Math.max(1, Math.ceil(tracks.length / PAGE_SIZE));
    const page = Math.min(i.options.getInteger("page") ?? 1, pages);
    const lines = tracks
      .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      .map((t) => `\`${t.position}.\` ${t.title} — ${t.author} \`${formatMs(t.durationMs)}\``);
    const total = tracks.reduce((sum, t) => sum + t.durationMs, 0);
    return i.reply({
      embeds: [
        new EmbedBuilder()
          .setTitle(playlist.name)
          .setDescription(lines.join("\n") || "Empty.")
          .setFooter({ text: `Page ${page}/${pages} · ${tracks.length} track(s) · ${formatMs(total)}` }),
      ],
    });
  }

  if (sub === "play") {
    const voice = voiceChannelFor(i);
    const tracks = await getTracks(playlist.id);
    if (!tracks.length) throw new UserError("That playlist is empty.");
    await i.deferReply();
    const requester: Requester = { id: i.user.id, username: i.user.username };
    const queued = tracks.map((t) =>
      lavalink.utils.buildUnresolvedTrack(
        { title: t.title, author: t.author, uri: t.uri ?? undefined, duration: t.durationMs, encoded: t.encoded ?? undefined },
        requester,
      ),
    );
    const ordered = i.options.getBoolean("shuffle") ? shuffled(queued) : queued;
    const player = await joinVoice(i, voice.id);
    await player.queue.add(ordered);
    if (!player.playing && !player.paused) await player.play();
    return i.editReply(`Queued **${queued.length}** tracks from **${playlist.name}**.`);
  }

  await assertCanEdit(i, ownerType);

  if (sub === "add") {
    await i.deferReply();
    const added = await addTracks(playlist.id, await tracksToAdd(i));
    return i.editReply(`Added **${added}** track(s) to **${playlist.name}**.`);
  }

  if (sub === "save") {
    const player = lavalink.getPlayer(i.guildId);
    const tracks = [player?.queue.current, ...(player?.queue.tracks ?? [])].filter(
      (t): t is Track => !!t && !lavalink.utils.isUnresolvedTrack(t),
    );
    if (!tracks.length) throw new UserError("The queue is empty.");
    const added = await addTracks(playlist.id, tracks);
    return i.reply(`Saved **${added}** track(s) from the queue to **${playlist.name}**.`);
  }

  if (sub === "remove") {
    const removed = await removeTrack(playlist.id, i.options.getInteger("position", true));
    return i.reply(`Removed **${removed.title}** from **${playlist.name}**.`);
  }

  await deletePlaylist(playlist.id);
  return i.reply(`Deleted **${playlist.name}**.`);
}

async function autocomplete(i: AutocompleteInteraction<"cached">) {
  const { ownerType, ownerId } = ownerOf(i);
  const typed = i.options.getFocused().toLowerCase();
  const rows = await listPlaylists(ownerType, ownerId);
  return i.respond(
    rows
      .filter((p) => p.name.toLowerCase().includes(typed))
      .slice(0, 25)
      .map((p) => ({ name: `${p.name} (${p.tracks})`.slice(0, 100), value: p.name })),
  );
}

const SCOPES = [
  { name: "mine", value: "mine" },
  { name: "server", value: "server" },
];

export const playlist: Command = {
  data: slash("playlist", "Saved playlists, yours or the server's")
    .addSubcommand((s) =>
      s
        .setName("create")
        .setDescription("Create a playlist")
        .addStringOption((o) => o.setName("name").setDescription("Name").setRequired(true).setMaxLength(50))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("add")
        .setDescription("Add a song, a link, or what's playing")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addStringOption((o) => o.setName("song").setDescription("Song, link or playlist link (default: current track)"))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("save")
        .setDescription("Add the current track and the whole queue")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("remove")
        .setDescription("Remove a track")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName("position").setDescription("Position in /playlist show").setMinValue(1).setRequired(true))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("play")
        .setDescription("Queue a playlist")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addBooleanOption((o) => o.setName("shuffle").setDescription("Shuffle it"))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("show")
        .setDescription("Show a playlist's tracks")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addIntegerOption((o) => o.setName("page").setDescription("Page").setMinValue(1))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("list")
        .setDescription("List playlists")
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    )
    .addSubcommand((s) =>
      s
        .setName("delete")
        .setDescription("Delete a playlist")
        .addStringOption((o) => o.setName("name").setDescription("Playlist").setRequired(true).setAutocomplete(true))
        .addStringOption((o) => o.setName("scope").setDescription("Yours or the server's").addChoices(...SCOPES)),
    ),
  run,
  autocomplete,
};
