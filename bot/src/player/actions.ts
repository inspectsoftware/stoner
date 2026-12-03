import type { GuildMember } from "discord.js";
import type { Player } from "lavalink-client";
import type { Requester } from "../client.js";
import { getGuildSettings, redis } from "../db/index.js";
import { votesNeeded } from "../util/votes.js";
import { currentTrackOf, isDj, listenerCount, UserError } from "./guard.js";

export async function skip(player: Player) {
  if (player.queue.tracks.length) await player.skip();
  else await player.stopPlaying(false, true);
}

export type SkipOutcome = { skipped: true } | { skipped: false; votes: number; needed: number };

export async function requestSkip(member: GuildMember, player: Player): Promise<SkipOutcome> {
  const settings = await getGuildSettings(player.guildId);
  const track = currentTrackOf(player);
  const isRequester = (track.requester as Requester | undefined)?.id === member.id;
  const open = !settings.voteSkip && !settings.djRoleId;
  if (open || isRequester || isDj(member, settings, player)) {
    await skip(player);
    return { skipped: true };
  }
  if (!settings.voteSkip) throw new UserError("Only DJs or the person who queued this track can skip it.");

  const key = `skipvotes:${player.guildId}:${track.encoded ?? track.info.identifier}`;
  await redis.sAdd(key, member.id);
  await redis.expire(key, 3600);
  const votes = await redis.sCard(key);
  const needed = votesNeeded(listenerCount(player), settings.votePercent);
  if (votes < needed) return { skipped: false, votes, needed };
  await redis.del(key);
  await skip(player);
  return { skipped: true };
}
