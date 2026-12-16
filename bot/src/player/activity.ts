import { ActivityType, type ActivitiesOptions } from "discord.js";

const MAX_LENGTH = 128;

interface Song {
  title: string;
  author: string;
}

export function activityFor(songs: Song[]): ActivitiesOptions | null {
  const [song] = songs;
  if (!song) return null;
  if (songs.length > 1) return { type: ActivityType.Listening, name: `music in ${songs.length} servers` };
  return {
    type: ActivityType.Listening,
    name: song.title.slice(0, MAX_LENGTH),
    state: song.author ? `by ${song.author}`.slice(0, MAX_LENGTH) : undefined,
  };
}
