import { EmbedBuilder, type Message } from "discord.js";
import type { LyricsResult, Player } from "lavalink-client";
import { lavalink } from "../client.js";
import { currentLineIndex, lyricWindow, plainLyrics } from "./window.js";

const LIVE_REFRESH_MS = 5_000;

interface LiveLyrics {
  message: Message;
  lyrics: LyricsResult | null;
  lastIndex: number;
}

const live = new Map<string, LiveLyrics>();

export async function fetchLyrics(player: Player): Promise<LyricsResult | null> {
  return player.getCurrentLyrics(false).catch(() => null);
}

export function lyricsEmbed(player: Player, lyrics: LyricsResult | null, index = -1) {
  const track = player.queue.current;
  const embed = new EmbedBuilder().setColor(0x1db954).setTitle(track ? `${track.info.title} — ${track.info.author}`.slice(0, 256) : "Lyrics");
  if (!lyrics) return embed.setDescription("No lyrics found for this track.");
  const synced = lyrics.lines.length > 0;
  embed.setFooter({ text: `${synced ? "Synced lyrics" : "Lyrics"} · ${lyrics.provider || lyrics.sourceName}` });
  if (synced) return embed.setDescription(lyricWindow(lyrics.lines, index) || "♪");
  return embed.setDescription(plainLyrics(lyrics.text ?? "") || "No lyrics found for this track.");
}

export function startLive(player: Player, message: Message, lyrics: LyricsResult | null) {
  live.set(player.guildId, { message, lyrics, lastIndex: -2 });
}

export function stopLive(guildId: string) {
  live.delete(guildId);
}

export function registerLyrics() {
  lavalink.on("trackStart", async (player) => {
    const entry = live.get(player.guildId);
    if (!entry || player.getData("quiz")) return;
    entry.lyrics = await fetchLyrics(player);
    entry.lastIndex = -2;
    await entry.message.edit({ embeds: [lyricsEmbed(player, entry.lyrics)] }).catch(() => stopLive(player.guildId));
  });

  lavalink.on("playerDestroy", (player) => stopLive(player.guildId));

  setInterval(() => {
    for (const [guildId, entry] of live) {
      const player = lavalink.getPlayer(guildId);
      if (!player?.queue.current || !entry.lyrics?.lines.length) continue;
      const index = currentLineIndex(entry.lyrics.lines, player.position);
      if (index === entry.lastIndex) continue;
      entry.lastIndex = index;
      void entry.message.edit({ embeds: [lyricsEmbed(player, entry.lyrics, index)] }).catch(() => stopLive(guildId));
    }
  }, LIVE_REFRESH_MS);
}
