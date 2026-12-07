import { Interaction } from 'discord.js';
import { SyncinkBot } from '../bot';
import { handleButtonInteraction } from './buttonInteraction';
import { handleSelectMenuInteraction } from './selectMenuInteraction';
import { handleMentionableSelectMenuInteraction } from './mentionableSelectInteraction';
import { handleModalSubmit } from './modalSubmit';
import { logEvent } from '../utils/logger';

// Prevent Discord gateway replays or overlapping shard dispatches from double-handling/double-logging
const seenInteractions = new Set<string>();

const markInteractionProcessed = (interactionId: string): boolean => {
  if (seenInteractions.has(interactionId)) {
    return false;
  }
  seenInteractions.add(interactionId);
  setTimeout(() => {
    seenInteractions.delete(interactionId);
  }, 60_000).unref?.();
  return true;
};

const safeErrorReply = async (interaction: any, message: string) => {
  try {
    if (interaction.isRepliable && interaction.isRepliable()) {
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true }).catch(() => null);
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => null);
      }
    }
  } catch {
    // Ignore interaction already acknowledged / expired errors
  }
};

export const handleInteractionCreate = async (client: SyncinkBot, interaction: Interaction) => {
  if (!markInteractionProcessed(interaction.id)) {
    return;
  }

  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      if (interaction.guild) {
        void logEvent({
          guild: interaction.guild,
          type: 'commandUsage',
          title: 'Command Executed',
          description: `${interaction.user} executed \`/${interaction.commandName}\``,
          color: 0x9b59b6,
          executor: {
            id: interaction.user.id,
            tag: interaction.user.tag,
            avatarUrl: interaction.user.displayAvatarURL(),
          },
        }).catch(() => null);
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        console.error('[Interaction] Command error:', error);
        await safeErrorReply(interaction, 'There was an error while executing this command.');
      }
    } else if (interaction.isButton()) {
      try {
        await handleButtonInteraction(interaction);
      } catch (error) {
        console.error('[Interaction] Button error:', error);
        await safeErrorReply(interaction, 'There was an error handling this button.');
      }
    } else if (interaction.isStringSelectMenu()) {
      try {
        await handleSelectMenuInteraction(interaction);
      } catch (error) {
        console.error('[Interaction] Select Menu error:', error);
        await safeErrorReply(interaction, 'There was an error handling this menu.');
      }
    } else if (interaction.isModalSubmit()) {
      try {
        await handleModalSubmit(interaction);
      } catch (error) {
        console.error('[Interaction] Modal Submit error:', error);
        await safeErrorReply(interaction, 'There was an error handling this form.');
      }
    } else if (interaction.isMentionableSelectMenu()) {
      try {
        await handleMentionableSelectMenuInteraction(interaction);
      } catch (error) {
        console.error('[Interaction] Mentionable Select Menu error:', error);
        await safeErrorReply(interaction, 'There was an error handling this selection.');
      }
    }
  } catch (globalInteractionError) {
    console.error('[Interaction] Unhandled global interaction error:', globalInteractionError);
  }
};
