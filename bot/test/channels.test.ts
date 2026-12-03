import { describe, expect, it } from "vitest";
import { channelIdOf } from "../src/util/channels.js";

describe("channelIdOf", () => {
  it("reads IDs, mentions and channel links", () => {
    expect(channelIdOf("222222222222222222")).toBe("222222222222222222");
    expect(channelIdOf(" <#222222222222222222> ")).toBe("222222222222222222");
    expect(channelIdOf("https://discord.com/channels/111111111111111111/222222222222222222")).toBe("222222222222222222");
    expect(channelIdOf("https://ptb.discord.com/channels/111111111111111111/222222222222222222/")).toBe("222222222222222222");
  });

  it("rejects anything else", () => {
    expect(channelIdOf("vc1")).toBeNull();
    expect(channelIdOf("https://discord.com/channels/111111111111111111/222222222222222222/333333333333333333")).toBeNull();
    expect(channelIdOf("https://evil.example/channels/111111111111111111/222222222222222222")).toBeNull();
  });
});
