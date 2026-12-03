import { EmbedBuilder, MessageFlags } from "discord.js";
import type { RepeatMode } from "lavalink-client";
import { requestSkip } from "../player/actions.js";
import { controlFor, currentTrackOf, playerFor, UserError } from "../player/guard.js";
import { MAX_VOLUME, postCard, refreshCard } from "../player/nowPlaying.js";
import { formatMs, parseTime } from "../util/time.js";
import { slash, type Command } from "./types.js";

const PAGE_SIZE = 10;

export const skip: Command = {
  data: slash("skip", "Skip the current track"),
  async run(i) {
    const player = playerFor(i);
    const track = currentTrackOf(player);
    const outcome = await requestSkip(i.member, player);
    if (outcome.skipped) return i.reply(`Skipped **${track.info.title}**.`);
    return i.reply(`Vote to skip **${track.info.title}**: ${outcome.votes}/${outcome.needed}.`);
  },
};

export const pause: Command = {
  data: slash("pause", "Pause playback"),
  async run(i) {
    const player = await controlFor(i);
    if (player.paused) throw new UserError("Already paused.");
    await player.pause();
    await refreshCard(player);
    return i.reply("Paused.");
  },
};

export const resume: Command = {
  data: slash("resume", "Resume playback"),
  async run(i) {
    const player = await controlFor(i);
    if (!player.paused) throw new UserError("Not paused.");
    await player.resume();
    await refreshCard(player);
    return i.reply("Resumed.");
  },
};

export const stop: Command = {
  data: slash("stop", "Stop playback, clear the queue and leave"),
  async run(i) {
    await (await controlFor(i)).destroy("Stopped");
    return i.reply("Stopped and left the channel.");
  },
};

export const seek: Command = {
  data: slash("seek", "Jump to a time in the current track").addStringOption((o) =>
    o.setName("time").setDescription("For example 1:23 or 83").setRequired(true),
  ),
  async run(i) {
    const player = await controlFor(i);
    const track = currentTrackOf(player);
    if (!track.info.isSeekable) throw new UserError("This track can't be seeked.");
    const ms = parseTime(i.options.getString("time", true));
    if (ms === null || ms > track.info.duration) throw new UserError("Give a time like `1:23` within the track length.");
    await player.seek(ms);
    return i.reply(`Jumped to \`${formatMs(ms)}\`.`);
  },
};

export const restart: Command = {
  data: slash("restart", "Play the current track again from the start"),
  async run(i) {
    const player = await controlFor(i);
    const track = currentTrackOf(player);
    if (!track.info.isSeekable) throw new UserError("This track can't be restarted.");
    await player.seek(0);
    if (player.paused) await player.resume();
    await refreshCard(player);
    return i.reply(`⏮️ Restarted **${track.info.title}**.`);
  },
};

export const volume: Command = {
  data: slash("volume", "Set the volume").addIntegerOption((o) =>
    o.setName("percent").setDescription(`0 to ${MAX_VOLUME}`).setMinValue(0).setMaxValue(MAX_VOLUME).setRequired(true),
  ),
  async run(i) {
    const player = await controlFor(i);
    const percent = i.options.getInteger("percent", true);
    await player.setVolume(percent);
    await refreshCard(player);
    return i.reply(`Volume set to **${percent}%**.`);
  },
};

export const shuffle: Command = {
  data: slash("shuffle", "Shuffle the queue"),
  async run(i) {
    const player = await controlFor(i);
    if (player.queue.tracks.length < 2) throw new UserError("Not enough tracks to shuffle.");
    await player.queue.shuffle();
    return i.reply("Queue shuffled.");
  },
};

export const loop: Command = {
  data: slash("loop", "Loop the track or the queue").addStringOption((o) =>
    o
      .setName("mode")
      .setDescription("What to loop")
      .setRequired(true)
      .addChoices({ name: "off", value: "off" }, { name: "track", value: "track" }, { name: "queue", value: "queue" }),
  ),
  async run(i) {
    const player = await controlFor(i);
    const mode = i.options.getString("mode", true) as RepeatMode;
    await player.setRepeatMode(mode);
    await refreshCard(player);
    return i.reply(`Loop: **${mode}**.`);
  },
};

export const remove: Command = {
  data: slash("remove", "Remove a track from the queue").addIntegerOption((o) =>
    o.setName("position").setDescription("Position in /queue").setMinValue(1).setRequired(true),
  ),
  async run(i) {
    const player = await controlFor(i);
    const position = i.options.getInteger("position", true);
    const track = player.queue.tracks[position - 1];
    if (!track) throw new UserError("No track at that position.");
    await player.queue.remove(position - 1);
    return i.reply(`Removed **${track.info.title}**.`);
  },
};

export const move: Command = {
  data: slash("move", "Move a track to another position in the queue")
    .addIntegerOption((o) => o.setName("from").setDescription("Current position").setMinValue(1).setRequired(true))
    .addIntegerOption((o) => o.setName("to").setDescription("New position").setMinValue(1).setRequired(true)),
  async run(i) {
    const player = await controlFor(i);
    const from = i.options.getInteger("from", true) - 1;
    const to = Math.min(i.options.getInteger("to", true) - 1, player.queue.tracks.length - 1);
    const track = player.queue.tracks[from];
    if (!track) throw new UserError("No track at that position.");
    await player.queue.splice(from, 1);
    await player.queue.add(track, to);
    return i.reply(`Moved **${track.info.title}** to position ${to + 1}.`);
  },
};

export const clear: Command = {
  data: slash("clear", "Remove every upcoming track"),
  async run(i) {
    const player = await controlFor(i);
    const count = player.queue.tracks.length;
    await player.queue.splice(0, count);
    return i.reply(`Cleared **${count}** track(s).`);
  },
};

export const nowplaying: Command = {
  data: slash("nowplaying", "Show the now-playing card"),
  async run(i) {
    const player = playerFor(i);
    currentTrackOf(player);
    await i.reply({ content: "Here it is 👇", flags: MessageFlags.Ephemeral });
    await postCard(player);
  },
};

export const queue: Command = {
  data: slash("queue", "Show the queue").addIntegerOption((o) =>
    o.setName("page").setDescription("Page number").setMinValue(1),
  ),
  async run(i) {
    const player = playerFor(i);
    const tracks = player.queue.tracks;
    const pages = Math.max(1, Math.ceil(tracks.length / PAGE_SIZE));
    const page = Math.min(i.options.getInteger("page") ?? 1, pages);
    const start = (page - 1) * PAGE_SIZE;
    const lines = tracks
      .slice(start, start + PAGE_SIZE)
      .map((t, n) => `\`${start + n + 1}.\` ${t.info.title} — ${t.info.author} \`${formatMs(t.info.duration ?? 0)}\``);
    const current = player.queue.current;
    const header = current ? `**Now:** ${current.info.title} — ${current.info.author}\n\n` : "";
    const footer = `\nPage ${page}/${pages} · ${tracks.length} track(s) · ${formatMs(player.queue.utils.totalDuration())} total`;
    return i.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x1db954)
          .setTitle("Queue")
          .setDescription(header + (lines.join("\n") || "Nothing queued.") + footer),
      ],
    });
  },
};

export const controls = [skip, pause, resume, stop, seek, restart, volume, shuffle, loop, remove, move, clear, nowplaying, queue];
