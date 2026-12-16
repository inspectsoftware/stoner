import { Events } from "discord.js";
import { client, lavalink } from "../client.js";
import { activityFor } from "./activity.js";

const PRESENCE_REFRESH_MS = 5_000;

export function registerPresence() {
  let shown = "null";

  client.on(Events.ShardReady, () => {
    shown = "null";
  });

  setInterval(() => {
    if (!client.isReady()) return;
    const songs = [...lavalink.players.values()].flatMap((p) =>
      p.playing && !p.paused && !p.getData("quiz") && p.queue.current ? [p.queue.current.info] : [],
    );
    const activity = activityFor(songs);
    const next = JSON.stringify(activity);
    if (next === shown) return;
    shown = next;
    client.user.setPresence({ activities: activity ? [activity] : [] });
  }, PRESENCE_REFRESH_MS);
}
