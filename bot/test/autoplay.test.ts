import { LavalinkManager, type Player, type Track } from "lavalink-client";
import { beforeEach, expect, it, vi } from "vitest";

const { guard, search, shared } = vi.hoisted(() => ({
  guard: { listenerCount: vi.fn() },
  search: vi.fn(),
  shared: { lavalink: undefined as unknown },
}));
vi.mock("../src/client.js", () => shared);
vi.mock("../src/player/guard.js", () => guard);
vi.mock("../src/player/session.js", () => ({ search }));
vi.mock("../src/radio/store.js", () => ({
  favouriteArtists: async () => new Set(),
  loadScores: async () => new Map(),
  recordSignal: async () => {},
}));

const lavalink = new LavalinkManager({
  nodes: [{ id: "main", host: "localhost", port: 1, authorization: "x" }],
  sendToShard: () => {},
  client: { id: "1" },
  playerOptions: { minAutoPlayMs: 0 },
});
shared.lavalink = lavalink;

const { registerRadio } = await import("../src/radio/feedback.js");
const { startRadio, stopRadio } = await import("../src/radio/radio.js");
registerRadio();

const song = (name: string) =>
  ({
    encoded: name,
    info: { identifier: name, title: name, author: `by ${name}`, duration: 200_000, sourceName: "youtube", isrc: null },
    pluginInfo: {},
    requester: { id: "7", username: "u" },
  }) as unknown as Track;

const node = lavalink.nodeManager.nodes.get("main")!;
Object.assign(node, { sessionId: "s", updatePlayer: vi.fn(async () => ({})), destroyPlayer: vi.fn(async () => {}) });

const endTrack = (player: Player, reason = "finished") =>
  (node as unknown as { trackEnd: (...args: unknown[]) => Promise<void> }).trackEnd(player, player.queue.current, {
    type: "TrackEndEvent",
    reason,
  });

let player: Player;
let guild = 0;
beforeEach(() => {
  guard.listenerCount.mockReturnValue(1);
  search.mockReset().mockImplementation(async () => ({ tracks: ["A", "B", "C", "D"].map(song) }));
  player = lavalink.createPlayer({ guildId: String(++guild), voiceChannelId: "1", node });
  player.queue.current = song("A");
});

it("plays every similar song once and then stops", async () => {
  const played = new Set<string>();
  for (let n = 0; n < 3; n++) {
    await endTrack(player);
    expect(player.queue.tracks).toHaveLength(0);
    played.add(player.queue.current!.info.title);
  }
  expect([...played].sort()).toEqual(["B", "C", "D"]);
  await endTrack(player);
  expect(player.queue.current).toBeNull();
});

it("leaves queued songs alone", async () => {
  await player.queue.add(song("Queued"));
  await endTrack(player);
  expect(player.queue.current?.info.title).toBe("Queued");
  expect(search).not.toHaveBeenCalled();
});

it("drops its pick when someone queues a song during the search", async () => {
  search.mockImplementation(async () => {
    if (!player.queue.tracks.length) await player.queue.add(song("Queued"));
    return { tracks: [song("B"), song("C")] };
  });
  await endTrack(player);
  expect(player.queue.current?.info.title).toBe("Queued");
  expect(player.queue.tracks).toHaveLength(0);
});

it.each([
  ["radio stop was used", () => stopRadio(player)],
  ["nobody is listening", () => void guard.listenerCount.mockReturnValue(0)],
  ["a quiz is running", () => void player.setData("quiz", true)],
])("stays quiet when %s", async (_, arrange) => {
  arrange();
  await endTrack(player);
  expect(player.queue.current).toBeNull();
});

it("is back on after radio start", async () => {
  stopRadio(player);
  await startRadio(player, { kind: "track", label: "A", startedBy: { id: "7", username: "u" } }, null);
  expect(player.getData("autoplayOff")).toBeUndefined();
});

it("gives up after three songs in a row fail to load", async () => {
  search.mockImplementation(async () => ({ tracks: Array.from({ length: 20 }, (_, n) => song(`S${n}`)) }));
  for (let failures = 1; failures <= 3; failures++) {
    expect(player.queue.current).not.toBeNull();
    lavalink.emit("trackError", player, player.queue.current, {} as never);
    await endTrack(player, "loadFailed");
  }
  expect(player.queue.current).toBeNull();
});
