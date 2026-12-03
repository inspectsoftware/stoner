CREATE TYPE "public"."fav_kind" AS ENUM('artist', 'genre');--> statement-breakpoint
CREATE TABLE "radio_feedback" (
	"guild_id" text NOT NULL,
	"key" text NOT NULL,
	"score" real DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "radio_feedback_guild_id_key_pk" PRIMARY KEY("guild_id","key")
);
--> statement-breakpoint
CREATE TABLE "user_favs" (
	"user_id" text NOT NULL,
	"kind" "fav_kind" NOT NULL,
	"value" text NOT NULL,
	CONSTRAINT "user_favs_user_id_kind_value_pk" PRIMARY KEY("user_id","kind","value")
);
