import type { EQList, Player } from "lavalink-client";

export const SLOWED_RATE = 0.8;

export const BASS_LEVELS = {
  low: "BassboostLow",
  medium: "BassboostMedium",
  high: "BassboostHigh",
  extreme: "BassboostEarrape",
} as const satisfies Record<string, keyof typeof EQList>;

export type BassLevel = keyof typeof BASS_LEVELS;

export const EQ_PRESETS = {
  music: "BetterMusic",
  rock: "Rock",
  classic: "Classic",
  pop: "Pop",
  electronic: "Electronic",
  full: "FullSound",
  gaming: "Gaming",
} as const satisfies Record<string, keyof typeof EQList>;

export type EqPreset = keyof typeof EQ_PRESETS;

export const EFFECTS = ["bassboost", "nightcore", "vaporwave", "slowed", "8d", "karaoke", "tremolo", "vibrato", "lowpass"] as const;

export type Effect = (typeof EFFECTS)[number];

interface FilterState {
  filters: { nightcore: boolean; vaporwave: boolean; rotation: boolean; karaoke: boolean; tremolo: boolean; vibrato: boolean; lowPass: boolean };
  data: { timescale?: { speed?: number; pitch?: number; rate?: number } };
}

export function activeEffects(state: FilterState, eqLabel?: string): string[] {
  const { filters, data } = state;
  const out: string[] = eqLabel ? [eqLabel] : [];
  if (filters.nightcore) out.push("nightcore");
  else if (filters.vaporwave) out.push("vaporwave");
  else {
    const { speed = 1, pitch = 1, rate = 1 } = data.timescale ?? {};
    if (rate === SLOWED_RATE) out.push("slowed");
    else if (rate !== 1) out.push(`rate ${rate}x`);
    if (speed !== 1) out.push(`speed ${speed}x`);
    if (pitch !== 1) out.push(`pitch ${pitch}x`);
  }
  if (filters.rotation) out.push("8D");
  if (filters.karaoke) out.push("karaoke");
  if (filters.tremolo) out.push("tremolo");
  if (filters.vibrato) out.push("vibrato");
  if (filters.lowPass) out.push("low pass");
  return out;
}

export function eqLabelOf(player: Player): string | undefined {
  return player.getData<string | undefined>("eq");
}

export async function setEq(player: Player, preset: keyof typeof EQList | null, label?: string) {
  if (!preset) {
    await player.filterManager.clearEQ();
    player.deleteData("eq");
    return;
  }
  await player.filterManager.setEQPreset(preset);
  player.setData("eq", label ?? preset);
}

export async function toggleEffect(player: Player, effect: Effect, bass: BassLevel = "medium") {
  const fm = player.filterManager;
  switch (effect) {
    case "bassboost": {
      const label = `bassboost ${bass}`;
      return setEq(player, eqLabelOf(player) === label ? null : BASS_LEVELS[bass], label);
    }
    case "nightcore":
      return fm.toggleNightcore();
    case "vaporwave":
      return fm.toggleVaporwave();
    case "slowed":
      return fm.setRate(fm.data.timescale?.rate === SLOWED_RATE ? 1 : SLOWED_RATE);
    case "8d":
      return fm.toggleRotation(0.2);
    case "karaoke":
      return fm.toggleKaraoke();
    case "tremolo":
      return fm.toggleTremolo();
    case "vibrato":
      return fm.toggleVibrato();
    case "lowpass":
      return fm.toggleLowPass(20);
  }
}

export async function resetEffects(player: Player) {
  await player.filterManager.resetFilters();
  player.deleteData("eq");
}
