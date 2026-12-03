import {
  ActionRowBuilder,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ModalSubmitInteraction,
} from "discord.js";
import { guess } from "../quiz/game.js";

export function showAnswerModal(i: ButtonInteraction<"cached">) {
  return i.showModal(
    new ModalBuilder()
      .setCustomId("quiz:guess")
      .setTitle("Guess the song")
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("guess")
            .setLabel("Song title or artist")
            .setStyle(TextInputStyle.Short)
            .setMaxLength(100)
            .setRequired(true),
        ),
      ),
  );
}

export function submitGuess(i: ModalSubmitInteraction<"cached">) {
  const content = guess(i.guildId, i.user.id, i.fields.getTextInputValue("guess"));
  return i.reply({ content, flags: MessageFlags.Ephemeral });
}
