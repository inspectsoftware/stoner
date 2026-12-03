import { MessageFlags } from "discord.js";
import { lavalink } from "../client.js";
import { currentTrackOf, UserError } from "../player/guard.js";
import { fetchLyrics, lyricsEmbed, startLive } from "../lyrics/live.js";
import { currentLineIndex } from "../lyrics/window.js";
import { slash, type Command } from "./types.js";

export const lyrics: Command = {
  data: slash("lyrics", "Show lyrics for the current track").addBooleanOption((o) =>
    o.setName("live").setDescription("Keep the lyrics synced to the music and follow the queue (default on)"),
  ),
  async run(i) {
    const player = lavalink.getPlayer(i.guildId);
    if (!player || player.getData("quiz")) throw new UserError("Nothing is playing right now.");
    currentTrackOf(player);
    await i.deferReply();
    const result = await fetchLyrics(player);
    const index = result?.lines.length ? currentLineIndex(result.lines, player.position) : -1;
    const message = await i.editReply({ embeds: [lyricsEmbed(player, result, index)] });
    if (i.options.getBoolean("live") ?? true) startLive(player, message, result);
    else await i.followUp({ content: "Tip: `/lyrics live:true` keeps them synced.", flags: MessageFlags.Ephemeral });
  },
};
