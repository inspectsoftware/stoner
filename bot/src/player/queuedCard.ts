import { EmbedBuilder } from "discord.js";
import type { PlaylistInfo, Track } from "lavalink-client";
import { sourceLabel } from "../util/sources.js";
import { formatMs } from "../util/time.js";

export function queuedTrackCard(track: Track, position: number, requesterId: string) {
  const { title, author, uri, artworkUrl, duration, isStream, sourceName } = track.info;
  const embed = new EmbedBuilder()
    .setColor(0x1db954)
    .setAuthor({ name: position ? "Added to the queue" : "Playing now" })
    .setTitle(title.slice(0, 256))
    .setURL(uri || null)
    .setThumbnail(artworkUrl || null)
    .setDescription(author || null)
    .addFields(
      { name: "Length", value: isStream ? "🔴 Live" : formatMs(duration), inline: true },
      { name: "Source", value: sourceLabel(sourceName), inline: true },
      { name: "Requested by", value: `<@${requesterId}>`, inline: true },
    );
  if (position) embed.addFields({ name: "Position", value: `#${position}`, inline: true });
  if (track.pluginInfo?.albumName) embed.addFields({ name: "Album", value: track.pluginInfo.albumName.slice(0, 1024), inline: true });
  return embed;
}

export function queuedPlaylistCard(playlist: PlaylistInfo | null, tracks: Track[], requesterId: string) {
  const total = tracks.reduce((ms, t) => ms + (t.info.isStream ? 0 : t.info.duration), 0);
  return new EmbedBuilder()
    .setColor(0x1db954)
    .setAuthor({ name: "Added to the queue" })
    .setTitle((playlist?.name || "Playlist").slice(0, 256))
    .setURL(playlist?.uri || null)
    .setThumbnail(playlist?.thumbnail || tracks[0]?.info.artworkUrl || null)
    .setDescription(playlist?.author || null)
    .addFields(
      { name: "Tracks", value: `${tracks.length}`, inline: true },
      { name: "Length", value: formatMs(total), inline: true },
      { name: "Source", value: sourceLabel(tracks[0]?.info.sourceName), inline: true },
      { name: "Requested by", value: `<@${requesterId}>`, inline: true },
    );
}
