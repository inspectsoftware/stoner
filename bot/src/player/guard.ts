import { PermissionFlagsBits, type ButtonInteraction, type ChatInputCommandInteraction, type GuildMember } from "discord.js";
import type { Player } from "lavalink-client";
import { client, lavalink } from "../client.js";
import { getGuildSettings, type GuildSettings } from "../db/index.js";

export class UserError extends Error {}

type GuildInteraction = ChatInputCommandInteraction<"cached"> | ButtonInteraction<"cached">;

export function playerFor(i: GuildInteraction): Player {
  const player = lavalink.getPlayer(i.guildId);
  if (!player || player.getData("quiz")) throw new UserError("Nothing is playing right now.");
  if (i.member.voice.channelId !== player.voiceChannelId) throw new UserError("Join my voice channel first.");
  return player;
}

export function currentTrackOf(player: Player) {
  const track = player.queue.current;
  if (!track) throw new UserError("Nothing is playing right now.");
  return track;
}

export function listenerCount(player: Player): number {
  const channel = player.voiceChannelId ? client.channels.cache.get(player.voiceChannelId) : undefined;
  return channel?.isVoiceBased() ? channel.members.filter((m) => !m.user.bot).size : 0;
}

export function isDjMember(member: GuildMember, settings: GuildSettings): boolean {
  return (
    member.permissions.has(PermissionFlagsBits.ManageGuild) ||
    (settings.djRoleId !== null && member.roles.cache.has(settings.djRoleId))
  );
}

export function isDj(member: GuildMember, settings: GuildSettings, player: Player): boolean {
  return isDjMember(member, settings) || listenerCount(player) <= 1;
}

export async function controlFor(i: GuildInteraction): Promise<Player> {
  const player = playerFor(i);
  const settings = await getGuildSettings(i.guildId);
  if (settings.djRoleId && !isDj(i.member, settings, player)) {
    throw new UserError(`Only DJs can do that. Ask someone with <@&${settings.djRoleId}>.`);
  }
  return player;
}
