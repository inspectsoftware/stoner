import { queuedPlaylistCard, queuedTrackCard } from "../player/queuedCard.js";
import { joinVoice, search, voiceChannelFor } from "../player/session.js";
import { SEARCH_SOURCES, searchPlatformOf } from "../util/sources.js";
import { slash, type Command } from "./types.js";

const isUrl = (s: string) => /^https?:\/\//i.test(s);

export const play: Command = {
  data: slash("play", "Play a song or playlist from a link or search")
    .addStringOption((o) =>
      o.setName("query").setDescription("Link or search terms").setRequired(true).setAutocomplete(true),
    )
    .addStringOption((o) =>
      o
        .setName("source")
        .setDescription("Where to search (links pick their own source)")
        .addChoices(...Object.keys(SEARCH_SOURCES).map((name) => ({ name, value: name }))),
    ),

  async autocomplete(i) {
    const query = i.options.getFocused().trim();
    if (query.length < 2 || isUrl(query)) return i.respond([]);
    const result = await search(query, searchPlatformOf(i.options.getString("source")), i.user).catch(() => null);
    const choices = (result?.tracks ?? [])
      .filter((t) => t.info.uri && t.info.uri.length <= 100)
      .slice(0, 10)
      .map((t) => ({ name: `${t.info.title} — ${t.info.author}`.slice(0, 100), value: t.info.uri }));
    return i.respond(choices).catch(() => {});
  },

  async run(i) {
    const voice = voiceChannelFor(i);
    await i.deferReply();
    const result = await search(i.options.getString("query", true), searchPlatformOf(i.options.getString("source")), i.user);
    const [first] = result.tracks;
    if (!first) return i.editReply(result.exception?.message ? `Couldn't load that: ${result.exception.message}` : "No results found.");

    const player = await joinVoice(i, voice.id);
    const startsNow = !player.playing && !player.paused;
    if (result.loadType === "playlist") {
      await player.queue.add(result.tracks);
      await i.editReply({ embeds: [queuedPlaylistCard(result.playlist, result.tracks, i.user.id)] });
    } else {
      await player.queue.add(first);
      await i.editReply({ embeds: [queuedTrackCard(first, startsNow ? 0 : player.queue.tracks.length, i.user.id)] });
    }

    if (!player.playing && !player.paused) await player.play();
  },
};
