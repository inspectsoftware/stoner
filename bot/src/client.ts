import { ApplicationFlags, Client, GatewayIntentBits, REST, Routes, type User } from "discord.js";
import { LavalinkManager, type QueueStoreManager, type StoredQueue } from "lavalink-client";
import { config } from "./config.js";
import { redis } from "./db/index.js";

export interface Requester {
  id: string;
  username: string;
}

const app = (await new REST()
  .setToken(config.DISCORD_TOKEN)
  .get(Routes.currentApplication())
  .catch(() => null)) as { flags?: number } | null;

export const readsMessages =
  ((app?.flags ?? 0) & (ApplicationFlags.GatewayMessageContent | ApplicationFlags.GatewayMessageContentLimited)) !== 0;

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    ...(readsMessages ? [GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] : []),
  ],
});

const queueKey = (guildId: string) => `queue:${guildId}`;

class RedisQueueStore implements QueueStoreManager {
  async get(guildId: string) {
    return (await redis.get(queueKey(guildId))) ?? undefined;
  }
  async set(guildId: string, value: StoredQueue | string) {
    await redis.set(queueKey(guildId), this.stringify(value));
  }
  async delete(guildId: string) {
    await redis.del(queueKey(guildId));
  }
  stringify(value: StoredQueue | string) {
    return typeof value === "string" ? value : JSON.stringify(value);
  }
  parse(value: StoredQueue | string): Partial<StoredQueue> {
    return typeof value === "string" ? JSON.parse(value) : value;
  }
}

export const lavalink = new LavalinkManager({
  nodes: [
    {
      id: "main",
      host: config.LAVALINK_HOST,
      port: config.LAVALINK_PORT,
      authorization: config.LAVALINK_PASSWORD,
      retryAmount: 1000,
      retryDelay: 5_000,
    },
  ],
  sendToShard: (guildId, payload) => client.guilds.cache.get(guildId)?.shard.send(payload),
  client: { id: config.DISCORD_CLIENT_ID, username: "Stoner" },
  autoSkip: true,
  playerOptions: {
    defaultSearchPlatform: "ytmsearch",
    minAutoPlayMs: 0,
    onDisconnect: { autoReconnect: true, destroyPlayer: false },
    requesterTransformer: (user): Requester => ({ id: (user as User).id, username: (user as User).username }),
  },
  queueOptions: { maxPreviousTracks: 50, queueStore: new RedisQueueStore() },
});
