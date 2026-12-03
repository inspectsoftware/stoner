import type { SearchPlatform } from "lavalink-client";

export interface Query {
  query: string;
  source?: SearchPlatform;
}

export interface SeedInfo {
  sourceName: string;
  identifier: string;
  isrc: string | null;
}

export const youtubeMix = (videoId: string): Query => ({
  query: `https://www.youtube.com/watch?v=${videoId}&list=RD${videoId}`,
});

export function recommendationQueries({ sourceName, identifier, isrc }: SeedInfo): Query[] {
  const queries: Query[] = [];
  if (sourceName === "deezer") queries.push({ query: identifier, source: "dzrec" });
  if (sourceName === "yandexmusic") queries.push({ query: identifier, source: "ymrec" });
  if (sourceName === "spotify") queries.push({ query: `mix:track:${identifier}`, source: "sprec" });
  if (isrc) queries.push({ query: `mix:isrc:${isrc}`, source: "sprec" });
  if (sourceName === "youtube") queries.push(youtubeMix(identifier));
  return queries;
}
