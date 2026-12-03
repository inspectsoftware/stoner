import type { SearchPlatform } from "lavalink-client";

export const SEARCH_SOURCES = {
  "YouTube Music": "ytmsearch",
  YouTube: "ytsearch",
  SoundCloud: "scsearch",
  Spotify: "spsearch",
  Deezer: "dzsearch",
  "Apple Music": "amsearch",
  "Yandex Music": "ymsearch",
} as const satisfies Record<string, SearchPlatform>;

export const searchPlatformOf = (name: string | null): SearchPlatform =>
  SEARCH_SOURCES[name as keyof typeof SEARCH_SOURCES] ?? "ytmsearch";

export function disabledSourceOf(err: unknown): string | null {
  return /has not '([^']+)' enabled/.exec(String(err))?.[1] ?? null;
}
