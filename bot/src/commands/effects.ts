import type { Player } from "lavalink-client";
import {
  activeEffects,
  BASS_LEVELS,
  EFFECTS,
  EQ_PRESETS,
  eqLabelOf,
  resetEffects,
  setEq,
  toggleEffect,
  type BassLevel,
  type Effect,
  type EqPreset,
} from "../player/filters.js";
import { controlFor } from "../player/guard.js";
import { refreshCard } from "../player/nowPlaying.js";
import { slash, type Command } from "./types.js";

const choices = (names: readonly string[]) => names.map((name) => ({ name, value: name }));

async function report(player: Player) {
  await refreshCard(player);
  const active = activeEffects(player.filterManager, eqLabelOf(player));
  return `Effects: **${active.join(", ") || "none"}**`;
}

export const effect: Command = {
  data: slash("effect", "Toggle an audio effect")
    .addStringOption((o) =>
      o.setName("name").setDescription("Effect to toggle").setRequired(true).addChoices(...choices([...EFFECTS, "reset"])),
    )
    .addStringOption((o) =>
      o.setName("level").setDescription("Bassboost strength").addChoices(...choices(Object.keys(BASS_LEVELS))),
    ),
  async run(i) {
    const player = await controlFor(i);
    const name = i.options.getString("name", true) as Effect | "reset";
    if (name === "reset") await resetEffects(player);
    else await toggleEffect(player, name, (i.options.getString("level") ?? undefined) as BassLevel | undefined);
    return i.reply(await report(player));
  },
};

export const speed: Command = {
  data: slash("speed", "Change playback speed without changing pitch").addNumberOption((o) =>
    o.setName("value").setDescription("0.5 to 2, 1 is normal").setMinValue(0.5).setMaxValue(2).setRequired(true),
  ),
  async run(i) {
    const player = await controlFor(i);
    await player.filterManager.setSpeed(i.options.getNumber("value", true));
    return i.reply(await report(player));
  },
};

export const pitch: Command = {
  data: slash("pitch", "Change pitch without changing speed").addNumberOption((o) =>
    o.setName("value").setDescription("0.5 to 2, 1 is normal").setMinValue(0.5).setMaxValue(2).setRequired(true),
  ),
  async run(i) {
    const player = await controlFor(i);
    await player.filterManager.setPitch(i.options.getNumber("value", true));
    return i.reply(await report(player));
  },
};

export const eq: Command = {
  data: slash("eq", "Equalizer")
    .addSubcommand((s) =>
      s
        .setName("preset")
        .setDescription("Apply an equalizer preset")
        .addStringOption((o) =>
          o.setName("name").setDescription("Preset").setRequired(true).addChoices(...choices(["flat", ...Object.keys(EQ_PRESETS)])),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName("band")
        .setDescription("Set one of the 15 bands (0 = lowest)")
        .addIntegerOption((o) => o.setName("band").setDescription("0 to 14").setMinValue(0).setMaxValue(14).setRequired(true))
        .addNumberOption((o) =>
          o.setName("gain").setDescription("-0.25 to 1, 0 is neutral").setMinValue(-0.25).setMaxValue(1).setRequired(true),
        ),
    ),
  async run(i) {
    const player = await controlFor(i);
    if (i.options.getSubcommand() === "preset") {
      const name = i.options.getString("name", true) as EqPreset | "flat";
      await setEq(player, name === "flat" ? null : EQ_PRESETS[name], `eq ${name}`);
    } else {
      await player.filterManager.setEQ({ band: i.options.getInteger("band", true), gain: i.options.getNumber("gain", true) });
      player.setData("eq", "eq custom");
    }
    return i.reply(await report(player));
  },
};

export const reset: Command = {
  data: slash("reset", "Turn off every effect, EQ, speed and pitch change"),
  async run(i) {
    const player = await controlFor(i);
    await resetEffects(player);
    await refreshCard(player);
    return i.reply("🎚️ All effects off. Back to the normal sound.");
  },
};

export const effects = [effect, speed, pitch, eq, reset];
