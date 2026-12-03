import { desc, eq } from "drizzle-orm";
import { EmbedBuilder } from "discord.js";
import { db } from "../db/index.js";
import { playHistory } from "../db/schema.js";
import { slash, type Command } from "./types.js";

export const history: Command = {
  data: slash("history", "Show what played recently in this server"),
  async run(i) {
    const rows = await db
      .select()
      .from(playHistory)
      .where(eq(playHistory.guildId, i.guildId))
      .orderBy(desc(playHistory.playedAt))
      .limit(15);
    const lines = rows.map((r) => {
      const title = r.uri ? `[${r.title}](${r.uri})` : r.title;
      return `<t:${Math.floor(r.playedAt.getTime() / 1000)}:R> ${title} — ${r.author}`;
    });
    return i.reply({
      embeds: [new EmbedBuilder().setColor(0x1db954).setTitle("Recently played").setDescription(lines.join("\n") || "Nothing yet.")],
    });
  },
};
