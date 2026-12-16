import { beforeEach, afterEach, expect, it, vi } from "vitest";

const { client, lavalink } = vi.hoisted(() => ({
  client: { guilds: { cache: new Map<string, unknown>() } },
  lavalink: { getPlayer: vi.fn() },
}));
vi.mock("../src/client.js", () => ({ client, lavalink }));

const CHECK = 10_000;
const COOLDOWN = 30_000;
const REFUSED_COOLDOWN = 5 * 60_000;
const song = (artworkUrl: string | null, quiz = false) => ({ getData: () => quiz, queue: { current: { info: { artworkUrl } } } });

async function start(banner: string | null = null) {
  const editMe = vi.fn(async (_options: { banner: string | null }) => ({}));
  client.guilds.cache.set("1", { id: "1", members: { me: { banner }, editMe } });
  vi.resetModules();
  (await import("../src/player/banner.js")).registerBanner();
  return editMe;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("shows the cover once, then waits out the cooldown and jumps to the latest song", async () => {
  const editMe = await start();
  lavalink.getPlayer.mockReturnValue(song("https://img/a.jpg"));
  await vi.advanceTimersByTimeAsync(CHECK * 2);
  expect(editMe.mock.calls).toEqual([[{ banner: "https://img/a.jpg" }]]);

  lavalink.getPlayer.mockReturnValue(song("https://img/b.jpg"));
  await vi.advanceTimersByTimeAsync(CHECK);
  lavalink.getPlayer.mockReturnValue(song("https://img/c.jpg"));
  expect(editMe).toHaveBeenCalledTimes(1);

  await vi.advanceTimersByTimeAsync(COOLDOWN);
  expect(editMe.mock.calls.slice(1)).toEqual([[{ banner: "https://img/c.jpg" }]]);
});

it("clears the banner when the music stops, also one left from an earlier run", async () => {
  const editMe = await start("oldhash");
  lavalink.getPlayer.mockReturnValue(undefined);
  await vi.advanceTimersByTimeAsync(CHECK * 2);
  expect(editMe.mock.calls).toEqual([[{ banner: null }]]);
});

it("never shows quiz songs or anything that isn't an https image", async () => {
  const editMe = await start();
  lavalink.getPlayer.mockReturnValue(song("https://img/answer.jpg", true));
  await vi.advanceTimersByTimeAsync(CHECK);
  lavalink.getPlayer.mockReturnValue(song("/etc/passwd"));
  await vi.advanceTimersByTimeAsync(CHECK);
  expect(editMe).not.toHaveBeenCalled();
});

it("backs off before trying again when Discord refuses", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const editMe = await start();
  editMe.mockRejectedValueOnce(new Error("too fast"));
  lavalink.getPlayer.mockReturnValue(song("https://img/a.jpg"));
  await vi.advanceTimersByTimeAsync(COOLDOWN * 2);
  expect(editMe).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(REFUSED_COOLDOWN);
  expect(editMe).toHaveBeenCalledTimes(2);
});
