CREATE TABLE "guild_settings" (
	"guild_id" text PRIMARY KEY NOT NULL,
	"stay_247" boolean DEFAULT false NOT NULL,
	"voice_channel_id" text,
	"text_channel_id" text
);
--> statement-breakpoint
CREATE TABLE "play_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"guild_id" text NOT NULL,
	"user_id" text,
	"title" text NOT NULL,
	"author" text NOT NULL,
	"uri" text,
	"source" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"played_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "play_history_guild_played_idx" ON "play_history" USING btree ("guild_id","played_at");