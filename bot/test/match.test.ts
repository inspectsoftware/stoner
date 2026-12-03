import { describe, expect, it } from "vitest";
import { matchGuess, similarity, titlePoints } from "../src/quiz/match.js";

describe("matchGuess", () => {
  const title = "Daft Punk - Get Lucky (Official Audio) ft. Pharrell Williams";
  const artist = "Daft Punk";

  it.each([
    ["get lucky", "title"],
    ["Get Lucky!", "title"],
    ["get lucki", "title"],
    ["daft punk", "artist"],
    ["daft pnk", "artist"],
    ["one more time", null],
    ["g", null],
    ["", null],
  ])("%j → %s", (guess, expected) => expect(matchGuess(guess, title, artist)).toBe(expected));

  it("ignores accents and topic-channel suffixes", () => {
    expect(matchGuess("despacito", "Despacito", "Luis Fonsi - Topic")).toBe("title");
    expect(matchGuess("beyonce", "Halo", "Beyoncé")).toBe("artist");
  });

  it("doesn't accept a tiny fragment of a long title", () => {
    expect(matchGuess("love", "Love Will Tear Us Apart", "Joy Division")).toBeNull();
  });
});

describe("similarity", () => {
  it("is 1 for equal strings and 0 against empty", () => {
    expect(similarity("abc", "abc")).toBe(1);
    expect(similarity("abc", "")).toBe(0);
    expect(similarity("kitten", "sitting")).toBeCloseTo(1 - 3 / 7);
  });
});

describe("titlePoints", () => {
  it("rewards fast answers", () => {
    expect(titlePoints(0, 20_000)).toBe(5);
    expect(titlePoints(10_000, 20_000)).toBe(4);
    expect(titlePoints(20_000, 20_000)).toBe(3);
    expect(titlePoints(99_000, 20_000)).toBe(3);
  });
});
