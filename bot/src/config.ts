import { z } from "zod";

export const config = z
  .object({
    DISCORD_TOKEN: z.string().min(1),
    DISCORD_CLIENT_ID: z.string().min(1),
    DEV_GUILD_ID: z.string().optional().transform((v) => v || undefined),
    LAVALINK_HOST: z.string().default("localhost"),
    LAVALINK_PORT: z.coerce.number().int().default(2333),
    LAVALINK_PASSWORD: z.string().min(1),
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
  })
  .parse(process.env);
