export interface TimedLine {
  timestamp: number;
  line: string;
}

export function currentLineIndex(lines: readonly TimedLine[], positionMs: number): number {
  let index = -1;
  for (const [n, l] of lines.entries()) {
    if (l.timestamp > positionMs) break;
    index = n;
  }
  return index;
}

export function lyricWindow(lines: readonly TimedLine[], index: number, before = 2, after = 4): string {
  const start = Math.max(0, index - before);
  return lines
    .slice(start, Math.max(index, 0) + after + 1)
    .map((l, n) => {
      const text = l.line.trim() || "♪";
      return start + n === index ? `**▶ ${text}**` : `-# ${text}`;
    })
    .join("\n");
}

export function plainLyrics(text: string, limit = 4000): string {
  return text.length > limit ? `${text.slice(0, limit).trimEnd()}\n…` : text;
}
