import { describe, expect, it } from "vitest";
import { activeEffects, SLOWED_RATE } from "../src/player/filters.js";

const off = { nightcore: false, vaporwave: false, rotation: false, karaoke: false, tremolo: false, vibrato: false, lowPass: false };

describe("activeEffects", () => {
  it("is empty when nothing is on", () => {
    expect(activeEffects({ filters: off, data: { timescale: { speed: 1, pitch: 1, rate: 1 } } })).toEqual([]);
  });

  it("names presets and toggles", () => {
    expect(
      activeEffects({ filters: { ...off, nightcore: true, rotation: true, karaoke: true }, data: {} }, "bassboost high"),
    ).toEqual(["bassboost high", "nightcore", "8D", "karaoke"]);
  });

  it("hides raw timescale values behind nightcore and vaporwave", () => {
    expect(activeEffects({ filters: { ...off, vaporwave: true }, data: { timescale: { speed: 0.85, pitch: 0.8 } } })).toEqual([
      "vaporwave",
    ]);
  });

  it("recognises slowed and custom speed/pitch", () => {
    expect(activeEffects({ filters: off, data: { timescale: { rate: SLOWED_RATE } } })).toEqual(["slowed"]);
    expect(activeEffects({ filters: off, data: { timescale: { speed: 1.25, pitch: 0.9 } } })).toEqual([
      "speed 1.25x",
      "pitch 0.9x",
    ]);
  });
});
