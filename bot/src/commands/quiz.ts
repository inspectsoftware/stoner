import { desc, eq } from "drizzle-orm";
import { EmbedBuilder } from "discord.js";
import { lavalink, type Requester } from "../client.js";
import { db, getGuildSettings } from "../db/index.js";
import { quizScores } from "../db/schema.js";
import { isDjMember, UserError } from "../player/guard.js";
import { joinVoice, voiceChannelFor } from "../player/session.js";
import { findPlaylist } from "../playlists/store.js";
import { quizRunning, ROUND_MS, runQuiz, stopQuiz } from "../quiz/game.js";
import { quizTracks } from "../quiz/tracks.js";
import { slash, type Command } from "./types.js";

export const quiz: Command = {
  data: slash("quiz", "Guess the song")
    .addSubcommand((s) =>
      s
        .setName("start")
        .setDescription("Start a music quiz in your voice channel")
        .addIntegerOption((o) => o.setName("rounds").setDescription("3 to 20 (default 10)").setMinValue(3).setMaxValue(20))
        .addStringOption((o) => o.setName("genre").setDescription("For example 2000s pop, rock, anime"))
        .addStringOption((o) => o.setName("playlist").setDescription("One of your playlists, or a server playlist")),
    )
    .addSubcommand((s) => s.setName("stop").setDescription("Stop the quiz"))
    .addSubcommand((s) => s.setName("leaderboard").setDescription("All-time quiz scores in this server")),

  async run(i) {
    const sub = i.options.getSubcommand();

    if (sub === "leaderboard") {
      const rows = await db
        .select()
        .from(quizScores)
        .where(eq(quizScores.guildId, i.guildId))
        .orderBy(desc(quizScores.points))
        .limit(10);
      const lines = rows.map(
        (r, n) => `${["🥇", "🥈", "🥉"][n] ?? `${n + 1}.`} <@${r.userId}> — **${r.points}** pts · ${r.wins} win(s) · ${r.games} game(s)`,
      );
      return i.reply({ embeds: [new EmbedBuilder().setTitle("Quiz leaderboard").setDescription(lines.join("\n") || "No games yet.")] });
    }

    if (sub === "stop") {
      const dj = isDjMember(i.member, await getGuildSettings(i.guildId));
      if (!stopQuiz(i.guildId, i.user.id, dj)) throw new UserError("No quiz you can stop is running.");
      return i.reply("Stopping the quiz after this round.");
    }

    if (quizRunning(i.guildId)) throw new UserError("A quiz is already running.");
    if (lavalink.getPlayer(i.guildId)?.queue.current) throw new UserError("Music is playing. Use `/stop` first, then start the quiz.");
    const voice = voiceChannelFor(i);
    const channel = i.channel;
    if (!channel?.isSendable()) throw new UserError("I can't post in this channel.");

    await i.deferReply();
    const requester: Requester = { id: i.user.id, username: i.user.username };
    const rounds = i.options.getInteger("rounds") ?? 10;
    const playlistName = i.options.getString("playlist");
    const playlist = playlistName
      ? await findPlaylist("user", i.user.id, playlistName).catch(() => findPlaylist("guild", i.guildId, playlistName))
      : null;
    const tracks = await quizTracks({ guildId: i.guildId, rounds, genre: i.options.getString("genre"), playlist, requester });
    if (tracks.length < 3) throw new UserError("Couldn't find enough songs for a quiz. Try a genre.");

    const player = await joinVoice(i, voice.id);
    await i.editReply(
      `🎶 **Music quiz**: ${tracks.length} rounds, ${ROUND_MS / 1000}s each. Press **Answer** and type the song title (or the artist for 1 point). Faster = more points!`,
    );
    void runQuiz(player, channel, tracks, i.user.id).catch((err) => console.error("quiz failed", err));
  },
};
