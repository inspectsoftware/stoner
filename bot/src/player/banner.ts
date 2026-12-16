import type { Guild } from "discord.js";
import { client, lavalink } from "../client.js";

const BANNER_CHECK_MS = 10_000;
const BANNER_COOLDOWN_MS = 30_000;
const REFUSED_COOLDOWN_MS = 5 * 60_000;
const LEFT_FROM_LAST_RUN = "left from last run";

const banners = new Map<string, { shown: string | null; readyAt: number }>();

function coverOf(guildId: string): string | null {
  const player = lavalink.getPlayer(guildId);
  if (!player || player.getData("quiz")) return null;
  const url = player.queue.current?.info.artworkUrl;
  return url?.startsWith("https://") ? url : null;
}

async function syncBanner(guild: Guild) {
  const banner = banners.get(guild.id) ?? { shown: guild.members.me?.banner ? LEFT_FROM_LAST_RUN : null, readyAt: 0 };
  banners.set(guild.id, banner);
  const cover = coverOf(guild.id);
  if (cover === banner.shown || Date.now() < banner.readyAt) return;
  banner.readyAt = Infinity;
  try {
    await guild.members.editMe({ banner: cover });
    banner.shown = cover;
    banner.readyAt = Date.now() + BANNER_COOLDOWN_MS;
  } catch (err) {
    console.error(`banner ${guild.id} failed`, String(err));
    banner.readyAt = Date.now() + REFUSED_COOLDOWN_MS;
  }
}

export function registerBanner() {
  setInterval(() => {
    for (const guild of client.guilds.cache.values()) void syncBanner(guild);
  }, BANNER_CHECK_MS);
}
