import { desc, eq } from "drizzle-orm";
import type { Track } from "lavalink-client";
import type { Requester } from "../client.js";
import { db } from "../db/index.js";
import { playHistory } from "../db/schema.js";
import { search } from "../player/session.js";
import { getTracks, type Playlist } from "../playlists/store.js";
import { trackKey } from "../radio/scoring.js";
import { shuffled } from "../util/shuffle.js";

const MIN_CLIP_SOURCE_MS = 60_000;
const MAX_TRACK_MS = 15 * 60_000;

async function resolve(query: string, requester: Requester): Promise<Track | null> {
  const result = await search(query, /^https?:\/\//i.test(query) ? undefined : "ytmsearch", requester).catch(() => null);
  return result?.tracks[0] ?? null;
}

async function searchPool(queries: string[], requester: Requester): Promise<Track[]> {
  const results = await Promise.all(queries.map((q) => search(q, "ytmsearch", requester).catch(() => null)));
  return results.flatMap((r) => r?.tracks ?? []);
}

const playable = (t: Track) =>
  !t.info.isStream && t.info.isSeekable && t.info.duration >= MIN_CLIP_SOURCE_MS && t.info.duration <= MAX_TRACK_MS;

function pickDistinct(tracks: Track[], rounds: number): Track[] {
  const seen = new Set<string>();
  return tracks.filter((t) => playable(t) && !seen.has(trackKey(t)) && seen.add(trackKey(t))).slice(0, rounds);
}

async function resolveQueries(queries: string[], rounds: number, requester: Requester): Promise<Track[]> {
  const out: Track[] = [];
  for (const q of queries.slice(0, rounds * 2)) {
    const track = await resolve(q, requester);
    if (track) out.push(track);
    if (pickDistinct(out, rounds).length >= rounds) break;
  }
  return pickDistinct(out, rounds);
}

export async function quizTracks(options: {
  guildId: string;
  rounds: number;
  genre: string | null;
  playlist: Playlist | null;
  requester: Requester;
}): Promise<Track[]> {
  const { guildId, rounds, genre, playlist, requester } = options;

  if (playlist) {
    const rows = shuffled(await getTracks(playlist.id));
    return resolveQueries(rows.map((r) => r.uri ?? `${r.title} ${r.author}`), rounds, requester);
  }

  if (genre) {
    return pickDistinct(shuffled(await searchPool([`${genre} hits`, `${genre} songs`, `best ${genre}`], requester)), rounds);
  }

  const history = await db
    .selectDistinctOn([playHistory.uri], { uri: playHistory.uri })
    .from(playHistory)
    .where(eq(playHistory.guildId, guildId))
    .orderBy(playHistory.uri, desc(playHistory.playedAt))
    .limit(300);
  const fromHistory = await resolveQueries(
    shuffled(history.flatMap((h) => (h.uri ? [h.uri] : []))),
    rounds,
    requester,
  );
  if (fromHistory.length >= rounds) return fromHistory;
  const fallback = await searchPool(["top hits", "greatest hits 2000s", "popular songs"], requester);
  return pickDistinct([...fromHistory, ...shuffled(fallback)], rounds);
}
