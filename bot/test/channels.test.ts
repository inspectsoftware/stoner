import { describe, expect, it } from "vitest";
import { channelIdOf } from "../src/util/channels.js";

describe("channelIdOf", () => {
  it("reads IDs, mentions and channel links", () => {
    expect(channelIdOf("1578041664151486545")).toBe("1578041664151486545");
    expect(channelIdOf(" <#1578041664151486545> ")).toBe("1578041664151486545");
    expect(channelIdOf("https://discord.com/channels/1558550454336495646/1578041664151486545")).toBe("1578041664151486545");
    expect(channelIdOf("https://ptb.discord.com/channels/1558550454336495646/1578041664151486545/")).toBe("1578041664151486545");
  });

  it("rejects anything else", () => {
    expect(channelIdOf("vc1")).toBeNull();
    expect(channelIdOf("https://discord.com/channels/1558550454336495646/1578041664151486545/1600000000000000000")).toBeNull();
    expect(channelIdOf("https://evil.example/channels/1558550454336495646/1578041664151486545")).toBeNull();
  });
});
