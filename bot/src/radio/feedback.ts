import { lavalink } from "../client.js";
import { refillRadio } from "./radio.js";
import { recordSignal } from "./store.js";

const EARLY_SKIP_MS = 30_000;

export function registerRadio() {
  lavalink.options.playerOptions!.onEmptyQueue = {
    ...lavalink.options.playerOptions!.onEmptyQueue,
    autoPlayFunction: async (player, lastTrack) => {
      await refillRadio(player, lastTrack).catch((err) => console.error("radio refill failed", err));
    },
  };

  lavalink.on("trackStart", (player) => {
    player.setData("trackStartedAt", Date.now());
  });

  lavalink.on("trackEnd", (player, track, payload) => {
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
