import type { Track } from "lavalink-client";
import { describe, expect, it } from "vitest";
import { queuedPlaylistCard, queuedTrackCard } from "../src/player/queuedCard.js";

const track = (info: object = {}, pluginInfo: object = {}) =>
  ({
    info: {
      title: "Red Sex",
      author: "Vessel",
      uri: "https://www.youtube.com/watch?v=gZD36RI9jTg",
      artworkUrl: "https://img/cover.jpg",
      duration: 365_000,
      isStream: false,
      sourceName: "youtube",
      ...info,
    },
    pluginInfo,
  }) as unknown as Track;

const fieldsOf = (embed: ReturnType<typeof queuedTrackCard>) =>
  Object.fromEntries((embed.toJSON().fields ?? []).map((f) => [f.name, f.value]));

describe("queuedTrackCard", () => {
  it("shows the cover, link, artist, length, source, requester, position and album", () => {
    const embed = queuedTrackCard(track({}, { albumName: "Punish, Honey" }), 3, "42");
    expect(embed.toJSON()).toMatchObject({
      author: { name: "Added to the queue" },
      title: "Red Sex",
      url: "https://www.youtube.com/watch?v=gZD36RI9jTg",
      description: "Vessel",
      thumbnail: { url: "https://img/cover.jpg" },
    });
    expect(fieldsOf(embed)).toEqual({
      Length: "6:05",
      Source: "YouTube",
      "Requested by": "<@42>",
      Position: "#3",
      Album: "Punish, Honey",
    });
  });

  it("copes with a live stream that has no cover, artist or link and starts at once", () => {
    const embed = queuedTrackCard(track({ isStream: true, artworkUrl: null, author: "", uri: "", sourceName: "mixer" }), 0, "42");
    expect(embed.toJSON().author?.name).toBe("Playing now");
    expect(fieldsOf(embed)).toEqual({ Length: "🔴 Live", Source: "mixer", "Requested by": "<@42>" });
  });
});

describe("queuedPlaylistCard", () => {
  it("sums the tracks and falls back to the first cover", () => {
    const embed = queuedPlaylistCard({ name: "Mix", title: "Mix", selectedTrack: null, duration: 0 }, [track(), track()], "42");
    expect(embed.toJSON()).toMatchObject({ title: "Mix", thumbnail: { url: "https://img/cover.jpg" } });
    expect(fieldsOf(embed)).toEqual({ Tracks: "2", Length: "12:10", Source: "YouTube", "Requested by": "<@42>" });
  });
});
