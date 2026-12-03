import { EmbedBuilder, MessageFlags, PermissionFlagsBits } from "discord.js";
import { lavalink } from "../client.js";
import { getGuildSettings, saveGuildSettings } from "../db/index.js";
import { UserError } from "../player/guard.js";
import { scheduleLeave } from "../player/lifecycle.js";
import { createPlayer } from "../player/persist.js";
import { slash, type Command } from "./types.js";

export const stay247: Command = {
  data: slash("247", "Stay in the voice channel around the clock")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addBooleanOption((o) => o.setName("enabled").setDescription("Turn 24/7 mode on or off").setRequired(true)),
  async run(i) {
    const enabled = i.options.getBoolean("enabled", true);
    const voice = i.member.voice.channel;
    if (enabled && !voice) throw new UserError("Join the voice channel I should stay in.");

    await saveGuildSettings(i.guildId, {
      stay247: enabled,
      voiceChannelId: enabled ? voice!.id : null,
      textChannelId: enabled ? i.channelId : null,
    });

    let player = lavalink.getPlayer(i.guildId);
    if (enabled && !player) {
      player = await createPlayer({ guildId: i.guildId, voiceChannelId: voice!.id, textChannelId: i.channelId });
      await player.connect();
    }
    if (player) {
      player.setData("stay247", enabled);
      scheduleLeave(player, 60_000);
    }
    return i.reply(enabled ? `24/7 mode on. I'll stay in <#${voice!.id}>.` : "24/7 mode off.");
  },
};

export const settings: Command = {
  data: slash("settings", "Server music settings")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((s) =>
      s
        .setName("dj-role")
        .setDescription("Only this role (and admins) can control playback. Leave empty to let everyone.")
        .addRoleOption((o) => o.setName("role").setDescription("DJ role")),
    )
    .addSubcommand((s) =>
      s
        .setName("voteskip")
        .setDescription("Let non-DJs vote to skip")
        .addBooleanOption((o) => o.setName("enabled").setDescription("On or off").setRequired(true))
        .addIntegerOption((o) =>
          o.setName("percent").setDescription("Share of listeners needed (default 50)").setMinValue(1).setMaxValue(100),
        ),
    )
    .addSubcommand((s) => s.setName("show").setDescription("Show current settings")),
  async run(i) {
    const sub = i.options.getSubcommand();
    if (sub === "dj-role") {
      const role = i.options.getRole("role");
      await saveGuildSettings(i.guildId, { djRoleId: role?.id ?? null });
      return i.reply(role ? `DJ role set to ${role}.` : "DJ role cleared. Everyone can control playback.");
    }
    if (sub === "voteskip") {
      const enabled = i.options.getBoolean("enabled", true);
      const percent = i.options.getInteger("percent");
      const saved = await saveGuildSettings(i.guildId, { voteSkip: enabled, ...(percent ? { votePercent: percent } : {}) });
      return i.reply(enabled ? `Vote skip on: ${saved.votePercent}% of listeners needed.` : "Vote skip off.");
    }
    const s = await getGuildSettings(i.guildId);
    return i.reply({
      embeds: [
        new EmbedBuilder().setTitle("Music settings").addFields(
          { name: "DJ role", value: s.djRoleId ? `<@&${s.djRoleId}>` : "none (everyone)", inline: true },
          { name: "Vote skip", value: s.voteSkip ? `on, ${s.votePercent}%` : "off", inline: true },
          { name: "24/7", value: s.stay247 && s.voiceChannelId ? `on in <#${s.voiceChannelId}>` : "off", inline: true },
        ),
      ],
      flags: MessageFlags.Ephemeral,
    });
  },
};
