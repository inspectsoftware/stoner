import { describe, expect, it } from "vitest";
import { recommendationQueries } from "../src/radio/queries.js";

describe("recommendationQueries", () => {
  it("uses the native recommender, then Spotify by ISRC", () => {
    expect(recommendationQueries({ sourceName: "deezer", identifier: "123", isrc: "GB1" })).toEqual([
      { query: "123", source: "dzrec" },
      { query: "mix:isrc:GB1", source: "sprec" },
    ]);
    expect(recommendationQueries({ sourceName: "yandexmusic", identifier: "9", isrc: null })).toEqual([
      { query: "9", source: "ymrec" },
    ]);
    expect(recommendationQueries({ sourceName: "spotify", identifier: "abc", isrc: null })).toEqual([
      { query: "mix:track:abc", source: "sprec" },
    ]);
  });

  it("uses the YouTube mix for YouTube tracks", () => {
    expect(recommendationQueries({ sourceName: "youtube", identifier: "dQw4w9WgXcQ", isrc: null })).toEqual([
      { query: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ" },
    ]);
  });

  it("returns nothing for sources without a recommender", () => {
    expect(recommendationQueries({ sourceName: "soundcloud", identifier: "x", isrc: null })).toEqual([]);
  });
});
