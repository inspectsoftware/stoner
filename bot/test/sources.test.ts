import { describe, expect, it } from "vitest";
import { disabledSourceOf } from "../src/util/sources.js";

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
