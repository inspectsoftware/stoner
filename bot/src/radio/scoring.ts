export interface TrackLike {
  info: {
    title: string;
    author?: string;
    duration?: number;
    isStream?: boolean;
  };
}

export type Signal = "like" | "dislike" | "earlySkip" | "finished";

export const SIGNAL_WEIGHTS: Record<Signal, { artist: number; track: number }> = {
  like: { artist: 3, track: 3 },
  dislike: { artist: -3, track: -5 },
  earlySkip: { artist: -1, track: -2 },
  finished: { artist: 1, track: 0 },
};

export const BANNED_TRACK = -3;
export const BANNED_ARTIST = -5;
const FAVOURITE_BONUS = 3;
const MAX_PER_ARTIST = 2;
const MIN_DURATION_MS = 60_000;
const MAX_DURATION_MS = 12 * 60_000;

export function normalizeArtist(author: string): string {
  return (
    author
      .toLowerCase()
      .replace(/\s*-\s*topic$/, "")
      .replace(/vevo$/, "")
      .split(/,|&|\s(?:feat\.?|ft\.?|x)\s/)[0]
      ?.trim() ?? ""
  );
}

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[([][^)\]]*[)\]]/g, "")
    .replace(/\b(official|lyrics?|audio|video|music video|hd|4k)\b/g, "")
    .replace(/\s*-\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const artistKey = (t: TrackLike) => `artist:${normalizeArtist(t.info.author ?? "")}`;

export function trackKey(t: TrackLike): string {
  const artist = normalizeArtist(t.info.author ?? "");
  const title = normalizeTitle(t.info.title);
  const withoutArtist = title.startsWith(`${artist} - `) ? title.slice(artist.length + 3) : title;
  return `track:${artist}|${withoutArtist}`;
}

export type Scores = ReadonlyMap<string, number>;

const scoreOf = (scores: Scores, key: string) => scores.get(key) ?? 0;

export function isBanned(t: TrackLike, scores: Scores): boolean {
  return scoreOf(scores, trackKey(t)) <= BANNED_TRACK || scoreOf(scores, artistKey(t)) <= BANNED_ARTIST;
}

export function rankCandidates<T extends TrackLike>(
  candidates: readonly T[],
  scores: Scores,
  options: { exclude: ReadonlySet<string>; favouriteArtists?: ReadonlySet<string>; limit: number },
): T[] {
  const seen = new Set(options.exclude);
  const ranked = candidates
    .filter((t) => {
      const key = trackKey(t);
      if (seen.has(key) || t.info.isStream || isBanned(t, scores)) return false;
      const duration = t.info.duration ?? 0;
      if (duration < MIN_DURATION_MS || duration > MAX_DURATION_MS) return false;
      seen.add(key);
      return true;
    })
    .map((t, index) => {
      const favourite = options.favouriteArtists?.has(normalizeArtist(t.info.author ?? "")) ? FAVOURITE_BONUS : 0;
      return { t, value: scoreOf(scores, artistKey(t)) + scoreOf(scores, trackKey(t)) + favourite - index * 0.1 };
    })
    .sort((a, b) => b.value - a.value);

  const perArtist = new Map<string, number>();
  const picked: T[] = [];
  for (const { t } of ranked) {
    const artist = artistKey(t);
    const count = perArtist.get(artist) ?? 0;
    if (count >= MAX_PER_ARTIST) continue;
    perArtist.set(artist, count + 1);
    picked.push(t);
    if (picked.length === options.limit) break;
  }
  return picked;
}

export function pickSeed<T extends TrackLike>(recentFirst: readonly T[], scores: Scores, random = Math.random): T | undefined {
  const weighted = recentFirst
    .filter((t) => !isBanned(t, scores))
    .map((t, index) => {
      const score = scoreOf(scores, artistKey(t)) + scoreOf(scores, trackKey(t));
      const recency = index === 0 ? 2 : 1;
      return { t, weight: 2 ** Math.max(-2, Math.min(4, score)) * recency };
    });
  const total = weighted.reduce((sum, w) => sum + w.weight, 0);
  let roll = random() * total;
  for (const w of weighted) {
    roll -= w.weight;
    if (roll < 0) return w.t;
  }
  return weighted.at(-1)?.t;
}
