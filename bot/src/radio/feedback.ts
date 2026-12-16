import type { Player, Track } from "lavalink-client";
import { lavalink } from "../client.js";
import { autoplaySimilar, radioOf, refillRadio } from "./radio.js";
import { recordSignal } from "./store.js";

const EARLY_SKIP_MS = 30_000;
const MAX_FAILURES_IN_A_ROW = 3;

const failuresOf = (player: Player) => player.getData<number | undefined>("failuresInARow") ?? 0;

async function continueMusic(player: Player, lastTrack: Track | null) {
  if (player.getData("quiz")) return;
  if (failuresOf(player) >= MAX_FAILURES_IN_A_ROW) return player.deleteData("failuresInARow");
  if (radioOf(player)) await refillRadio(player, lastTrack);
  else if (lastTrack) await autoplaySimilar(player, lastTrack);

  // lavalink-client leaves the last track out of queue.previous when autoplay adds songs.
  if (lastTrack && player.queue.tracks.length) {
    player.queue.previous.unshift(lastTrack);
    player.queue.previous.splice(player.queue.options.maxPreviousTracks);
  }
}

export function registerRadio() {
  lavalink.options.playerOptions!.onEmptyQueue = {
    ...lavalink.options.playerOptions!.onEmptyQueue,
    autoPlayFunction: async (player, lastTrack) => {
      await continueMusic(player, lastTrack).catch((err) => console.error("autoplay failed", err));
    },
  };

  lavalink.on("trackStart", (player) => {
    player.setData("trackStartedAt", Date.now());
  });

  lavalink.on("trackError", (player) => {
    player.setData("failuresInARow", failuresOf(player) + 1);
  });

  lavalink.on("trackEnd", (player, track, payload) => {
    if (payload.reason !== "loadFailed") player.deleteData("failuresInARow");
    if (!track || player.getData("quiz")) return;
    const elapsed = Date.now() - (player.getData<number | undefined>("trackStartedAt") ?? Date.now());
    const signal =
      payload.reason === "finished"
        ? "finished"
        : (payload.reason === "stopped" || payload.reason === "replaced") && elapsed < EARLY_SKIP_MS
          ? "earlySkip"
          : null;
    if (signal) void recordSignal(player.guildId, track, signal).catch((err) => console.error("feedback failed", err));
  });
}
