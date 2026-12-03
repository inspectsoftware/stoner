import { describe, expect, it } from "vitest";
import { formatMs, parseTime, progressBar } from "../src/util/time.js";

describe("parseTime", () => {
  it.each([
    ["83", 83_000],
    ["1:23", 83_000],
    ["1:02:03", 3_723_000],
    ["0", 0],
  ])("%s → %i ms", (input, ms) => expect(parseTime(input)).toBe(ms));

  it.each(["", "abc", "1:x", "-5", "1:2:3:4", "1.5"])("rejects %j", (input) => expect(parseTime(input)).toBeNull());
});

describe("formatMs", () => {
  it("formats minutes and hours", () => {
    expect(formatMs(83_000)).toBe("1:23");
    expect(formatMs(3_723_000)).toBe("1:02:03");
    expect(formatMs(-5)).toBe("0:00");
  });
});

describe("progressBar", () => {
  it("keeps a fixed width and clamps the knob", () => {
    for (const pos of [0, 50, 100, 500]) expect([...progressBar(pos, 100, 10)]).toHaveLength(10);
    expect(progressBar(0, 100, 5)).toBe("🔘▬▬▬▬");
    expect(progressBar(100, 100, 5)).toBe("▬▬▬▬🔘");
    expect(progressBar(10, 0, 5)).toBe("🔘▬▬▬▬");
  });
});
