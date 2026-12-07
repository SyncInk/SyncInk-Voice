import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  GuildMember,
  ModalSubmitInteraction,
  TextChannel,
  VoiceChannel,
} from 'discord.js';
import { TempChannel } from '../../database/models/TempChannel';
import { GuildSettings } from '../../database/models/GuildSettings';
import {
  buildLookingForMembersEmbed,
  buildRoomEmbed,
  clearOwnershipWarning,
  refreshRoomPanel,
  toTextChannelName,
} from '../utils/tempRoom';
import { sendWebhookMessage } from '../utils/webhook';
import { logEvent } from '../utils/logger';
import { ENV } from '../../config/config';
import { EMOJIS } from '../utils/emojis';

const getTempChannelFromModal = async (interaction: ModalSubmitInteraction) => {
  if (!interaction.channelId) {
    return null;
  }

  return TempChannel.findOne({
    $or: [{ panelChannelId: interaction.channelId }, { textChannelId: interaction.channelId }],
  });
};

export const handleModalSubmit = async (interaction: ModalSubmitInteraction) => {
  const guild = interaction.guild;
  if (!guild) return;

  // Acknowledge Discord immediately before DB or REST operations
  await interaction.deferReply({ ephemeral: true }).catch(() => null);

  const member =
    (interaction.member instanceof GuildMember ? interaction.member : null) ||
    guild.members.cache.get(interaction.user.id) ||
    (await guild.members.fetch(interaction.user.id).catch(() => null));

  if (!member) {
    return interaction.editReply({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Member unavailable`, 'Could not resolve your member profile.')],
    });
  }

  const [tempChannel, settings] = await Promise.all([
    getTempChannelFromModal(interaction),
    GuildSettings.findOne({ guildId: guild.id }).catch(() => null),
  ]);

  if (!tempChannel || tempChannel.ownerId !== interaction.user.id) {
    return interaction.editReply({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Owner only`, 'Only the current room owner can use these controls.')],
    });
  }

  const channel = guild.channels.cache.get(tempChannel.channelId) as VoiceChannel | undefined;
  if (!channel) {
    return interaction.editReply({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Voice channel missing`, 'I could not find the voice channel for this room.')],
    });
  }

  const executor = {
    id: interaction.user.id,
    tag: interaction.user.tag,
    avatarUrl: interaction.user.displayAvatarURL(),
  };

  try {
    if (interaction.customId === 'modal_rename') {
      const newName = interaction.fields.getTextInputValue('input_name').trim().slice(0, 100);
      try {
        await channel.setName(newName);
      } catch (renameErr: any) {
        if (renameErr?.code === 50035 || renameErr?.message?.includes('rate limit') || renameErr?.status === 429) {
          return interaction.editReply({
            embeds: [buildRoomEmbed(`${EMOJIS.WARNING} Rate Limited`, 'Discord limits channel renames to twice every 10 minutes. Please wait a few minutes before trying again.')],
          });
        }
        throw renameErr;
      }

      if (tempChannel.textChannelId) {
        const textChannel = guild.channels.cache.get(tempChannel.textChannelId) as TextChannel | undefined;
        if (textChannel?.isTextBased()) {
          await textChannel.setName(toTextChannelName(newName)).catch(() => null);
        }
      }

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'channelRenamed',
        title: 'Channel Renamed',
        description: `${interaction.user} renamed their voice room to **${newName}**`,
        color: 0x5865f2,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Room renamed`, `The room is now named **${newName}**.`)],
      });
    }

    if (interaction.customId === 'modal_status') {
      const status = interaction.fields.getTextInputValue('input_status').trim().slice(0, 500);

      try {
        await interaction.client.rest.put(`/channels/${channel.id}/voice-status`, { body: { status } });
      } catch {
        const vc = channel as VoiceChannel & { setStatus?: (s: string) => Promise<unknown> };
        if (typeof vc.setStatus === 'function') {
          await vc.setStatus(status).catch(() => null);
        }
      }

      tempChannel.status = status;
      await tempChannel.save();
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Channel Status Updated',
        description: `${interaction.user} updated status of \`${channel.name}\` to "${status}"`,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Voice status updated`, `Status: **${status}**`)],
      });
    }

    if (interaction.customId === 'modal_limit') {
      const limit = Number.parseInt(interaction.fields.getTextInputValue('input_limit'), 10);
      if (Number.isNaN(limit) || limit < 0 || limit > 99) {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Invalid limit`, 'Limit must be between 0 and 99.')],
        });
      }

      await channel.setUserLimit(limit);
      tempChannel.userLimit = limit;
      await tempChannel.save();
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'User Limit Updated',
        description: `${interaction.user} set user limit on \`${channel.name}\` to **${limit === 0 ? 'Unlimited' : limit}**`,
        color: 0x5865f2,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} User limit set`, `The room limit is now **${limit === 0 ? 'Unlimited' : limit}**.`)],
      });
    }

    if (interaction.customId === 'modal_bitrate') {
      const bitrate = Number.parseInt(interaction.fields.getTextInputValue('input_bitrate'), 10);
      if (Number.isNaN(bitrate) || bitrate < 8 || bitrate > 384) {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Invalid bitrate`, 'Bitrate must be between 8 and 384 kbps.')],
        });
      }

      const finalBitrate = Math.min(channel.guild.maximumBitrate, bitrate * 1000);
      await channel.setBitrate(finalBitrate);
      tempChannel.bitrate = finalBitrate;
      await tempChannel.save();
      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Audio Bitrate Updated',
        description: `${interaction.user} changed bitrate on \`${channel.name}\` to **${Math.round(finalBitrate / 1000)} kbps**`,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Bitrate updated`, `Bitrate: **${Math.round(finalBitrate / 1000)} kbps**`)],
      });
    }

    if (interaction.customId === 'modal_opt_transfer') {
      const targetId = interaction.fields.getTextInputValue('input_userid').trim();
      const targetMember = guild.members.cache.get(targetId);

      if (!targetMember || targetMember.voice.channelId !== channel.id) {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} User must be in the room`, 'The new owner must already be connected to this voice channel.')],
        });
      }

      if (targetId === tempChannel.ownerId) {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.ALERT} Already owner`, 'You are already the owner of this room.')],
        });
      }

      tempChannel.ownerId = targetId;
      await tempChannel.save();
      await clearOwnershipWarning(guild, tempChannel, 'transferred').catch(() => null);
      await refreshRoomPanel(channel, tempChannel, targetMember, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'ownershipTransfer',
        title: 'Room Ownership Transferred',
        description: `${interaction.user} transferred ownership of \`${channel.name}\` to <@${targetId}>`,
        color: 0x8b5cf6,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Ownership transferred`, `<@${targetId}> is now the owner of this room.`)],
      });
    }

    if (interaction.customId === 'modal_lfm') {
      const customMsg = interaction.fields.getTextInputValue('input_lfm_msg').trim() || undefined;
      let limit = 1;
      try {
        const rawLimit = interaction.fields.getTextInputValue('input_lfm_limit').trim();
        if (rawLimit) {
          const parsed = Number.parseInt(rawLimit, 10);
          if (!Number.isNaN(parsed) && parsed > 0) limit = parsed;
        }
      } catch {
        // Optional field
      }

      const lfmChannelId = settings?.lfmChannelId;
      if (!lfmChannelId) {
        return interaction.editReply({ embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} LFM Error`, 'LFM is not configured.')] });
      }

      const lfmChannel = guild.channels.cache.get(lfmChannelId);
      if (!lfmChannel?.isTextBased()) {
        return interaction.editReply({ embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} LFM Error`, 'LFM channel is missing.')] });
      }

      const joinBtn = new ButtonBuilder()
        .setCustomId(`btn_lfm_join_vc_${tempChannel.channelId}`)
        .setLabel(`Join VC (0/${limit})`)
        .setStyle(ButtonStyle.Primary)
        .setEmoji('🔗');

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(joinBtn);
      const embed = buildLookingForMembersEmbed(
        member,
        channel.name,
        channel.members.size,
        channel.userLimit,
        settings?.lfmMessage,
        customMsg,
      );

      let msgId: string | null = null;
      try {
        const msg = await sendWebhookMessage(
          lfmChannel as any,
          { embeds: [embed], components: [row] },
          { serverAvatar: settings?.serverAvatar, serverNickname: settings?.serverNickname },
        );
        msgId = msg?.id || null;
      } catch {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Error`, 'Failed to send LFM message. Please check bot permissions.')],
        });
      }

      if (msgId) {
        tempChannel.lfmChannelId = lfmChannelId;
        tempChannel.lfmMessageId = msgId;
        tempChannel.lfmMaxUses = limit;
        tempChannel.lfmCurrentUses = 0;
        await tempChannel.save().catch(() => null);
      }

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'LFM Invite Posted',
        description: `${interaction.user} posted an LFM invite for \`${channel.name}\` (${limit} spots)`,
        color: 0x06b6d4,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} LFM posted`, `Posted a looking-for-members message in ${lfmChannel}.`)],
      });
    }
  } catch (error) {
    console.error('[Modal] Error:', error);
    return interaction.editReply({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Action failed`, 'I could not apply that change. Check my permissions and try again.')],
    });
  }
};
