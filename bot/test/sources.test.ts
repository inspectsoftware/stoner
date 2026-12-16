import { describe, expect, it } from "vitest";
import { disabledSourceOf, youtubeVideoId } from "../src/util/sources.js";

describe("disabledSourceOf", () => {
  it("pulls the source name out of lavalink-client's error", () => {
    expect(
      disabledSourceOf(new Error("Query / Link Provided for this Source but Lavalink Node has not 'spotify' enabled")),
    ).toBe("spotify");
  });

  it("ignores other errors", () => {
    expect(disabledSourceOf(new Error("socket hang up"))).toBeNull();
  });
});

describe("youtubeVideoId", () => {
  it.each([
    "https://music.youtube.com/watch?v=dir5nFkhpcc&si=3hayQd4dwZ_xDQbU&drli=1",
    "https://www.youtube.com/watch?si=abc&v=dir5nFkhpcc",
    "https://youtu.be/dir5nFkhpcc?si=abc",
    "https://youtube.com/shorts/dir5nFkhpcc",
  ])("finds the video in %s", (url) => {
    expect(youtubeVideoId(url)).toBe("dir5nFkhpcc");
  });

  it.each(["https://www.youtube.com/playlist?list=PLabcdefghijk", "https://example.com/watch?v=dir5nFkhpcc", "ado"])(
    "ignores %s",
    (query) => {
      expect(youtubeVideoId(query)).toBeNull();
    },
  );
});
