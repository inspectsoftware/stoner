import { EmbedBuilder, MessageFlags, type ButtonInteraction } from "discord.js";
import type { Player } from "lavalink-client";
import { requestSkip } from "../player/actions.js";
import { controlFor, currentTrackOf, playerFor } from "../player/guard.js";
import { card, MAX_VOLUME, NEXT_LOOP, VOLUME_STEP } from "../player/nowPlaying.js";
import { radioOf } from "../radio/radio.js";
import { firstVote, recordSignal } from "../radio/store.js";

async function vote(i: ButtonInteraction<"cached">, player: Player, signal: "like" | "dislike") {
  const track = currentTrackOf(player);
  const first = await firstVote(i.guildId, i.user.id, track);
  if (first) await recordSignal(i.guildId, track, signal);
  const effect = radioOf(player) ? (signal === "like" ? " Radio will play more like this." : " Radio will play less like this.") : "";
  const content = first ? `${signal === "like" ? "👍 Liked" : "👎 Disliked"} **${track.info.title}**.${effect}` : "You already rated this track.";
  return i.reply({ content, flags: MessageFlags.Ephemeral });
}

async function skipButton(i: ButtonInteraction<"cached">, player: Player) {
  const outcome = await requestSkip(i.member, player);
  if (outcome.skipped) return i.deferUpdate();
  return i.reply({ content: `Vote to skip counted: ${outcome.votes}/${outcome.needed}.`, flags: MessageFlags.Ephemeral });
}

export async function handleCardButton(i: ButtonInteraction<"cached">) {
  const listenerOnly: Record<string, (player: Player) => Promise<unknown>> = {
    "np:like": (player) => vote(i, player, "like"),
    "np:dislike": (player) => vote(i, player, "dislike"),
    "np:skip": (player) => skipButton(i, player),
  };
  const action = listenerOnly[i.customId];
  if (action) return action(playerFor(i));

  const player = await controlFor(i);
  switch (i.customId) {
    case "np:toggle":
      await (player.paused ? player.resume() : player.pause());
      break;
    case "np:loop":
      await player.setRepeatMode(NEXT_LOOP[player.repeatMode]);
      break;
    case "np:shuffle":
      await player.queue.shuffle();
      break;
    case "np:voldown":
    case "np:volup": {
      const step = i.customId === "np:volup" ? VOLUME_STEP : -VOLUME_STEP;
      await player.setVolume(Math.min(MAX_VOLUME, Math.max(0, player.volume + step)));
      break;
    }
    case "np:stop":
      player.deleteData("npMessage");
      await i.update({ embeds: [new EmbedBuilder().setDescription(`Stopped by ${i.user}.`)], components: [] });
      return player.destroy("Stopped");
  }
  return i.update(card(player));
}
