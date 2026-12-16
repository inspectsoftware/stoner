import { PermissionFlagsBits, type Guild } from "discord.js";
import { client, lavalink } from "../client.js";
import { redis } from "../db/index.js";

const NICKNAME_CHECK_MS = 5_000;
const MAX_LENGTH = 32;
const ORIGINALS_KEY = "nicknames";

const requested = new Map<string, string | null>();
const busy = new Set<string>();

export function nicknameFor(title: string): string {
  const name = title.trim();
  if (name.length <= MAX_LENGTH) return name;
  const withoutSplitEmoji = name.slice(0, MAX_LENGTH - 1).replace(/[\uD800-\uDBFF]$/, "");
  return `${withoutSplitEmoji.trimEnd()}…`;
}

function songNickname(guildId: string): string | null {
  const player = lavalink.getPlayer(guildId);
  if (!player?.playing || player.paused || player.getData("quiz")) return null;
  return nicknameFor(player.queue.current?.info.title ?? "") || null;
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
