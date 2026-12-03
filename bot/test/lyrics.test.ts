import { describe, expect, it } from "vitest";
import { currentLineIndex, lyricWindow, plainLyrics } from "../src/lyrics/window.js";

const lines = ["one", "two", "", "four", "five", "six", "seven", "eight"].map((line, n) => ({ timestamp: n * 1000, line }));

describe("currentLineIndex", () => {
  it("finds the last line that has started", () => {
    expect(currentLineIndex(lines, -1)).toBe(-1);
    expect(currentLineIndex(lines, 0)).toBe(0);
    expect(currentLineIndex(lines, 2500)).toBe(2);
    expect(currentLineIndex(lines, 99_000)).toBe(7);
  });
});

describe("lyricWindow", () => {
  it("highlights the current line with context and marks instrumental gaps", () => {
    expect(lyricWindow(lines, 3, 1, 1)).toBe("-# ♪\n**▶ four**\n-# five");
  });

  it("shows the opening lines before the song starts", () => {
    expect(lyricWindow(lines, -1, 2, 2)).toBe("-# one\n-# two\n-# ♪");
  });
});

describe("plainLyrics", () => {
  it("trims long lyrics", () => {
    expect(plainLyrics("abc", 10)).toBe("abc");
    expect(plainLyrics("a".repeat(20), 10)).toBe(`${"a".repeat(10)}\n…`);
  });
});
