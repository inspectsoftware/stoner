import { lavalink } from "../client.js";
import { getGuildSettings, saveGuildSettings } from "../db/index.js";
import { isDjMember, listenerCount, UserError } from "../player/guard.js";
import { joinVoice } from "../player/session.js";
import { channelIdOf } from "../util/channels.js";
import { slash, type Command } from "./types.js";

export const join: Command = {
  data: slash("join", "Bring me to a voice channel, or move me to another one").addStringOption((o) =>
    o.setName("channel").setDescription("Voice channel ID, link or #mention (leave empty for your channel)"),
  ),

  async run(i) {
    const raw = i.options.getString("channel");
    let target = i.member.voice.channel;
    if (raw) {
      const id = channelIdOf(raw);
      const channel = id ? i.guild.channels.cache.get(id) : undefined;
      if (!channel?.isVoiceBased()) throw new UserError("That isn't a voice channel in this server. Use its ID, link or #mention.");
      target = channel;
    }
    if (!target) throw new UserError("Give a voice channel ID or link, or join a voice channel first.");
    if (!target.joinable) throw new UserError(`I can't join <#${target.id}>.`);

    const player = lavalink.getPlayer(i.guildId);
    if (player?.getData("quiz")) throw new UserError("A music quiz is running. Wait for it to finish or `/quiz stop`.");
    if (!player) {
      await joinVoice(i, target.id);
      return i.reply(`Joined <#${target.id}>.`);
    }
    if (player.voiceChannelId === target.id) throw new UserError(`I'm already in <#${target.id}>.`);

    const settings = await getGuildSettings(i.guildId);
    if (settings.djRoleId && listenerCount(player) > 0 && !isDjMember(i.member, settings)) {
      throw new UserError(`Only DJs can move me while people are listening. Ask someone with <@&${settings.djRoleId}>.`);
    }
    await player.changeVoiceState({ voiceChannelId: target.id, selfDeaf: true, selfMute: false });
    if (settings.stay247) await saveGuildSettings(i.guildId, { voiceChannelId: target.id });
    return i.reply(`Moved to <#${target.id}>.`);
  },
};

export const leave: Command = {
  data: slash("leave", "Disconnect me from voice and clear the queue"),

  async run(i) {
    const player = lavalink.getPlayer(i.guildId);
    if (!player) throw new UserError("I'm not in a voice channel.");
    if (player.getData("quiz")) throw new UserError("A music quiz is running. Use `/quiz stop` first.");
    const settings = await getGuildSettings(i.guildId);
    const listening = listenerCount(player) - (i.member.voice.channelId === player.voiceChannelId ? 1 : 0);
    if (settings.djRoleId && listening > 0 && !isDjMember(i.member, settings)) {
      throw new UserError(`Only DJs can disconnect me while people are listening. Ask someone with <@&${settings.djRoleId}>.`);
    }
    const channelId = player.voiceChannelId;
    await player.destroy("Left");
    const note = settings.stay247 ? " 24/7 is still on, so I'll rejoin after a restart. Use `/247 enabled:false` to turn it off." : "";
    return i.reply(`👋 Left${channelId ? ` <#${channelId}>` : ""}.${note}`);
  },
};
