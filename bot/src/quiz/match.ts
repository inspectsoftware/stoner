import { normalizeArtist, normalizeTitle } from "../radio/scoring.js";

export type GuessResult = "title" | "artist" | null;

export function clean(text: string): string {
  return normalizeTitle(text)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s(feat|ft)\.?\s.*$/, "")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, n) => n);
  for (let x = 1; x <= a.length; x++) {
    const current = [x];
    for (let y = 1; y <= b.length; y++) {
      const cost = a[x - 1] === b[y - 1] ? 0 : 1;
      current[y] = Math.min(previous[y]! + 1, current[y - 1]! + 1, previous[y - 1]! + cost);
    }
    previous = current;
  }
  return 1 - previous[b.length]! / Math.max(a.length, b.length);
}

function closeEnough(guess: string, target: string): boolean {
  if (!target) return false;
  if (similarity(guess, target) >= 0.8) return true;
  if (guess.length >= 4 && target.includes(guess) && guess.length >= target.length * 0.6) return true;
  return target.length >= 4 && guess.includes(target) && target.length >= guess.length * 0.6;
}

export function titleCandidates(title: string, artist: string): string[] {
  const cleanArtist = clean(normalizeArtist(artist));
  const parts = title.split(/\s[-–—]\s/).map(clean);
  return [clean(title), ...parts].filter((p) => p && p !== cleanArtist);
}

export function matchGuess(guess: string, title: string, artist: string): GuessResult {
  const g = clean(guess);
  if (g.length < 2) return null;
  if (titleCandidates(title, artist).some((t) => closeEnough(g, t))) return "title";
  const a = clean(normalizeArtist(artist));
  return a && closeEnough(g, a) ? "artist" : null;
}

export const TITLE_POINTS = 3;
export const ARTIST_POINTS = 1;
export const MAX_SPEED_BONUS = 2;

export function titlePoints(elapsedMs: number, roundMs: number): number {
  const left = Math.max(0, 1 - elapsedMs / roundMs);
  return TITLE_POINTS + Math.round(left * MAX_SPEED_BONUS);
}
