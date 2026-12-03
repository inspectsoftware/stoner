import { ApplicationCommandOptionType as T } from "discord.js";

export type OptionValue = string | number | boolean;

export interface CommandShape {
  name: string;
  options?: OptionShape[];
}

export interface OptionShape {
  name: string;
  type: number;
  required?: boolean;
  choices?: { name: string; value: string | number }[];
  min_value?: number;
  max_value?: number;
  options?: OptionShape[];
}

export interface Bound {
  group: string | null;
  sub: string | null;
  values: Map<string, OptionValue>;
}

export class ArgError extends Error {}

const TRUE = new Set(["on", "true", "yes", "1", "enable", "enabled"]);
const FALSE = new Set(["off", "false", "no", "0", "disable", "disabled"]);
const squash = (s: string) => s.replace(/\s+/g, "").toLowerCase();
const isFreeText = (o: OptionShape) => o.type === T.String && !o.choices;
const isBranch = (o: OptionShape | undefined) => o?.type === T.Subcommand || o?.type === T.SubcommandGroup;

export function tokenize(text: string): string[] {
  return [...text.matchAll(/([\w-]+):"([^"]*)"|"([^"]*)"|(\S+)/g)].map((m) =>
    m[1] !== undefined ? `${m[1]}:${m[2]}` : (m[3] ?? m[4]!),
  );
}

export function usage(prefix: string, path: string[], options: OptionShape[]): string {
  if (isBranch(options[0])) return options.map((o) => `\`${prefix} ${[...path, o.name].join(" ")}\``).join(", ");
  const args = options.map((o) => {
    const label = o.choices ? o.choices.map((c) => c.value).join("|") : o.name;
    return o.required ? `<${label}>` : `[${label}]`;
  });
  return `\`${[prefix, ...path, ...args].join(" ")}\``;
}

function convert(option: OptionShape, raw: string): OptionValue | null {
  if (option.choices) {
    return option.choices.find((c) => squash(c.name) === squash(raw) || squash(String(c.value)) === squash(raw))?.value ?? null;
  }
  switch (option.type) {
    case T.Boolean:
      return TRUE.has(raw.toLowerCase()) ? true : FALSE.has(raw.toLowerCase()) ? false : null;
    case T.Integer:
    case T.Number: {
      const pattern = option.type === T.Integer ? /^-?\d+$/ : /^-?\d+(?:\.\d+)?$/;
      if (!pattern.test(raw)) return null;
      const value = Number(raw);
      if ((option.min_value !== undefined && value < option.min_value) || (option.max_value !== undefined && value > option.max_value)) {
        throw new ArgError(`\`${option.name}\` must be between ${option.min_value ?? "-∞"} and ${option.max_value ?? "∞"}.`);
      }
      return value;
    }
    default:
      return raw;
  }
}

function fits(option: OptionShape, raw: string) {
  try {
    return convert(option, raw) !== null;
  } catch {
    return true;
  }
}

function textEnd(later: OptionShape[], rest: string[], start: number) {
  let end = rest.length;
  for (const option of [...later].reverse()) {
    if (end - 1 <= start) break;
    if (option.required || fits(option, rest[end - 1]!)) end--;
  }
  return end;
}

export function bind(prefix: string, command: CommandShape, input: string[]): Bound {
  const path = [command.name];
  let options = command.options ?? [];
  let tokens = input;
  let group: string | null = null;
  let sub: string | null = null;

  while (isBranch(options[0])) {
    const pick = options.find((o) => o.name === tokens[0]?.toLowerCase());
    if (!pick) throw new ArgError(`Pick one: ${usage(prefix, path, options)}`);
    if (pick.type === T.SubcommandGroup) group = pick.name;
    else sub = pick.name;
    path.push(pick.name);
    options = pick.options ?? [];
    tokens = tokens.slice(1);
  }

  const values = new Map<string, OptionValue>();
  const rest: string[] = [];
  for (const token of tokens) {
    const named = /^([\w-]+):(.+)$/s.exec(token);
    const option = named && options.find((o) => o.name === named[1]!.toLowerCase());
    if (!option) {
      rest.push(token);
      continue;
    }
    const value = convert(option, named[2]!);
    if (value === null) throw new ArgError(`\`${named[2]}\` isn't a valid \`${option.name}\`. Usage: ${usage(prefix, path, options)}`);
    values.set(option.name, value);
  }

  const open = options.filter((o) => !values.has(o.name));
  let at = 0;
  open.forEach((option, index) => {
    if (at >= rest.length) return;
    const later = open.slice(index + 1);
    if (isFreeText(option)) {
      const end = later.some(isFreeText) ? at + 1 : textEnd(later, rest, at);
      values.set(option.name, rest.slice(at, end).join(" "));
      at = end;
      return;
    }
    const value = convert(option, rest[at]!);
    if (value === null) {
      if (option.required) throw new ArgError(`\`${rest[at]}\` isn't a valid \`${option.name}\`. Usage: ${usage(prefix, path, options)}`);
      return;
    }
    values.set(option.name, value);
    at++;
  });

  if (at < rest.length) throw new ArgError(`I didn't understand \`${rest.slice(at).join(" ")}\`. Usage: ${usage(prefix, path, options)}`);
  const missing = options.find((o) => o.required && !values.has(o.name));
  if (missing) throw new ArgError(`Missing \`${missing.name}\`. Usage: ${usage(prefix, path, options)}`);
  return { group, sub, values };
}
