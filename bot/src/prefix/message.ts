import {
  PermissionsBitField,
  type ChatInputCommandInteraction,
  type Message,
  type MessageCreateOptions,
  type MessageEditOptions,
} from "discord.js";
import { commandsByName } from "../commands/index.js";
import { UserError } from "../player/guard.js";
import { ArgError, bind, tokenize, type Bound, type CommandShape, type OptionValue } from "./args.js";

export const PREFIX = ".s";

type ReplyInput = string | ({ flags?: unknown; withResponse?: unknown; fetchReply?: unknown } & Record<string, unknown>);

function toBody(input: ReplyInput) {
  if (typeof input === "string") return { content: input, allowedMentions: { repliedUser: false } };
  const { flags, withResponse, fetchReply, ...rest } = input;
  return { ...rest, allowedMentions: { repliedUser: false } } as MessageCreateOptions & MessageEditOptions;
}

function asInteraction(message: Message<true>, bound: Bound) {
  let sent: Message | undefined;
  let deferred = false;
  let replied = false;
  const channel = message.channel;
  const send = async (input: ReplyInput) => {
    sent = sent ? await sent.edit(toBody(input)) : await message.reply(toBody(input));
    return sent;
  };
  const get = (name: string, required?: boolean): OptionValue | null => {
    const value = bound.values.get(name);
    if (value === undefined && required) throw new UserError(`Missing \`${name}\`.`);
    return value ?? null;
  };
  const getRole = (name: string, required?: boolean) => {
    const raw = get(name, required);
    if (raw === null) return null;
    const text = String(raw).replace(/^@(?!&)/, "");
    const id = /^<@&(\d+)>$/.exec(text)?.[1] ?? text;
    const roles = message.guild.roles.cache;
    const role = roles.get(id) ?? roles.find((r) => r.name.toLowerCase() === text.toLowerCase());
    if (!role) throw new UserError(`No role called \`${text}\`.`);
    return role;
  };

  return {
    guildId: message.guildId,
    guild: message.guild,
    channel,
    channelId: message.channelId,
    user: message.author,
    member: message.member,
    get deferred() {
      return deferred;
    },
    get replied() {
      return replied;
    },
    options: {
      getString: get,
      getInteger: get,
      getNumber: get,
      getBoolean: get,
      getRole,
      getSubcommand: () => bound.sub,
      getSubcommandGroup: () => bound.group,
    },
    reply: (input: ReplyInput) => {
      replied = true;
      return send(input);
    },
    deferReply: async () => {
      deferred = true;
      if (channel.isSendable()) await channel.sendTyping().catch(() => {});
    },
    editReply: send,
    followUp: (input: ReplyInput) => (channel.isSendable() ? channel.send(toBody(input)) : send(input)),
  } as unknown as ChatInputCommandInteraction<"cached">;
}

export function prefixArgs(content: string): string[] | null {
  const head = content.slice(0, PREFIX.length).toLowerCase();
  const next = content[PREFIX.length];
  if (head !== PREFIX || (next !== undefined && !/\s/.test(next))) return null;
  return tokenize(content.slice(PREFIX.length));
}

export async function handlePrefix(message: Message) {
  if (message.author.bot || !message.inGuild() || !message.member) return;
  const args = prefixArgs(message.content);
  if (!args) return;
  try {
    const [name, ...rest] = args;
    const command = name ? commandsByName.get(name.toLowerCase()) : undefined;
    if (!command) {
      const names = [...commandsByName.keys()].map((n) => `\`${n}\``).join(", ");
      await message.reply({ content: `Commands: ${names}\nExample: \`${PREFIX} play <song or link>\``, allowedMentions: { repliedUser: false } });
      return;
    }
    const data = command.data.toJSON();
    const required = new PermissionsBitField(BigInt(data.default_member_permissions ?? 0));
    if (!message.member.permissions.has(required)) {
      throw new UserError(`You don't have permission to use \`${PREFIX} ${data.name}\`.`);
    }
    const bound = bind(PREFIX, data as unknown as CommandShape, rest);
    await command.run(asInteraction(message, bound));
  } catch (err) {
    if (!(err instanceof UserError || err instanceof ArgError)) console.error(err);
    const content = err instanceof UserError || err instanceof ArgError ? err.message : "Something went wrong.";
    await message.reply({ content, allowedMentions: { repliedUser: false } }).catch(console.error);
  }
}
