import { controls } from "./controls.js";
import { effects } from "./effects.js";
import { history } from "./history.js";
import { join, leave } from "./join.js";
import { lyrics } from "./lyrics.js";
import { play } from "./play.js";
import { playlist } from "./playlist.js";
import { quiz } from "./quiz.js";
import { radio } from "./radio.js";
import { settings, stay247 } from "./settings.js";
import { sleep } from "./sleep.js";
import type { Command } from "./types.js";

export const commands: Command[] = [play, join, leave, ...controls, ...effects, radio, lyrics, playlist, quiz, sleep, history, stay247, settings];

export const commandsByName = new Map(commands.map((c) => [c.data.name, c]));
