import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq } from "drizzle-orm";
import { createClient } from "redis";
import { config } from "../config.js";
import { guildSettings } from "./schema.js";

export const db = drizzle(config.DATABASE_URL);
export const redis = createClient({ url: config.REDIS_URL });

export async function connectStores() {
  await migrate(db, { migrationsFolder: "drizzle" });
  await redis.connect();
}

export type GuildSettings = typeof guildSettings.$inferSelect;

const settingsCache = new Map<string, GuildSettings>();

const defaults = (guildId: string): GuildSettings => ({
  guildId,
  stay247: false,
  voiceChannelId: null,
  textChannelId: null,
  djRoleId: null,
  voteSkip: false,
  votePercent: 50,
});

export async function getGuildSettings(guildId: string): Promise<GuildSettings> {
  const cached = settingsCache.get(guildId);
  if (cached) return cached;
  const [row] = await db.select().from(guildSettings).where(eq(guildSettings.guildId, guildId));
  const settings = row ?? defaults(guildId);
  settingsCache.set(guildId, settings);
  return settings;
}

export async function saveGuildSettings(guildId: string, patch: Partial<Omit<GuildSettings, "guildId">>) {
  const [row] = await db
    .insert(guildSettings)
    .values({ guildId, ...patch })
    .onConflictDoUpdate({ target: guildSettings.guildId, set: patch })
    .returning();
  if (row) settingsCache.set(guildId, row);
  return row ?? defaults(guildId);
}
