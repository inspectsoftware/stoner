import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type Message,
  type SendableChannels,
} from "discord.js";
import type { Player, Track } from "lavalink-client";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { quizScores } from "../db/schema.js";
import { ARTIST_POINTS, matchGuess, titlePoints } from "./match.js";

export const ROUND_MS = 20_000;
const BETWEEN_ROUNDS_MS = 4_000;
const MAX_ATTEMPTS = 5;

interface Round {
  track: Track;
  startedAt: number;
  attempts: Map<string, number>;
  artistFound: Set<string>;
  winner: string | null;
  end: () => void;
}

interface Game {
  player: Player;
  channel: SendableChannels;
  startedBy: string;
  scores: Map<string, number>;
  round: Round | null;
  stopped: boolean;
}

const games = new Map<string, Game>();

export const quizRunning = (guildId: string) => games.has(guildId);

const answerRow = () =>
  new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("quiz:answer").setLabel("Answer").setEmoji("🎤").setStyle(ButtonStyle.Primary),
  );

function standings(scores: Map<string, number>, limit = 10): string {
  return (
    [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([user, points], n) => `${["🥇", "🥈", "🥉"][n] ?? `${n + 1}.`} <@${user}> — **${points}**`)
      .join("\n") || "Nobody scored."
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function clipStart(duration: number): number {
  const latest = Math.max(0, duration - ROUND_MS - 5_000);
  return Math.floor(Math.min(latest, duration * (0.25 + Math.random() * 0.35)));
}

async function playRound(game: Game, track: Track, number: number, total: number) {
  const position = clipStart(track.info.duration);
  await game.player.play({ clientTrack: track, position, endTime: position + ROUND_MS + 1_000 });

  let message: Message | null = null;
  await new Promise<void>((resolve) => {
    const timeout = setTimeout(resolve, ROUND_MS);
    game.round = {
      track,
      startedAt: Date.now(),
      attempts: new Map(),
      artistFound: new Set(),
      winner: null,
      end: () => {
        clearTimeout(timeout);
        resolve();
      },
    };
    void game.channel
      .send({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf1c40f)
            .setTitle(`Round ${number}/${total}`)
            .setDescription(`🎧 Guess the song! Ends <t:${Math.floor((Date.now() + ROUND_MS) / 1000)}:R>`),
        ],
        components: [answerRow()],
      })
      .then((m) => (message = m))
      .catch(() => {});
  });

  const round = game.round!;
  game.round = null;
  await game.player.stopPlaying(true, false).catch(() => {});
  const reveal = new EmbedBuilder()
    .setColor(round.winner ? 0x2ecc71 : 0xe74c3c)
    .setTitle(`Round ${number}/${total}: ${round.track.info.title}`.slice(0, 256))
    .setURL(round.track.info.uri || null)
    .setThumbnail(round.track.info.artworkUrl)
    .setDescription(
      `by **${round.track.info.author}**\n\n${round.winner ? `✅ <@${round.winner}> got it!` : "Nobody got the title."}\n\n${standings(game.scores, 5)}`,
    );
  await (message as Message | null)?.edit({ embeds: [reveal], components: [] }).catch(() => {});
}

async function saveScores(guildId: string, scores: Map<string, number>) {
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const winner = ranked[0]?.[1] ? ranked[0][0] : null;
  for (const [userId, points] of ranked) {
    const win = userId === winner ? 1 : 0;
    await db
      .insert(quizScores)
      .values({ guildId, userId, points, games: 1, wins: win })
      .onConflictDoUpdate({
        target: [quizScores.guildId, quizScores.userId],
        set: {
          points: sql`${quizScores.points} + ${points}`,
          games: sql`${quizScores.games} + 1`,
          wins: sql`${quizScores.wins} + ${win}`,
        },
      });
  }
}

export async function runQuiz(player: Player, channel: SendableChannels, tracks: Track[], startedBy: string) {
  const game: Game = { player, channel, startedBy, scores: new Map(), round: null, stopped: false };
  games.set(player.guildId, game);
  player.setData("quiz", true);
  try {
    for (const [n, track] of tracks.entries()) {
      if (game.stopped) break;
      await playRound(game, track, n + 1, tracks.length);
      if (n < tracks.length - 1 && !game.stopped) await wait(BETWEEN_ROUNDS_MS);
    }
    await saveScores(player.guildId, game.scores).catch((err) => console.error("quiz scores failed", err));
    await channel
      .send({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle("🏁 Quiz over").setDescription(standings(game.scores))] })
      .catch(() => {});
  } finally {
    games.delete(player.guildId);
    player.deleteData("quiz");
    await player.destroy("Quiz over").catch(() => {});
  }
}

export function stopQuiz(guildId: string, userId: string, isDj: boolean): boolean {
  const game = games.get(guildId);
  if (!game || (game.startedBy !== userId && !isDj)) return false;
  game.stopped = true;
  game.round?.end();
  return true;
}

export function guess(guildId: string, userId: string, text: string): string {
  const round = games.get(guildId)?.round;
  if (!round) return "No round is running right now.";
  if (round.winner === userId) return "You already got this one!";
  const tries = (round.attempts.get(userId) ?? 0) + 1;
  if (tries > MAX_ATTEMPTS) return "Out of guesses for this round.";
  round.attempts.set(userId, tries);

  const game = games.get(guildId)!;
  const result = matchGuess(text, round.track.info.title, round.track.info.author);
  if (result === "title" && !round.winner) {
    const points = titlePoints(Date.now() - round.startedAt, ROUND_MS);
    game.scores.set(userId, (game.scores.get(userId) ?? 0) + points);
    round.winner = userId;
    round.end();
    return `✅ Correct! +${points}`;
  }
  if (result === "title") return "✅ Right, but someone was faster.";
  if (result === "artist" && !round.artistFound.has(userId)) {
    round.artistFound.add(userId);
    game.scores.set(userId, (game.scores.get(userId) ?? 0) + ARTIST_POINTS);
    return `🎤 Right artist, +${ARTIST_POINTS}! Now the title?`;
  }
  if (result === "artist") return "You already got the artist. Now the title?";
  return `❌ Not quite. ${MAX_ATTEMPTS - tries} guess(es) left.`;
}
