import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  GuildMember,
  ModalBuilder,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
  VoiceChannel,
} from 'discord.js';
import { TempChannel } from '../../database/models/TempChannel';
import { UserProfile } from '../../database/models/UserProfile';
import {
  buildRoomEmbed,
  enforceFeature,
  formatRoomName,
  markPanelDeletionIgnored,
  refreshRoomPanel,
  toTextChannelName,
} from '../utils/tempRoom';
import { GuildSettings } from '../../database/models/GuildSettings';
import { ENV } from '../../config/config';
import { logEvent } from '../utils/logger';
import { EMOJIS } from '../utils/emojis';

const getTempChannelFromInteraction = async (interaction: ButtonInteraction) => {
  if (!interaction.channelId) {
    return null;
  }

  return TempChannel.findOne({
    $or: [{ panelChannelId: interaction.channelId }, { textChannelId: interaction.channelId }],
  });
};

const MODAL_BUTTON_IDS = new Set(['btn_rename', 'btn_limit', 'btn_transfer']);

const resolveMember = async (interaction: ButtonInteraction): Promise<GuildMember | null> => {
  const guild = interaction.guild;
  if (!guild) return null;
  const cached =
    (interaction.member instanceof GuildMember ? interaction.member : null) ||
    guild.members.cache.get(interaction.user.id);
  if (cached) return cached;
  return guild.members.fetch(interaction.user.id).catch(() => null);
};

export const handleButtonInteraction = async (interaction: ButtonInteraction) => {
  const guild = interaction.guild;
  if (!guild) return;

  const isModalButton = MODAL_BUTTON_IDS.has(interaction.customId);

  // Acknowledge Discord within milliseconds for every non-modal button BEFORE running DB queries
  if (!isModalButton) {
    await interaction.deferReply({ ephemeral: true }).catch(() => null);
  }

  const respond = (payload: Parameters<ButtonInteraction['editReply']>[0]) => {
    if (interaction.deferred || interaction.replied) {
      return interaction.editReply(payload).catch(() => null);
    }
    return interaction.reply({ ...(payload as any), ephemeral: true }).catch(() => null);
  };

  const member = await resolveMember(interaction);
  if (!member) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Member unavailable`, 'Could not resolve your server member profile.')],
    });
  }

  const executor = {
    id: interaction.user.id,
    tag: interaction.user.tag,
    avatarUrl: interaction.user.displayAvatarURL(),
  };

  if (interaction.customId.startsWith('btn_lfm_join_vc_')) {
    const vcId = interaction.customId.replace('btn_lfm_join_vc_', '');
    const vc = guild.channels.cache.get(vcId) as VoiceChannel | undefined;
    if (!vc) {
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Voice channel missing`, 'This voice channel no longer exists.')],
      });
    }

    if (vc.userLimit > 0 && vc.members.size >= vc.userLimit) {
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Channel Full`, 'This voice channel is currently full.')],
      });
    }

    const tempChannel = await TempChannel.findOne({ channelId: vcId });
    if (!tempChannel) {
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Error`, 'This LFM request is no longer active.')],
      });
    }

    if (tempChannel.permittedUsers.includes(interaction.user.id)) {
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.WARNING} Access already granted`, 'You already have access to this voice channel.')],
      });
    }

    if (tempChannel.lfmCurrentUses !== undefined && tempChannel.lfmMaxUses !== undefined) {
      if (tempChannel.lfmCurrentUses >= tempChannel.lfmMaxUses) {
        return respond({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Claimed`, 'This LFM request has already reached its maximum capacity.')],
        });
      }
    }

    await vc.permissionOverwrites
      .edit(interaction.user.id, {
        ViewChannel: true,
        Connect: true,
      })
      .catch(() => null);

    tempChannel.permittedUsers.push(interaction.user.id);
    const maxUses = tempChannel.lfmMaxUses || 1;
    const currentUses = (tempChannel.lfmCurrentUses || 0) + 1;
    tempChannel.lfmCurrentUses = currentUses;
    const isFull = currentUses >= maxUses;

    const msg = interaction.message;
    if (msg && msg.components.length > 0) {
      const row = msg.components[0] as any;
      const updatedRow = new ActionRowBuilder<ButtonBuilder>();
      row.components.forEach((c: any) => {
        if (c.customId === interaction.customId) {
          if (isFull) {
            updatedRow.addComponents(ButtonBuilder.from(c as any).setDisabled(true).setLabel('Claimed'));
          } else {
            updatedRow.addComponents(ButtonBuilder.from(c as any).setLabel(`Join VC (${currentUses}/${maxUses})`));
          }
        } else {
          updatedRow.addComponents(ButtonBuilder.from(c as any));
        }
      });
      await msg.edit({ components: [updatedRow] }).catch(() => null);
    }

    if (isFull) {
      tempChannel.lfmMessageId = null;
      tempChannel.lfmChannelId = null;
    }

    await tempChannel.save().catch(() => null);

    void logEvent({
      guild,
      type: 'interfaceUsage',
      title: 'LFM Spot Claimed',
      description: `${interaction.user} claimed a spot in \`${vc.name}\` via LFM (${currentUses}/${maxUses})`,
      color: 0x57f287,
      executor,
    }).catch(() => null);

    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Access Granted`, `You now have access! Click <#${vc.id}> to join.`)],
    });
  }

  const tempChannel = await getTempChannelFromInteraction(interaction);
  if (!tempChannel) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Temporary room not found`, 'This control panel is not linked to an active temporary room.')],
    });
  }

  const voiceChannel = guild.channels.cache.get(tempChannel.channelId) as VoiceChannel | undefined;
  if (!voiceChannel) {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Voice channel missing`, 'I could not find the voice channel for this room.')],
    });
  }

  const ownerOnly = tempChannel.ownerId === interaction.user.id;
  if (!ownerOnly && interaction.customId !== 'btn_refresh_panel' && interaction.customId !== 'btn_claim_room') {
    return respond({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Owner only`, 'Only the current room owner can use these controls.')],
    });
  }

  switch (interaction.customId) {
    case 'btn_refresh_panel': {
      const settings = await GuildSettings.findOne({ guildId: guild.id }).catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Control Panel Refreshed',
        description: `${interaction.user} refreshed the control panel for \`${voiceChannel.name}\``,
        color: 0x5865f2,
        executor,
      }).catch(() => null);
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Panel refreshed`, 'The control panel has been updated.')],
      });
    }

    case 'btn_load_settings': {
      const [profile, settings] = await Promise.all([
        UserProfile.findOne({ userId: interaction.user.id }).catch(() => null),
        GuildSettings.findOne({ guildId: guild.id }).catch(() => null),
      ]);

      if (!profile || (!profile.defaultName && profile.defaultLimit === null && profile.defaultBitrate === null)) {
        return respond({
          embeds: [
            buildRoomEmbed(
              'No saved preferences yet',
              'Open the dashboard and save your personal defaults under Global Profile, then tap Load Settings.',
            ),
          ],
        });
      }

      const applied: string[] = [];
      if (profile.defaultName) {
        const newName = formatRoomName(profile.defaultName, member);
        await voiceChannel.setName(newName).catch(() => null);
        applied.push(`Name: **${newName}**`);

        if (tempChannel.textChannelId) {
          const textChannel = guild.channels.cache.get(tempChannel.textChannelId) as TextChannel | undefined;
          if (textChannel?.isTextBased()) {
            await textChannel.setName(toTextChannelName(newName)).catch(() => null);
          }
        }
      }

      if (profile.defaultLimit !== null && profile.defaultLimit !== undefined) {
        await voiceChannel.setUserLimit(profile.defaultLimit).catch(() => null);
        tempChannel.userLimit = profile.defaultLimit;
        applied.push(`Limit: **${profile.defaultLimit === 0 ? 'Unlimited' : profile.defaultLimit}**`);
      }

      if (profile.defaultBitrate) {
        const bitrate = Math.min(voiceChannel.guild.maximumBitrate, Math.max(8_000, profile.defaultBitrate * 1_000));
        await voiceChannel.setBitrate(bitrate).catch(() => null);
        tempChannel.bitrate = bitrate;
        applied.push(`Bitrate: **${Math.round(bitrate / 1000)} kbps**`);
      }

      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);

      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Personal Settings Loaded',
        description: `${interaction.user} applied personal defaults (${applied.join(', ')}) to \`${voiceChannel.name}\``,
        color: 0x57f287,
        executor,
      }).catch(() => null);

      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Applied ${applied.length} saved settings`, applied.join('\n'))],
      });
    }

    case 'btn_lock': {
      const settings = await GuildSettings.findOne({ guildId: guild.id }).catch(() => null);
      await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false }).catch(() => null);
      tempChannel.isLocked = true;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'channelLocked',
        title: 'Channel Locked',
        description: `${interaction.user} locked \`${voiceChannel.name}\``,
        color: 0xf59e0b,
        executor,
      }).catch(() => null);
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel locked`, 'No new users can join.')] });
    }

    case 'btn_unlock': {
      const settings = await GuildSettings.findOne({ guildId: guild.id }).catch(() => null);
      await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null }).catch(() => null);
      tempChannel.isLocked = false;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'channelUnlocked',
        title: 'Channel Unlocked',
        description: `${interaction.user} unlocked \`${voiceChannel.name}\``,
        color: 0x57f287,
        executor,
      }).catch(() => null);
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel unlocked`, 'Users can freely join now.')] });
    }

    case 'btn_hide': {
      const settings = await GuildSettings.findOne({ guildId: guild.id }).catch(() => null);
      await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: false }).catch(() => null);
      tempChannel.isHidden = true;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Channel Hidden (Ghost)',
        description: `${interaction.user} hid \`${voiceChannel.name}\``,
        color: 0x8b5cf6,
        executor,
      }).catch(() => null);
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel hidden`, 'Your channel is now invisible to others.')] });
    }

    case 'btn_unhide': {
      const settings = await GuildSettings.findOne({ guildId: guild.id }).catch(() => null);
      await voiceChannel.permissionOverwrites.edit(guild.roles.everyone, { ViewChannel: null }).catch(() => null);
      tempChannel.isHidden = false;
      await tempChannel.save().catch(() => null);
      await refreshRoomPanel(voiceChannel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined).catch(() => null);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Channel Visible',
        description: `${interaction.user} revealed \`${voiceChannel.name}\``,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Channel visible`, 'Your channel is now visible to everyone.')] });
    }

    case 'btn_rename': {
      if (!(await enforceFeature(tempChannel, 'rename', interaction))) return;
      const modal = new ModalBuilder().setCustomId('modal_rename').setTitle('Rename Channel');
      const input = new TextInputBuilder()
        .setCustomId('input_name')
        .setLabel('New Channel Name')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);
      modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
      return interaction.showModal(modal).catch(() => null);
    }

    case 'btn_limit': {
      if (!(await enforceFeature(tempChannel, 'userLimit', interaction))) return;
      const modal = new ModalBuilder().setCustomId('modal_limit').setTitle('Set User Limit');
      const input = new TextInputBuilder()
        .setCustomId('input_limit')
        .setLabel('Max Users (0 for unlimited)')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);
      modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
      return interaction.showModal(modal).catch(() => null);
    }

    case 'btn_transfer': {
      if (!(await enforceFeature(tempChannel, 'transfer', interaction))) return;
      const modal = new ModalBuilder().setCustomId('modal_opt_transfer').setTitle('Transfer Ownership');
      const input = new TextInputBuilder()
        .setCustomId('input_userid')
        .setLabel('New Owner User ID')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);
      modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
      return interaction.showModal(modal).catch(() => null);
    }

    case 'btn_delete': {
      if (tempChannel.panelMessageId) {
        markPanelDeletionIgnored(tempChannel.panelMessageId);
        const panelChannel = tempChannel.panelChannelId
          ? guild.channels.cache.get(tempChannel.panelChannelId)
          : null;
        const panelMessage = panelChannel?.isTextBased()
          ? await panelChannel.messages.fetch(tempChannel.panelMessageId).catch(() => null)
          : null;
        if (panelMessage) {
          await panelMessage.delete().catch(() => null);
        }
      }

      await respond({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Deleting channel`, 'The temporary room is being removed.')] });

      await TempChannel.deleteOne({ channelId: tempChannel.channelId }).catch(() => null);

      if (tempChannel.textChannelId) {
        const textChannel = guild.channels.cache.get(tempChannel.textChannelId);
        if (textChannel) {
          await textChannel.delete().catch(() => null);
        }
      }

      await voiceChannel.delete().catch(() => null);
      void logEvent({
        guild,
        type: 'channelDeleted',
        title: 'Temporary Voice Channel Deleted',
        description: `${interaction.user} deleted \`${voiceChannel.name}\``,
        color: 0xed4245,
        executor,
      }).catch(() => null);
      return;
    }

    case 'btn_claim_room': {
      return respond({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Disabled`, 'Ownership transfer is disabled on this server.')],
      });
    }

    default:
      return respond({ embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Unknown action`)] });
  }
};
