import { Events, MessageFlags, REST, Routes, type Interaction } from "discord.js";
import { client, lavalink, readsMessages } from "./client.js";
import { commands, commandsByName } from "./commands/index.js";
import { config } from "./config.js";
import { connectStores } from "./db/index.js";
import { handleCardButton } from "./interactions/cardButtons.js";
import { showAnswerModal, submitGuess } from "./interactions/quiz.js";
import { registerLyrics } from "./lyrics/live.js";
import { UserError } from "./player/guard.js";
import { registerLifecycle } from "./player/lifecycle.js";
import { registerNickname } from "./player/nickname.js";
import { restorePlayers, resyncPlayers, savePlayers } from "./player/persist.js";
import { registerPresence } from "./player/presence.js";
import { registerSleep } from "./player/sleep.js";
import { handlePrefix, PREFIX } from "./prefix/message.js";
import { registerRadio } from "./radio/feedback.js";

async function route(i: Interaction) {
  if (!i.inCachedGuild()) return;
  if (i.isAutocomplete()) return commandsByName.get(i.commandName)?.autocomplete?.(i);
  if (i.isChatInputCommand()) return commandsByName.get(i.commandName)?.run(i);
  if (i.isButton() && i.customId.startsWith("np:")) return handleCardButton(i);
  if (i.isButton() && i.customId === "quiz:answer") return showAnswerModal(i);
  if (i.isModalSubmit() && i.customId === "quiz:guess") return submitGuess(i);
}

async function reportError(i: Interaction, err: unknown) {
  if (!(err instanceof UserError)) console.error(err);
  if (!i.isRepliable()) return;
  const content = err instanceof UserError ? err.message : "Something went wrong.";
  if (i.deferred) await i.editReply({ content });
  else if (i.replied) await i.followUp({ content, flags: MessageFlags.Ephemeral });
  else await i.reply({ content, flags: MessageFlags.Ephemeral });
}

await connectStores();
registerLifecycle();
registerRadio();
registerLyrics();
registerSleep();
registerPresence();
registerNickname();

client.on(Events.Raw, (d) => lavalink.sendRawData(d));
client.on(Events.InteractionCreate, (i) => route(i).catch((err) => reportError(i, err).catch(console.error)));
client.on(Events.MessageCreate, (m) => void handlePrefix(m));

let restored = false;
lavalink.nodeManager.on("connect", (node) => {
  console.log(`Lavalink node ${node.id} connected`);
  const sync = restored ? resyncPlayers(node) : restorePlayers();
  restored = true;
  void sync.catch(console.error);
});
lavalink.nodeManager.on("error", (node, err) => console.error(`Lavalink node ${node.id} error`, err));

client.once(Events.ClientReady, async (ready) => {
  await lavalink.init({ id: ready.user.id, username: ready.user.username });
  const target = config.DEV_GUILD_ID
    ? Routes.applicationGuildCommands(ready.user.id, config.DEV_GUILD_ID)
    : Routes.applicationCommands(ready.user.id);
  await new REST().setToken(config.DISCORD_TOKEN).put(target, { body: commands.map((c) => c.data.toJSON()) });
  console.log(`Logged in as ${ready.user.tag}, ${commands.length} commands registered`);
  if (!readsMessages) console.warn(`"${PREFIX}" commands are off: turn on Message Content Intent (Developer Portal → Bot) and restart.`);
});

async function shutdown() {
  await savePlayers().catch(console.error);
  await client.destroy();
  process.exit(0);
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

await client.login(config.DISCORD_TOKEN);
