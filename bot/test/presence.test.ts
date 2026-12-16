import { EventEmitter } from "node:events";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const { client, lavalink, setPresence } = vi.hoisted(() => {
  const setPresence = vi.fn();
  return { client: {} as Record<string, unknown>, lavalink: { players: new Map<string, unknown>() }, setPresence };
});
vi.mock("../src/client.js", () => ({ client, lavalink }));

const { registerPresence } = await import("../src/player/presence.js");

const events = new EventEmitter();
Object.assign(client, { on: events.on.bind(events), isReady: () => true, user: { setPresence } });

const player = { playing: true, paused: false, quiz: false, queue: { current: { info: { title: "Song", author: "Artist" } } } };
const tick = () => vi.advanceTimersByTime(5_000);
const lastName = () => setPresence.mock.lastCall?.[0].activities[0]?.name;

beforeAll(() => {
  vi.useFakeTimers();
  lavalink.players.set("1", { ...player, getData: () => player.quiz, get paused() { return player.paused; } });
  registerPresence();
});
afterAll(() => void vi.useRealTimers());

it("shows the song once, clears on pause, returns after a reconnect and hides quiz songs", () => {
  tick();
  tick();
  expect(setPresence).toHaveBeenCalledTimes(1);
  expect(lastName()).toBe("Song");

  player.paused = true;
  tick();
  expect(setPresence).toHaveBeenLastCalledWith({ activities: [] });

  player.paused = false;
  tick();
  events.emit("shardReady");
  tick();
  expect(setPresence).toHaveBeenCalledTimes(4);
  expect(lastName()).toBe("Song");

  player.quiz = true;
  tick();
  expect(setPresence).toHaveBeenLastCalledWith({ activities: [] });
});
