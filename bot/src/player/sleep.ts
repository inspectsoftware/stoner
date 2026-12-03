import type { Player } from "lavalink-client";
import { client, lavalink } from "../client.js";

const timers = new Map<string, { timeout: NodeJS.Timeout; at: number }>();

async function goodnight(guildId: string) {
  timers.delete(guildId);
  const player = lavalink.getPlayer(guildId);
  if (!player) return;
  const channel = player.textChannelId ? client.channels.cache.get(player.textChannelId) : undefined;
  if (channel?.isSendable()) await channel.send("😴 Sleep timer is up. Goodnight!").catch(() => {});
  await player.destroy("Sleep timer");
}

export function cancelSleep(player: Player): boolean {
  const timer = timers.get(player.guildId);
  clearTimeout(timer?.timeout);
  timers.delete(player.guildId);
  const hadAfterTrack = !!player.getData("sleepAfterTrack");
  player.deleteData("sleepAfterTrack");
  return !!timer || hadAfterTrack;
}

export function sleepIn(player: Player, ms: number): number {
  cancelSleep(player);
  const at = Date.now() + ms;
  timers.set(player.guildId, { timeout: setTimeout(() => void goodnight(player.guildId), ms), at });
  return at;
}

export function sleepAfterTrack(player: Player) {
  cancelSleep(player);
  player.setData("sleepAfterTrack", true);
}

export function registerSleep() {
  lavalink.on("trackEnd", (player) => {
    if (player.getData("sleepAfterTrack")) void goodnight(player.guildId);
  });
  lavalink.on("playerDestroy", (player) => {
    clearTimeout(timers.get(player.guildId)?.timeout);
    timers.delete(player.guildId);
  });
}
