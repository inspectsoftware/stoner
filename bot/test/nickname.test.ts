import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { client, lavalink, originals } = vi.hoisted(() => ({
  client: { isReady: () => true, guilds: { cache: new Map<string, unknown>() } },
  lavalink: { getPlayer: vi.fn() },
  originals: new Map<string, string>(),
}));
vi.mock("../src/client.js", () => ({ client, lavalink }));
vi.mock("../src/db/index.js", () => ({
  redis: {
    hSetNX: async (_key: string, id: string, name: string) => void (originals.has(id) || originals.set(id, name)),
    hGet: async (_key: string, id: string) => originals.get(id) ?? null,
    hDel: async (_key: string, id: string) => originals.delete(id),
  },
}));

const CHECK = 5_000;
const song = (title: string, { paused = false, quiz = false } = {}) => ({
  playing: true,
  paused,
  getData: () => quiz,
  queue: { current: { info: { title } } },
});

async function start(nickname: string | null, allowed = true) {
  const me = {
    nickname,
    permissions: { has: () => allowed },
    setNickname: vi.fn(async (name: string | null) => void (me.nickname = name)),
  };
  client.guilds.cache.set("1", { id: "1", members: { me } });
  vi.resetModules();
  const { registerNickname } = await import("../src/player/nickname.js");
  registerNickname();
  return me;
}
const tick = () => vi.advanceTimersByTimeAsync(CHECK);

beforeEach(() => {
  vi.useFakeTimers();
  originals.clear();
  lavalink.getPlayer.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("follows the song once per change and puts the old nickname back", async () => {
  const me = await start("DJ Frog");
  lavalink.getPlayer.mockReturnValue(song("First"));
  await tick();
  await tick();
  lavalink.getPlayer.mockReturnValue(song("Second"));
  await tick();
  lavalink.getPlayer.mockReturnValue(song("Second", { paused: true }));
  await tick();
  await tick();
  expect(me.setNickname.mock.calls).toEqual([["First"], ["Second"], ["DJ Frog"]]);
});

it("restores the nickname from before a restart", async () => {
  originals.set("1", "");
  const me = await start("Old song");
  await tick();
  expect(me.setNickname.mock.calls).toEqual([[null]]);
});

it("leaves the nickname alone when idle, in a quiz or without permission", async () => {
  const idle = await start("DJ Frog");
  await tick();
  lavalink.getPlayer.mockReturnValue(song("Answer", { quiz: true }));
  await tick();
  expect(idle.setNickname).not.toHaveBeenCalled();

  const forbidden = await start(null, false);
  lavalink.getPlayer.mockReturnValue(song("First"));
  await tick();
  expect(forbidden.setNickname).not.toHaveBeenCalled();
});

it("tries a refused song name only once", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const me = await start(null);
  me.setNickname.mockRejectedValue(new Error("refused"));
  lavalink.getPlayer.mockReturnValue(song("First"));
  await tick();
  await tick();
  expect(me.setNickname).toHaveBeenCalledTimes(1);
});

it("fits long titles into Discord's 32 characters without splitting an emoji", async () => {
  const { nicknameFor } = await import("../src/player/nickname.js");
  expect(nicknameFor("a".repeat(32))).toBe("a".repeat(32));
  expect(nicknameFor("a".repeat(33))).toBe(`${"a".repeat(31)}…`);
  expect(nicknameFor(`${"a".repeat(30)}🎵🎵`)).toBe(`${"a".repeat(30)}…`);
});
