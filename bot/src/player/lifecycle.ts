import type { Player } from "lavalink-client";
import { client, lavalink, type Requester } from "../client.js";
import { db } from "../db/index.js";
import { playHistory } from "../db/schema.js";
import { listenerCount } from "./guard.js";
import { deleteCard, postCard, refreshCard } from "./nowPlaying.js";

const QUEUE_END_LEAVE_MS = 3 * 60_000;
const ALONE_LEAVE_MS = 60_000;
const CARD_REFRESH_MS = 15_000;

const leaveTimers = new Map<string, NodeJS.Timeout>();

const isIdle = (player: Player) =>
  !player.getData("quiz") && (!player.queue.current || listenerCount(player) === 0);

function cancelLeave(guildId: string) {
  clearTimeout(leaveTimers.get(guildId));
  leaveTimers.delete(guildId);
}

export function scheduleLeave(player: Player, ms: number) {
  cancelLeave(player.guildId);
  if (player.getData("stay247") || !isIdle(player)) return;
  leaveTimers.set(
    player.guildId,
    setTimeout(() => {
      leaveTimers.delete(player.guildId);
      const current = lavalink.getPlayer(player.guildId);
      if (current && !current.getData("stay247") && isIdle(current)) void current.destroy("Idle");
    }, ms),
  );
}

async function notify(player: Player, content: string) {
  const channel = player.textChannelId ? client.channels.cache.get(player.textChannelId) : undefined;
  if (channel?.isSendable()) await channel.send(content).catch(() => {});
}

async function channelEmptied(player: Player, channelId: string) {
  cancelLeave(player.guildId);
  if (player.getData("stay247")) {
    await notify(player, `Everyone left <#${channelId}>. 24/7 mode is on, so I'll stay here.`);
    return;
  }
  await notify(player, `Everyone left <#${channelId}>, so I left too.`);
  await player.destroy("Empty");
}

export function registerLifecycle() {
  lavalink.on("trackStart", async (player, track) => {
    cancelLeave(player.guildId);
    if (player.getData("quiz")) return;
    await postCard(player);
    if (!track) return;
    const requester = track.requester as Requester | undefined;
    await db
      .insert(playHistory)
      .values({
        guildId: player.guildId,
        userId: requester?.id,
        title: track.info.title,
        author: track.info.author,
        uri: track.info.uri,
        source: track.info.sourceName,
        durationMs: track.info.duration,
      })
      .catch((err) => console.error("history insert failed", err));
  });

  lavalink.on("queueEnd", async (player) => {
    if (player.getData("quiz")) return;
    await refreshCard(player);
    scheduleLeave(player, QUEUE_END_LEAVE_MS);
  });

  lavalink.on("trackError", (player, track, payload) =>
    notify(player, `Couldn't play **${track?.info?.title ?? "track"}**: ${payload.exception?.message ?? "unknown error"}`),
  );

  lavalink.on("trackStuck", (player, track) => notify(player, `**${track?.info.title ?? "Track"}** got stuck, skipping.`));

  lavalink.on("playerDestroy", async (player) => {
    cancelLeave(player.guildId);
    await deleteCard(player);
  });

  client.on("voiceStateUpdate", (before, after) => {
    const player = lavalink.getPlayer(after.guild.id);
    const channelId = player?.voiceChannelId;
    if (!player || !channelId) return;
    const humanLeft = !after.member?.user.bot && before.channelId === channelId && after.channelId !== channelId;
    if (humanLeft && !player.getData("quiz") && listenerCount(player) === 0) return void channelEmptied(player, channelId);
    if (before.channelId === channelId || after.channelId === channelId) scheduleLeave(player, ALONE_LEAVE_MS);
  });

  setInterval(() => {
    for (const player of lavalink.players.values()) {
      if (player.playing && !player.paused) void refreshCard(player);
    }
  }, CARD_REFRESH_MS);
}
