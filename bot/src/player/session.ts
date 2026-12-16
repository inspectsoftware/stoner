import type { ChatInputCommandInteraction } from "discord.js";
import type { LavalinkNode, SearchPlatform, SearchResult, Track } from "lavalink-client";
import { lavalink } from "../client.js";
import { youtubeMix } from "../radio/queries.js";
import { disabledSourceOf, youtubeVideoId } from "../util/sources.js";
import { fetchSpotify, spotifyLink, type SpotifyLink } from "../util/spotify.js";
import { UserError } from "./guard.js";
import { createPlayer } from "./persist.js";

const SPOTIFY_MAX_SONGS = 100;
const SPOTIFY_BATCH = 10;

const isUrl = (s: string) => /^https?:\/\//i.test(s.trim());

export async function search(query: string, source: SearchPlatform | undefined, requester: unknown): Promise<SearchResult> {
  const node = lavalink.nodeManager.leastUsedNodes()[0];
  if (!node) throw new UserError("The music server is offline. Try again in a minute.");
  const spotify = spotifyLink(query);
  if (spotify && !node.info?.sourceManagers?.includes("spotify")) return spotifyViaYoutube(node, spotify, requester);
  try {
    const result = await node.search(source ? { query, source } : { query }, requester);
    const videoId = result.loadType === "error" ? youtubeVideoId(query) : null;
    return (videoId && (await videoViaMix(node, videoId, requester))) || result;
  } catch (err) {
    const disabled = disabledSourceOf(err);
    if (disabled && !isUrl(query)) return node.search({ query, source: "ytmsearch" }, requester);
    if (disabled) throw new UserError(`${disabled} links aren't supported on this bot.`);
    throw err;
  }
}

async function videoViaMix(node: LavalinkNode, videoId: string, requester: unknown): Promise<SearchResult | null> {
  const mix = await node.search(youtubeMix(videoId), requester).catch(() => null);
  const track = mix?.tracks.find((t) => t.info.identifier === videoId);
  return track ? { loadType: "track", exception: null, pluginInfo: {}, playlist: null, tracks: [track as Track] } : null;
}

async function spotifyViaYoutube(node: LavalinkNode, link: SpotifyLink, requester: unknown): Promise<SearchResult> {
  const list = await fetchSpotify(link).catch(() => null);
  if (!list?.songs.length) throw new UserError("Couldn't read that Spotify link.");
  const songs = list.songs.slice(0, SPOTIFY_MAX_SONGS);
  const tracks: Track[] = [];
  for (let n = 0; n < songs.length; n += SPOTIFY_BATCH) {
    const found = await Promise.all(
      songs.slice(n, n + SPOTIFY_BATCH).map((s) =>
        node
          .search({ query: `${s.artist} ${s.title}`.trim(), source: "ytmsearch" }, requester)
          .then((r) => r.tracks[0])
          .catch(() => undefined),
      ),
    );
    tracks.push(...found.filter((t): t is Track => !!t));
  }
  const isList = link.kind !== "track";
  return {
    loadType: isList ? "playlist" : "track",
    exception: null,
    pluginInfo: {},
    playlist: isList
      ? { name: list.name, title: list.name, selectedTrack: null, duration: tracks.reduce((ms, t) => ms + (t.info.duration ?? 0), 0) }
      : null,
    tracks,
  };
}

export function voiceChannelFor(i: ChatInputCommandInteraction<"cached">) {
  const voice = i.member.voice.channel;
  if (!voice) throw new UserError("Join a voice channel first.");
  if (!voice.joinable) throw new UserError("I can't join your voice channel.");
  const existing = lavalink.getPlayer(i.guildId);
  if (existing?.getData("quiz")) throw new UserError("A music quiz is running. Wait for it to finish or `/quiz stop`.");
  if (existing?.voiceChannelId && existing.voiceChannelId !== voice.id) {
    throw new UserError(`I'm already playing in <#${existing.voiceChannelId}>.`);
  }
  return voice;
}

export async function joinVoice(i: ChatInputCommandInteraction<"cached">, voiceChannelId: string) {
  const player =
    lavalink.getPlayer(i.guildId) ?? (await createPlayer({ guildId: i.guildId, voiceChannelId, textChannelId: i.channelId }));
  if (!player.connected) await player.connect();
  return player;
}
