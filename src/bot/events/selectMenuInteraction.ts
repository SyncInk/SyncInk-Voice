import {
  ActionRowBuilder,
  GuildMember,
  MentionableSelectMenuBuilder,
  ModalBuilder,
  OverwriteType,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
  VoiceChannel,
} from 'discord.js';
import { TempChannel } from '../../database/models/TempChannel';
import { GuildSettings } from '../../database/models/GuildSettings';
import {
  buildRoomEmbed,
  enforceFeature,
  ensureRoomTextChannel,
  getCurrentGameName,
  getDisplayNameParts,
  refreshRoomPanel,
  toTextChannelName,
} from '../utils/tempRoom';
import { getPanelButtons, getPanelDropdowns } from '../utils/components';
import { logEvent } from '../utils/logger';
import { ENV } from '../../config/config';
import { EMOJIS } from '../utils/emojis';

const REGION_OPTIONS = [
  { label: 'Automatic', value: 'automatic', emoji: '🌐' },
  { label: 'Brazil', value: 'brazil', emoji: '🇧🇷' },
  { label: 'Hong Kong', value: 'hongkong', emoji: '🇭🇰' },
  { label: 'India', value: 'india', emoji: '🇮🇳' },
  { label: 'Japan', value: 'japan', emoji: '🇯🇵' },
  { label: 'Singapore', value: 'singapore', emoji: '🇸🇬' },
  { label: 'Sydney', value: 'sydney', emoji: '🇦🇺' },
  { label: 'US Central', value: 'us-central', emoji: '🇺🇸' },
  { label: 'US East', value: 'us-east', emoji: '🇺🇸' },
  { label: 'US South', value: 'us-south', emoji: '🇺🇸' },
  { label: 'US West', value: 'us-west', emoji: '🇺🇸' },
] as const;

const MODAL_ACTIONS = new Set(['opt_rename', 'opt_status', 'opt_limit', 'opt_bitrate', 'opt_lfm']);

const showTextModal = (
  interaction: StringSelectMenuInteraction,
  customId: string,
  title: string,
  inputId: string,
  label: string,
  placeholder?: string,
) => {
  const modal = new ModalBuilder().setCustomId(customId).setTitle(title);
  const input = new TextInputBuilder()
    .setCustomId(inputId)
    .setLabel(label)
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  if (placeholder) {
    input.setPlaceholder(placeholder);
  }

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
  return interaction.showModal(modal).then(() => {
    void interaction.message?.edit({ components: [...getPanelDropdowns(), ...getPanelButtons()] }).catch(() => null);
  }).catch(() => null);
};

const getTempChannelFromInteraction = async (interaction: StringSelectMenuInteraction) => {
  if (!interaction.channelId) {
    return null;
  }

  return TempChannel.findOne({
    $or: [{ panelChannelId: interaction.channelId }, { textChannelId: interaction.channelId }],
  });
};

export const handleSelectMenuInteraction = async (interaction: StringSelectMenuInteraction) => {
  const guild = interaction.guild;
  if (!guild) return;

  const value = interaction.values[0];
  const isRegionChoice = interaction.customId === 'menu_region';
  const isModalAction = !isRegionChoice && MODAL_ACTIONS.has(value);

  // Immediately acknowledge Discord (<50ms) for all non-modal selections
  if (isRegionChoice) {
    await interaction.deferUpdate().catch(() => null);
  } else if (!isModalAction) {
    await interaction.deferReply({ ephemeral: true }).catch(() => null);
  }

  const respond = (payload: Parameters<StringSelectMenuInteraction['editReply']>[0]) => {
    if (interaction.deferred || interaction.replied) {
      return interaction.editReply(payload).catch(() => null);
    }
    return interaction.reply({ ...(payload as any), ephemeral: true }).catch(() => null);
  };

  const member =
    (interaction.member instanceof GuildMember ? interaction.member : null) ||
    guild.members.cache.get(interaction.user.id) ||
    (await guild.members.fetch(interaction.user.id).catch(() => null));

  if (!member) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Member unavailable`, 'Could not resolve your member profile.')],
    });
  }

  // Fetch room (+ settings only when needed, keeping modal trigger latency minimal)
  const needsSettings = !isModalAction || value === 'opt_lfm';
  const [tempChannel, settings] = await Promise.all([
    getTempChannelFromInteraction(interaction),
    needsSettings ? GuildSettings.findOne({ guildId: guild.id }).catch(() => null) : Promise.resolve(null),
  ]);

  if (!tempChannel) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Temporary room not found`, 'This menu is not linked to an active temporary room.')],
    });
  }

  const channel = guild.channels.cache.get(tempChannel.channelId) as VoiceChannel | undefined;
  if (!channel) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Voice channel missing`, 'I could not find the voice channel for this room.')],
    });
  }

  // Reset select dropdown selection on the panel asynchronously without blocking modals
  if (!isModalAction && (interaction.customId.startsWith('menu_settings') || interaction.customId.startsWith('menu_users'))) {
    void interaction.message?.edit({ components: [...getPanelDropdowns(), ...getPanelButtons()] }).catch(() => null);
  }

  const executor = {
    id: interaction.user.id,
    tag: interaction.user.tag,
    avatarUrl: interaction.user.displayAvatarURL(),
  };

  if (isRegionChoice) {
    if (tempChannel.ownerId !== interaction.user.id) {
      return interaction.followUp({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Owner only`, 'Only the current room owner can use these controls.')],
        ephemeral: true,
      });
    }

    const region = value === 'automatic' ? null : value;
    await channel.setRTCRegion(region).catch(() => null);
    const label =
      value === 'automatic'
        ? 'Automatic'
        : REGION_OPTIONS.find((option) => option.value === value)?.label || value;

    await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
    void logEvent({
      guild,
      type: 'interfaceUsage',
      title: 'Voice Region Updated',
      description: `${interaction.user} changed voice region of \`${channel.name}\` to **${label}**`,
      color: 0x06b6d4,
      executor,
    }).catch(() => null);

    return interaction.editReply({
      embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Voice region updated`, `Region set to: **${label}**`)],
      components: [],
    });
  }

  if (value === 'opt_claim') {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Disabled`, 'Ownership transfer is disabled on this server.')],
    });
  }

  if (tempChannel.ownerId !== interaction.user.id) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Owner only`, 'Only the current room owner can use these controls.')],
    });
  }

  switch (value) {
    case 'opt_region': {
      if (!(await enforceFeature(tempChannel, 'region', interaction))) return;
      const regionMenu = new StringSelectMenuBuilder()
        .setCustomId('menu_region')
        .setPlaceholder('Select a voice region')
        .addOptions(
          REGION_OPTIONS.map((option) => ({
            label: option.label,
            value: option.value,
            emoji: option.emoji,
          })),
        );

      const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(regionMenu);
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.EARTH} Select Voice Region`, 'Choose a region for your voice channel.')],
        components: [row],
      });
    }

    case 'opt_rename':
      if (!(await enforceFeature(tempChannel, 'rename', interaction))) return;
      return showTextModal(interaction, 'modal_rename', 'Rename Channel', 'input_name', 'New channel name');

    case 'opt_status':
      if (!(await enforceFeature(tempChannel, 'status', interaction))) return;
      return showTextModal(
        interaction,
        'modal_status',
        'Set Voice Status',
        'input_status',
        'Status text (shown under channel name)',
        'e.g. Chilling',
      );

    case 'opt_limit':
      if (!(await enforceFeature(tempChannel, 'userLimit', interaction))) return;
      return showTextModal(interaction, 'modal_limit', 'Set User Limit', 'input_limit', 'Max users', '0 for unlimited');

    case 'opt_bitrate':
      if (!(await enforceFeature(tempChannel, 'bitrate', interaction))) return;
      return showTextModal(interaction, 'modal_bitrate', 'Change Bitrate', 'input_bitrate', 'Bitrate in kbps', '8 - 384');

    case 'opt_game': {
      if (!(await enforceFeature(tempChannel, 'rename', interaction))) return;
      const gameName = getCurrentGameName(member);
      if (!gameName) {
        return respond({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} No game detected`, 'I could not see a current game activity for you.')],
        });
      }

      await channel.setName(gameName).catch(() => null);
      if (tempChannel.textChannelId) {
        const textChannel = guild.channels.cache.get(tempChannel.textChannelId) as TextChannel | undefined;
        if (textChannel?.isTextBased()) {
          await textChannel.setName(toTextChannelName(gameName)).catch(() => null);
        }
      }

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'channelRenamed',
        title: 'Channel Synced to Game',
        description: `${interaction.user} renamed room to match game **${gameName}**`,
        color: 0x5865f2,
        executor,
      }).catch(() => null);

      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel renamed`, `Name: **${gameName}**`)],
      });
    }

    case 'opt_text': {
      if (!(await enforceFeature(tempChannel, 'textChannel', interaction))) return;
      const textCh = await ensureRoomTextChannel(
        channel,
        tempChannel,
        'Temporary voice room chat',
        getDisplayNameParts(member),
      );
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Text Chat Ready',
        description: `${interaction.user} opened companion text chat ${textCh} for \`${channel.name}\``,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);

      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Text chat ready`, `Linked text chat: ${textCh}`)],
      });
    }

    case 'opt_lfm': {
      if (!(await enforceFeature(tempChannel, 'requestToJoin', interaction))) return;
      if (tempChannel.isLocked) {
        return interaction.reply({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Channel Locked`, 'You cannot use LFM while your voice channel is locked.')],
          ephemeral: true,
        });
      }

      const lfmChannelId = settings?.lfmChannelId;
      if (!lfmChannelId) {
        return interaction.reply({
          embeds: [
            buildRoomEmbed(
              `${EMOJIS.REFUSED} LFM Channel Not Configured`,
              'Ask your server administrator to set the LFM Channel in the dashboard.',
            ),
          ],
          ephemeral: true,
        });
      }

      const lfmChannel = guild.channels.cache.get(lfmChannelId);
      if (!lfmChannel?.isTextBased()) {
        return interaction.reply({
          embeds: [
            buildRoomEmbed(
              `${EMOJIS.REFUSED} LFM Channel Error`,
              'The configured LFM channel is invalid or missing.',
            ),
          ],
          ephemeral: true,
        });
      }

      const modal = new ModalBuilder().setCustomId('modal_lfm').setTitle('Looking For Members');
      const msgInput = new TextInputBuilder()
        .setCustomId('input_lfm_msg')
        .setLabel('Custom Message (Optional)')
        .setPlaceholder('e.g. Looking for 2 more for Ranked!')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(300);

      const limitInput = new TextInputBuilder()
        .setCustomId('input_lfm_limit')
        .setLabel('Max Joins (Number)')
        .setPlaceholder('How many people can join? (Default: 1)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(2);

      modal.addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(msgInput),
        new ActionRowBuilder<TextInputBuilder>().addComponents(limitInput),
      );

      return interaction.showModal(modal).then(() => {
        void interaction.message?.edit({ components: [...getPanelDropdowns(), ...getPanelButtons()] }).catch(() => null);
      }).catch(() => null);
    }

    case 'opt_nsfw': {
      if (!(await enforceFeature(tempChannel, 'nsfw', interaction))) return;
      const nextValue = !tempChannel.isNsfw;
      tempChannel.isNsfw = nextValue;
      await tempChannel.save().catch(() => null);
      await channel.setNSFW(nextValue).catch(() => null);

      if (tempChannel.textChannelId) {
        const textChannel = guild.channels.cache.get(tempChannel.textChannelId) as TextChannel | undefined;
        if (textChannel?.isTextBased()) {
          await textChannel.setNSFW(nextValue).catch(() => null);
        }
      }

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: nextValue ? 'NSFW Enabled' : 'NSFW Disabled',
        description: `${interaction.user} set NSFW to **${nextValue ? 'Enabled' : 'Disabled'}** on \`${channel.name}\``,
        color: nextValue ? 0xef4444 : 0x10b981,
        executor,
      }).catch(() => null);

      return respond({
        embeds: [buildRoomEmbed(nextValue ? `${EMOJIS.APPROVED} NSFW enabled` : `${EMOJIS.APPROVED} NSFW disabled`)],
      });
    }

    case 'opt_lock': {
      if (!(await enforceFeature(tempChannel, 'lock', interaction))) return;
      await channel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false }).catch(() => null);

      if (channel.parent) {
        const updates = [];
        for (const [id, overwrite] of channel.parent.permissionOverwrites.cache) {
          if (overwrite.type === OverwriteType.Role && id !== guild.roles.everyone.id) {
            if (tempChannel.permittedUsers.includes(id)) continue;
            if (overwrite.allow.has(PermissionFlagsBits.Connect)) {
              updates.push(channel.permissionOverwrites.edit(id, { Connect: false }).catch(() => null));
            }
          }
        }
        await Promise.all(updates);
      }

      tempChannel.isLocked = true;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'channelLocked',
        title: 'Channel Locked',
        description: `${interaction.user} locked \`${channel.name}\``,
        color: 0xf59e0b,
        executor,
      }).catch(() => null);

      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel locked`, 'No new users can join.')] });
    }

    case 'opt_unlock': {
      if (!(await enforceFeature(tempChannel, 'lock', interaction))) return;
      await channel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null }).catch(() => null);

      if (channel.parent) {
        const updates = [];
        for (const [id, overwrite] of channel.parent.permissionOverwrites.cache) {
          if (overwrite.type === OverwriteType.Role && id !== guild.roles.everyone.id) {
            if (tempChannel.permittedUsers.includes(id)) continue;
            if (overwrite.allow.has(PermissionFlagsBits.Connect)) {
              updates.push(channel.permissionOverwrites.edit(id, { Connect: null }).catch(() => null));
            }
          }
        }
        await Promise.all(updates);
      }

      tempChannel.isLocked = false;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'channelUnlocked',
        title: 'Channel Unlocked',
        description: `${interaction.user} unlocked \`${channel.name}\``,
        color: 0x57f287,
        executor,
      }).catch(() => null);

      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel unlocked`, 'Users can freely join.')] });
    }

    case 'opt_hide': {
      if (!(await enforceFeature(tempChannel, 'ghost', interaction))) return;
      await channel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false }).catch(() => null);

      if (channel.parent) {
        const updates = [];
        for (const [id, overwrite] of channel.parent.permissionOverwrites.cache) {
          if (overwrite.type === OverwriteType.Role && id !== guild.roles.everyone.id) {
            if (tempChannel.permittedUsers.includes(id)) continue;
            if (overwrite.allow.has(PermissionFlagsBits.ViewChannel)) {
              updates.push(channel.permissionOverwrites.edit(id, { ViewChannel: false }).catch(() => null));
            }
          }
        }
        await Promise.all(updates);
      }

      tempChannel.isHidden = true;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Channel Hidden (Ghost)',
        description: `${interaction.user} hid \`${channel.name}\``,
        color: 0x8b5cf6,
        executor,
      }).catch(() => null);

      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel hidden`, 'Your channel is now invisible.')] });
    }

    case 'opt_unhide': {
      if (!(await enforceFeature(tempChannel, 'ghost', interaction))) return;
      await channel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: null }).catch(() => null);

      if (channel.parent) {
        const updates = [];
        for (const [id, overwrite] of channel.parent.permissionOverwrites.cache) {
          if (overwrite.type === OverwriteType.Role && id !== guild.roles.everyone.id) {
            if (tempChannel.permittedUsers.includes(id)) continue;
            if (overwrite.allow.has(PermissionFlagsBits.ViewChannel)) {
              updates.push(channel.permissionOverwrites.edit(id, { ViewChannel: null }).catch(() => null));
            }
          }
        }
        await Promise.all(updates);
      }

      tempChannel.isHidden = false;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Channel Visible',
        description: `${interaction.user} made \`${channel.name}\` visible`,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);

      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel visible`, 'Your channel is now visible to everyone.')],
      });
    }

    case 'opt_permit':
    case 'opt_reject':
    case 'opt_invite':
    case 'opt_transfer': {
      const featureKey = value.replace('opt_', '') as keyof typeof import('../../database/models/GuildSetup').featuresDefault;
      if (!(await enforceFeature(tempChannel, featureKey, interaction))) return;
      const label =
        value === 'opt_reject'
          ? 'Select a user or role to reject'
          : value === 'opt_invite'
            ? 'Select a user to invite'
            : value === 'opt_transfer'
              ? 'Select a user to transfer ownership to'
              : 'Select a user or role to permit';

      const select = new MentionableSelectMenuBuilder().setCustomId(`mentionable_${value}`).setPlaceholder(label);
      const row = new ActionRowBuilder<MentionableSelectMenuBuilder>().addComponents(select);
      return respond({
        embeds: [buildRoomEmbed(label)],
        components: [row],
      });
    }

    default:
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Unknown option`)] });
  }
};
