import { and, eq, inArray, sql } from "drizzle-orm";
import { db, redis } from "../db/index.js";
import { radioFeedback, userFavs } from "../db/schema.js";
import { artistKey, normalizeArtist, SIGNAL_WEIGHTS, trackKey, type Signal, type TrackLike } from "./scoring.js";

export type FavKind = (typeof userFavs.$inferSelect)["kind"];

export async function loadScores(guildId: string, tracks: readonly TrackLike[]): Promise<Map<string, number>> {
  const keys = [...new Set(tracks.flatMap((t) => [artistKey(t), trackKey(t)]))];
  if (!keys.length) return new Map();
  const rows = await db
    .select({ key: radioFeedback.key, score: radioFeedback.score })
    .from(radioFeedback)
    .where(and(eq(radioFeedback.guildId, guildId), inArray(radioFeedback.key, keys)));
  return new Map(rows.map((r) => [r.key, r.score]));
}

async function bump(guildId: string, key: string, delta: number) {
  if (!delta) return;
  await db
    .insert(radioFeedback)
    .values({ guildId, key, score: delta })
    .onConflictDoUpdate({
      target: [radioFeedback.guildId, radioFeedback.key],
      set: { score: sql`${radioFeedback.score} + ${delta}`, updatedAt: sql`now()` },
    });
}

export async function recordSignal(guildId: string, track: TrackLike, signal: Signal) {
  const weights = SIGNAL_WEIGHTS[signal];
  await Promise.all([bump(guildId, artistKey(track), weights.artist), bump(guildId, trackKey(track), weights.track)]);
}

export async function firstVote(guildId: string, userId: string, track: TrackLike): Promise<boolean> {
  const set = await redis.set(`rated:${guildId}:${trackKey(track)}:${userId}`, "1", { NX: true, EX: 86_400 });
  return set === "OK";
}

export async function listFavs(userId: string) {
  return db.select().from(userFavs).where(eq(userFavs.userId, userId));
}

export async function addFav(userId: string, kind: FavKind, value: string) {
  await db.insert(userFavs).values({ userId, kind, value: value.trim() }).onConflictDoNothing();
}

export async function removeFav(userId: string, kind: FavKind, value: string) {
  const removed = await db
    .delete(userFavs)
    .where(and(eq(userFavs.userId, userId), eq(userFavs.kind, kind), eq(userFavs.value, value.trim())))
    .returning();
  return removed.length > 0;
}

export async function favouriteArtists(userId: string): Promise<Set<string>> {
  const favs = await listFavs(userId);
  return new Set(favs.filter((f) => f.kind === "artist").map((f) => normalizeArtist(f.value)));
}
