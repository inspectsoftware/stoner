import { PermissionFlagsBits, type Guild } from "discord.js";
import { client, lavalink } from "../client.js";
import { redis } from "../db/index.js";

const NICKNAME_CHECK_MS = 5_000;
const MAX_LENGTH = 32;
const ARTIST_MIN_LENGTH = 14;
const SEPARATOR = " - ";
const ORIGINALS_KEY = "nicknames";

const requested = new Map<string, string | null>();
const busy = new Set<string>();

function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const withoutSplitEmoji = text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "");
  return `${withoutSplitEmoji.trimEnd()}…`;
}

export function nicknameFor(song: { title: string; author: string }): string {
  const title = song.title.trim();
  const artist = song.author.replace(/ - Topic$/, "").trim();
  if (!artist || title.toLowerCase().includes(artist.toLowerCase())) return cut(title, MAX_LENGTH);
  const room = MAX_LENGTH - SEPARATOR.length;
  const shownArtist = cut(artist, Math.max(ARTIST_MIN_LENGTH, room - title.length));
  return `${cut(title, room - shownArtist.length)}${SEPARATOR}${shownArtist}`;
}

function songNickname(guildId: string): string | null {
  const player = lavalink.getPlayer(guildId);
  if (!player?.playing || player.paused || player.getData("quiz")) return null;
  const song = player.queue.current?.info;
  return song ? nicknameFor(song) || null : null;
}

async function syncNickname(guild: Guild) {
  const me = guild.members.me;
  const next = songNickname(guild.id);
  if (!me?.permissions.has(PermissionFlagsBits.ChangeNickname) || busy.has(guild.id) || requested.get(guild.id) === next) return;
  busy.add(guild.id);
  try {
    if (next) {
      await redis.hSetNX(ORIGINALS_KEY, guild.id, me.nickname ?? "");
      requested.set(guild.id, next);
      await me.setNickname(next);
    } else {
      const original = await redis.hGet(ORIGINALS_KEY, guild.id);
      if (typeof original === "string") {
        await me.setNickname(original || null);
        await redis.hDel(ORIGINALS_KEY, guild.id);
      }
      requested.set(guild.id, null);
    }
  } catch (err) {
    console.error(`nickname ${guild.id} failed`, String(err));
  } finally {
    busy.delete(guild.id);
  }
}

export function registerNickname() {
  setInterval(() => {
    if (!client.isReady()) return;
    for (const guild of client.guilds.cache.values()) void syncNickname(guild);
  }, NICKNAME_CHECK_MS);
}
