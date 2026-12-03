import { describe, expect, it } from "vitest";
import { parseEmbed, spotifyLink } from "../src/util/spotify.js";

const page = (entity: object) =>
  `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { state: { data: { entity } } } } })}</script></html>`;

describe("spotifyLink", () => {
  it("reads track, playlist and localized album links", () => {
    expect(spotifyLink("https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b?si=abc")).toEqual({ kind: "track", id: "0VjIjW4GlUZAMYd2vXMi3b" });
    expect(spotifyLink("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M")).toEqual({ kind: "playlist", id: "37i9dQZF1DXcBWIGoYBM5M" });
    expect(spotifyLink("https://open.spotify.com/intl-de/album/4yP0hdKOZPNshxUOjY0cZj")).toEqual({ kind: "album", id: "4yP0hdKOZPNshxUOjY0cZj" });
  });

  it("ignores other links and plain searches", () => {
    expect(spotifyLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(spotifyLink("spotify blinding lights")).toBeNull();
  });
});

describe("parseEmbed", () => {
  it("reads a single track", () => {
    expect(parseEmbed(page({ name: "Blinding Lights", artists: [{ name: "The Weeknd" }] }))).toEqual({
      name: "Blinding Lights",
      songs: [{ title: "Blinding Lights", artist: "The Weeknd" }],
    });
  });

  it("reads a playlist's songs", () => {
    const list = parseEmbed(
      page({ name: "Mix", trackList: [{ title: "A", subtitle: "X, Y" }, { title: "B", subtitle: "Z" }, { title: "" }] }),
    );
    expect(list).toEqual({ name: "Mix", songs: [{ title: "A", artist: "X, Y" }, { title: "B", artist: "Z" }] });
  });

  it("returns null for a page without data", () => {
    expect(parseEmbed("<html></html>")).toBeNull();
  });
});
