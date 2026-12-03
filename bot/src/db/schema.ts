import { boolean, index, integer, pgEnum, pgTable, primaryKey, real, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const guildSettings = pgTable("guild_settings", {
  guildId: text("guild_id").primaryKey(),
  stay247: boolean("stay_247").notNull().default(false),
  voiceChannelId: text("voice_channel_id"),
  textChannelId: text("text_channel_id"),
  djRoleId: text("dj_role_id"),
  voteSkip: boolean("vote_skip").notNull().default(false),
  votePercent: integer("vote_percent").notNull().default(50),
});

export const playHistory = pgTable(
  "play_history",
  {
    id: serial("id").primaryKey(),
    guildId: text("guild_id").notNull(),
    userId: text("user_id"),
    title: text("title").notNull(),
    author: text("author").notNull(),
    uri: text("uri"),
    source: text("source").notNull(),
    durationMs: integer("duration_ms").notNull(),
    playedAt: timestamp("played_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("play_history_guild_played_idx").on(t.guildId, t.playedAt)],
);

export const radioFeedback = pgTable(
  "radio_feedback",
  {
    guildId: text("guild_id").notNull(),
    key: text("key").notNull(),
    score: real("score").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.key] })],
);

export const favKind = pgEnum("fav_kind", ["artist", "genre"]);

export const userFavs = pgTable(
  "user_favs",
  {
    userId: text("user_id").notNull(),
    kind: favKind("kind").notNull(),
    value: text("value").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind, t.value] })],
);

export const ownerType = pgEnum("owner_type", ["user", "guild"]);

export const playlists = pgTable(
  "playlists",
  {
    id: serial("id").primaryKey(),
    ownerType: ownerType("owner_type").notNull(),
    ownerId: text("owner_id").notNull(),
    name: text("name").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("playlists_owner_name_idx").on(t.ownerType, t.ownerId, sql`lower(${t.name})`)],
);

export const playlistTracks = pgTable(
  "playlist_tracks",
  {
    id: serial("id").primaryKey(),
    playlistId: integer("playlist_id")
      .notNull()
      .references(() => playlists.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    encoded: text("encoded"),
    title: text("title").notNull(),
    author: text("author").notNull(),
    uri: text("uri"),
    durationMs: integer("duration_ms").notNull(),
  },
  (t) => [index("playlist_tracks_playlist_idx").on(t.playlistId, t.position)],
);

export const quizScores = pgTable(
  "quiz_scores",
  {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    points: integer("points").notNull().default(0),
    games: integer("games").notNull().default(0),
    wins: integer("wins").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.userId] })],
);
