import type { Player, Track } from "lavalink-client";
import type { Requester } from "../client.js";
import { search } from "../player/session.js";
import { recommendationQueries, youtubeMix, type Query } from "./queries.js";
import { pickSeed, rankCandidates, trackKey } from "./scoring.js";
import { favouriteArtists, loadScores } from "./store.js";

export type RadioKind = "track" | "artist" | "genre";

export interface RadioState {
  kind: RadioKind;
  label: string;
  startedBy: Requester;
}

const BATCH_SIZE = 5;
const SEED_WINDOW = 10;

export const radioOf = (player: Player) => player.getData<RadioState | undefined>("radio");

async function load(q: Query, requester: Requester): Promise<Track[]> {
  const result = await search(q.query, q.source, requester).catch(() => null);
  return result?.tracks ?? [];
}

async function recommend(seed: Track, requester: Requester): Promise<Track[]> {
  for (const q of recommendationQueries(seed.info)) {
    const tracks = await load(q, requester);
    if (tracks.length > 1) return tracks;
  }
  const [match] = await load({ query: `${seed.info.title} ${seed.info.author}`, source: "ytmsearch" }, requester);
  return match ? load(youtubeMix(match.info.identifier), requester) : [];
}

function anchorQuery(state: RadioState): Query | null {
  if (state.kind === "artist") return { query: state.label, source: "ytmsearch" };
  if (state.kind === "genre") return { query: `${state.label} music`, source: "ytmsearch" };
  return null;
}

export async function refillRadio(player: Player, lastTrack?: Track | null): Promise<number> {
  const state = radioOf(player);
  if (!state) return 0;

  const recent = [lastTrack, player.queue.current, ...player.queue.previous]
    .filter((t): t is Track => !!t)
    .slice(0, SEED_WINDOW);
  const seed = pickSeed(recent, await loadScores(player.guildId, recent));
  const anchor = anchorQuery(state);
  const [recommended, anchored] = await Promise.all([
    seed ? recommend(seed, state.startedBy) : [],
    anchor ? load(anchor, state.startedBy) : [],
  ]);
  const pool = [...recommended, ...anchored];

  const picks = rankCandidates(pool, await loadScores(player.guildId, pool), {
    exclude: new Set([...recent, ...player.queue.previous, ...player.queue.tracks].map(trackKey)),
    favouriteArtists: await favouriteArtists(state.startedBy.id),
    limit: BATCH_SIZE,
  });
  if (picks.length) await player.queue.add(picks);
  return picks.length;
}

export async function startRadio(player: Player, state: RadioState, seed: Track | null) {
  player.setData("radio", state);
  if (seed) await player.queue.add(seed, player.queue.current ? 0 : undefined);
  const added = await refillRadio(player, seed ?? player.queue.current);
  if (!player.playing && !player.paused && player.queue.tracks.length) await player.play();
  return added;
}

export function stopRadio(player: Player) {
  player.deleteData("radio");
}
