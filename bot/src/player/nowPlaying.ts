import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, type Message } from "discord.js";
import type { Player, RepeatMode } from "lavalink-client";
import { client, type Requester } from "../client.js";
import type { RadioState } from "../radio/radio.js";
import { sourceLabel } from "../util/sources.js";
import { formatMs, progressBar } from "../util/time.js";
import { activeEffects, eqLabelOf } from "./filters.js";

export const NEXT_LOOP: Record<RepeatMode, RepeatMode> = { off: "track", track: "queue", queue: "off" };
export const MAX_VOLUME = 150;
export const VOLUME_STEP = 10;

const button = (id: string, emoji: string, style = ButtonStyle.Secondary) =>
  new ButtonBuilder().setCustomId(id).setEmoji(emoji).setStyle(style);

export function card(player: Player) {
  const track = player.queue.current;
  if (!track) {
    return {
      embeds: [new EmbedBuilder().setColor(0x5865f2).setDescription("Queue finished. Use `/play` to add more.")],
      components: [],
    };
  }
  const { title, author, uri, artworkUrl, duration, isStream, sourceName } = track.info;
  const requester = track.requester as Requester | undefined;
  const effects = activeEffects(player.filterManager, eqLabelOf(player));
  const upcoming = player.queue.tracks.length;
  const autoplayNext = !upcoming && player.repeatMode === "off" && !player.getData("autoplayOff");
  const timeline = isStream
    ? "🔴 LIVE"
    : `${progressBar(player.position, duration)} \`${formatMs(player.position)} / ${formatMs(duration)}\``;

  const embed = new EmbedBuilder()
    .setColor(player.paused ? 0x99aab5 : 0x1db954)
    .setAuthor({ name: player.paused ? "Paused" : "Now playing" })
    .setTitle(title.slice(0, 256))
    .setURL(uri || null)
    .setThumbnail(artworkUrl)
    .setDescription(`${author}\n\n${timeline}`)
    .addFields(
      { name: "Requested by", value: requester ? `<@${requester.id}>` : "—", inline: true },
      { name: "Source", value: sourceLabel(sourceName), inline: true },
      { name: "Loop", value: player.repeatMode, inline: true },
      { name: "Volume", value: `${player.volume}%`, inline: true },
      { name: "Up next", value: autoplayNext ? "Similar songs" : `${upcoming} track(s)`, inline: true },
    );
  if (effects.length) embed.addFields({ name: "Effects", value: effects.join(", "), inline: true });
  const radio = player.getData<RadioState | undefined>("radio");
  if (radio) embed.addFields({ name: "Radio", value: `📻 ${radio.kind}: ${radio.label}`.slice(0, 1024), inline: true });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    button("np:toggle", player.paused ? "▶️" : "⏸️"),
    button("np:skip", "⏭️"),
    button("np:loop", "🔁", player.repeatMode === "off" ? ButtonStyle.Secondary : ButtonStyle.Success),
    button("np:shuffle", "🔀"),
    button("np:stop", "⏹️", ButtonStyle.Danger),
  );
  const feedback = new ActionRowBuilder<ButtonBuilder>().addComponents(
    button("np:like", "👍"),
    button("np:dislike", "👎"),
    button("np:voldown", "🔉").setDisabled(player.volume <= 0),
    button("np:volup", "🔊").setDisabled(player.volume >= MAX_VOLUME),
  );
  return { embeds: [embed], components: [row, feedback] };
}

const messageOf = (player: Player) => player.getData<Message | undefined>("npMessage");

export async function deleteCard(player: Player) {
  const message = messageOf(player);
  player.deleteData("npMessage");
  await message?.delete().catch(() => {});
}

export async function postCard(player: Player) {
  await deleteCard(player);
  const channel = player.textChannelId ? client.channels.cache.get(player.textChannelId) : undefined;
  if (!channel?.isSendable()) return;
  const message = await channel.send(card(player)).catch(() => null);
  if (message) player.setData("npMessage", message);
}

export async function refreshCard(player: Player) {
  await messageOf(player)?.edit(card(player)).catch(() => player.deleteData("npMessage"));
}
