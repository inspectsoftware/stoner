import { and, eq, isNotNull } from "drizzle-orm";
import type { LavalinkNode, RepeatMode } from "lavalink-client";
import { lavalink } from "../client.js";
import { db, getGuildSettings, redis } from "../db/index.js";
import { guildSettings } from "../db/schema.js";
import type { RadioState } from "../radio/radio.js";

const PLAYERS_KEY = "players";

interface SavedPlayer {
  guildId: string;
  voiceChannelId: string;
  textChannelId: string | null;
  volume: number;
  position: number;
  repeatMode: RepeatMode;
  paused: boolean;
  radio?: RadioState;
  autoplayOff?: boolean;
}

export async function savePlayers() {
  const players = [...lavalink.players.values()].filter((p) => !p.getData("quiz"));
  await Promise.all(players.map((p) => p.queue.utils.save()));
  const entries = players.flatMap((p): [string, string][] =>
    p.voiceChannelId
      ? [
          [
            p.guildId,
            JSON.stringify({
              guildId: p.guildId,
              voiceChannelId: p.voiceChannelId,
              textChannelId: p.textChannelId,
              volume: p.volume,
              position: p.position,
              repeatMode: p.repeatMode,
              paused: p.paused,
              radio: p.getData<RadioState | undefined>("radio"),
              autoplayOff: p.getData<boolean | undefined>("autoplayOff"),
            } satisfies SavedPlayer),
          ],
        ]
      : [],
  );
  if (entries.length) await redis.hSet(PLAYERS_KEY, Object.fromEntries(entries));
}

export async function createPlayer(options: { guildId: string; voiceChannelId: string; textChannelId: string | null; volume?: number }) {
  const settings = await getGuildSettings(options.guildId);
  const player = lavalink.createPlayer({
    guildId: options.guildId,
    voiceChannelId: options.voiceChannelId,
    textChannelId: options.textChannelId ?? undefined,
    volume: options.volume ?? 80,
    selfDeaf: true,
  });
  player.setData("stay247", settings.stay247);
  return player;
}

async function restoreOne(saved: SavedPlayer) {
  const player = await createPlayer(saved);
  await player.connect();
  await player.queue.utils.sync(true, false);
  await player.setRepeatMode(saved.repeatMode);
  if (saved.radio) player.setData("radio", saved.radio);
  if (saved.autoplayOff) player.setData("autoplayOff", true);
  if (player.queue.current) {
    await player.play({ clientTrack: player.queue.current, position: saved.position, paused: saved.paused });
  }
}

export async function resyncPlayers(node: LavalinkNode) {
  for (const player of lavalink.players.values()) {
    const { token, endpoint, sessionId, channelId } = player.voice;
    if (player.node.id !== node.id || !token || !endpoint || !sessionId) continue;
    const current = player.queue.current;
    await node
      .updatePlayer({
        guildId: player.guildId,
        noReplace: false,
        playerOptions: {
          voice: { token, endpoint, sessionId, channelId },
          ...(current?.encoded && {
            track: { encoded: current.encoded, userData: current.userData },
            position: player.position,
            volume: player.lavalinkVolume,
            paused: player.paused,
          }),
        },
      })
      .then(() => player.filterManager.applyPlayerFilters())
      .catch((err) => console.error(`resync ${player.guildId} failed`, err));
  }
}

export async function restorePlayers() {
  const saved = Object.values(await redis.hGetAll(PLAYERS_KEY)).map((raw) => JSON.parse(raw) as SavedPlayer);
  await redis.del(PLAYERS_KEY);
  for (const s of saved) await restoreOne(s).catch((err) => console.error(`restore ${s.guildId} failed`, err));

  const stayers = await db
    .select()
    .from(guildSettings)
    .where(and(eq(guildSettings.stay247, true), isNotNull(guildSettings.voiceChannelId)));
  for (const s of stayers) {
    if (lavalink.getPlayer(s.guildId) || !s.voiceChannelId) continue;
    await createPlayer({ guildId: s.guildId, voiceChannelId: s.voiceChannelId, textChannelId: s.textChannelId })
      .then((p) => p.connect())
      .catch((err) => console.error(`24/7 rejoin ${s.guildId} failed`, err));
  }
}
