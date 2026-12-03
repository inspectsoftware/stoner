import type { ChatInputCommandInteraction } from "discord.js";
import type { SearchPlatform } from "lavalink-client";
import { lavalink } from "../client.js";
import { disabledSourceOf } from "../util/sources.js";
import { UserError } from "./guard.js";
import { createPlayer } from "./persist.js";

export async function search(query: string, source: SearchPlatform | undefined, requester: unknown) {
  const node = lavalink.nodeManager.leastUsedNodes()[0];
  if (!node) throw new UserError("The music server is offline. Try again in a minute.");
  try {
    return await node.search(source ? { query, source } : { query }, requester);
  } catch (err) {
    const disabled = disabledSourceOf(err);
    if (disabled) throw new UserError(`${disabled} isn't set up on this bot.`);
    throw err;
  }
}

export function voiceChannelFor(i: ChatInputCommandInteraction<"cached">) {
  const voice = i.member.voice.channel;
  if (!voice) throw new UserError("Join a voice channel first.");
  if (!voice.joinable) throw new UserError("I can't join your voice channel.");
  const existing = lavalink.getPlayer(i.guildId);
  if (existing?.getData("quiz")) throw new UserError("A music quiz is running. Wait for it to finish or `/quiz stop`.");
  if (existing?.voiceChannelId && existing.voiceChannelId !== voice.id) {
    throw new UserError(`I'm already playing in <#${existing.voiceChannelId}>.`);
  }
  return voice;
}

export async function joinVoice(i: ChatInputCommandInteraction<"cached">, voiceChannelId: string) {
  const player =
    lavalink.getPlayer(i.guildId) ?? (await createPlayer({ guildId: i.guildId, voiceChannelId, textChannelId: i.channelId }));
  if (!player.connected) await player.connect();
  return player;
}
