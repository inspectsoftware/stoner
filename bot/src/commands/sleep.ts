import { controlFor } from "../player/guard.js";
import { cancelSleep, sleepAfterTrack, sleepIn } from "../player/sleep.js";
import { slash, type Command } from "./types.js";

export const sleep: Command = {
  data: slash("sleep", "Stop the music and leave after a while")
    .addSubcommand((s) =>
      s
        .setName("in")
        .setDescription("Stop after some minutes")
        .addIntegerOption((o) => o.setName("minutes").setDescription("1 to 720").setMinValue(1).setMaxValue(720).setRequired(true)),
    )
    .addSubcommand((s) => s.setName("after-track").setDescription("Stop when the current track ends"))
    .addSubcommand((s) => s.setName("cancel").setDescription("Cancel the sleep timer")),
  async run(i) {
    const player = await controlFor(i);
    const sub = i.options.getSubcommand();
    if (sub === "in") {
      const at = sleepIn(player, i.options.getInteger("minutes", true) * 60_000);
      return i.reply(`😴 I'll stop <t:${Math.floor(at / 1000)}:R>.`);
    }
    if (sub === "after-track") {
      sleepAfterTrack(player);
      return i.reply("😴 I'll stop when this track ends.");
    }
    return i.reply(cancelSleep(player) ? "Sleep timer cancelled." : "No sleep timer was set.");
  },
};
