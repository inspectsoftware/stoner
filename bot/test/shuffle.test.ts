import { describe, expect, it } from "vitest";
import { shuffled } from "../src/util/shuffle.js";
import { votesNeeded } from "../src/util/votes.js";

describe("shuffled", () => {
  it("keeps every item and leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffled(input);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("votesNeeded", () => {
  it.each([
    [1, 50, 1],
    [2, 50, 1],
    [3, 50, 2],
    [4, 50, 2],
    [5, 100, 5],
    [0, 50, 1],
    [7, 30, 3],
  ])("%i listeners at %i%% → %i", (listeners, percent, needed) => expect(votesNeeded(listeners, percent)).toBe(needed));
});
