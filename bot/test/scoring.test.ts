import { describe, expect, it } from "vitest";
import {
  artistKey,
  isBanned,
  normalizeArtist,
  pickSeed,
  rankCandidates,
  trackKey,
  type TrackLike,
} from "../src/radio/scoring.js";

const track = (title: string, author: string, duration = 200_000): TrackLike => ({ info: { title, author, duration } });

describe("normalizing", () => {
  it.each([
    ["Radiohead - Topic", "radiohead"],
    ["RadioheadVEVO", "radiohead"],
    ["Daft Punk, Pharrell Williams", "daft punk"],
    ["Calvin Harris feat. Rihanna", "calvin harris"],
    ["Skrillex x Fred again..", "skrillex"],
    ["X Ambassadors", "x ambassadors"],
  ])("%s → %s", (author, expected) => expect(normalizeArtist(author)).toBe(expected));

  it("treats the same song from different uploads as one track", () => {
    expect(trackKey(track("Radiohead - Creep (Official Video)", "RadioheadVEVO"))).toBe(
      trackKey(track("Creep", "Radiohead")),
    );
  });
});

describe("rankCandidates", () => {
  const none = new Map<string, number>();

  it("drops excluded, duplicate, banned, too short and too long tracks", () => {
    const keep = track("Keep", "A");
    const result = rankCandidates(
      [
        track("Played", "A"),
        keep,
        track("Keep (Lyrics)", "A"),
        track("Banned", "B"),
        track("Short", "C", 30_000),
        track("Mix", "D", 3_600_000),
      ],
      new Map([[trackKey(track("Banned", "B")), -5]]),
      { exclude: new Set([trackKey(track("Played", "A"))]), limit: 10 },
    );
    expect(result).toEqual([keep]);
  });

  it("puts liked and favourite artists first and caps each artist at two", () => {
    const candidates = [track("1", "Meh"), track("2", "Liked"), track("3", "Liked"), track("4", "Liked"), track("5", "Fav")];
    const result = rankCandidates(candidates, new Map([[artistKey(track("", "Liked")), 4]]), {
      exclude: new Set(),
      favouriteArtists: new Set(["fav"]),
      limit: 10,
    });
    expect(result.map((t) => t.info.title)).toEqual(["2", "3", "5", "1"]);
  });

  it("respects the limit", () => {
    const candidates = ["a", "b", "c", "d"].map((a) => track("t", a));
    expect(rankCandidates(candidates, none, { exclude: new Set(), limit: 2 })).toHaveLength(2);
  });
});

describe("pickSeed", () => {
  it("never picks a banned track or artist", () => {
    const banned = track("Bad", "Nope");
    const scores = new Map([[artistKey(banned), -5]]);
    for (const r of [0, 0.5, 0.999]) expect(pickSeed([banned, track("Good", "Yes")], scores, () => r)?.info.title).toBe("Good");
    expect(isBanned(banned, scores)).toBe(true);
  });

  it("favours liked tracks", () => {
    const liked = track("Liked", "L");
    const recent = [track("New", "N"), liked];
    const scores = new Map([[trackKey(liked), 4]]);
    const picks = Array.from({ length: 100 }, (_, n) => pickSeed(recent, scores, () => n / 100)?.info.title);
    expect(picks.filter((t) => t === "Liked").length).toBeGreaterThan(80);
  });

  it("returns undefined with nothing to pick from", () => {
    expect(pickSeed([], new Map())).toBeUndefined();
  });
});
