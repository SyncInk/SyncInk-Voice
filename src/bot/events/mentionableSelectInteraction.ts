import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  GuildMember,
  MentionableSelectMenuInteraction,
  VoiceChannel,
} from 'discord.js';
import { TempChannel } from '../../database/models/TempChannel';
import { GuildSettings } from '../../database/models/GuildSettings';
import { buildRoomEmbed, clearOwnershipWarning, enforceFeature, refreshRoomPanel } from '../utils/tempRoom';
import { logEvent } from '../utils/logger';
import { ENV } from '../../config/config';
import { EMOJIS } from '../utils/emojis';

const getTempChannelFromInteraction = async (interaction: MentionableSelectMenuInteraction) => {
  if (!interaction.channelId) {
    return null;
  }

  return TempChannel.findOne({
    $or: [{ panelChannelId: interaction.channelId }, { textChannelId: interaction.channelId }],
  });
};

export const handleMentionableSelectMenuInteraction = async (interaction: MentionableSelectMenuInteraction) => {
  const guild = interaction.guild;
  if (!guild) return;

  // Acknowledge Discord immediately
  await interaction.deferUpdate().catch(() => null);

  const member =
    (interaction.member instanceof GuildMember ? interaction.member : null) ||
    guild.members.cache.get(interaction.user.id) ||
    (await guild.members.fetch(interaction.user.id).catch(() => null));

  if (!member) {
    return interaction.followUp({
      embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Member unavailable`, 'Could not resolve your member profile.')],
      ephemeral: true,
    });
  }

  const [tempChannel, settings] = await Promise.all([
    getTempChannelFromInteraction(interaction),
    GuildSettings.findOne({ guildId: guild.id }).catch(() => null),
  ]);

  if (!tempChannel || tempChannel.ownerId !== interaction.user.id) {
    return interaction.followUp({
      embeds: [buildRoomEmbed('Owner only', 'Only the current room owner can use these controls.')],
      ephemeral: true,
    });
  }

  const channel = guild.channels.cache.get(tempChannel.channelId) as VoiceChannel | undefined;
  if (!channel) {
    return interaction.followUp({
      embeds: [buildRoomEmbed('Voice channel missing')],
      ephemeral: true,
    });
  }

  const targetId = interaction.values[0];
  const isRole = interaction.roles.has(targetId);
  const targetMember = guild.members.cache.get(targetId);
  const mention = `<@${isRole ? '&' : ''}${targetId}>`;
  const executor = {
    id: interaction.user.id,
    tag: interaction.user.tag,
    avatarUrl: interaction.user.displayAvatarURL(),
  };

  try {
    if (interaction.customId === 'mentionable_opt_permit') {
      if (!(await enforceFeature(tempChannel, 'permit', interaction))) return;
      if (!isRole && !tempChannel.permittedUsers.includes(targetId)) {
        tempChannel.permittedUsers.push(targetId);
      }
      tempChannel.deniedUsers = tempChannel.deniedUsers.filter((id) => id !== targetId);
      await tempChannel.save();
      await channel.permissionOverwrites.edit(targetId, { Connect: true, ViewChannel: true });

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);

      void logEvent({
        guild,
        type: 'permissionChanges',
        title: 'User / Role Permitted',
        description: `${interaction.user} permitted ${mention} in \`${channel.name}\``,
        color: 0x57f287,
        executor,
      }).catch(() => null);

      const permitMessage = tempChannel.isLocked
        ? `${mention} can now access the room.`
        : `The room is currently unlocked, so everyone can already join. However, ${mention} has been added to the permitted list and will retain access if you lock the room later.`;

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Access permitted`, permitMessage)],
        components: [],
      });
    }

    if (interaction.customId === 'mentionable_opt_invite') {
      if (!(await enforceFeature(tempChannel, 'invite', interaction))) return;
      if (isRole || !targetMember) {
        return interaction.editReply({
          embeds: [buildRoomEmbed('Select a user', 'Invites can only be sent to users, not roles.')],
          components: [],
        });
      }

      await channel.permissionOverwrites.edit(targetId, { Connect: true, ViewChannel: true });
      if (!tempChannel.permittedUsers.includes(targetId)) {
        tempChannel.permittedUsers.push(targetId);
        await tempChannel.save();
      }

      const invite = await channel.createInvite({
        maxAge: 86400,
        maxUses: 1,
        unique: true,
        reason: `Temporary room invite from ${interaction.user.tag}`,
      });

      const joinBtn = new ButtonBuilder()
        .setLabel('Join VC')
        .setURL(invite.url)
        .setStyle(ButtonStyle.Link)
        .setEmoji('🔗');

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(joinBtn);

      await targetMember
        .send({
          embeds: [
            buildRoomEmbed(
              `${EMOJIS.INVITE} Voice room invite`,
              `<@${interaction.user.id}> invited you to join **${channel.name}**.`,
            ),
          ],
          components: [row],
        })
        .catch(() => null);

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'interfaceUsage',
        title: 'Voice Room Invite Sent',
        description: `${interaction.user} invited ${mention} to \`${channel.name}\``,
        color: 0x5865f2,
        executor,
      }).catch(() => null);

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Invite created`, `Invite for <@${targetId}>: ${invite.url}`)],
        components: [],
      });
    }

    if (interaction.customId === 'mentionable_opt_reject' || interaction.customId === 'mentionable_opt_kick') {
      if (!(await enforceFeature(tempChannel, 'reject', interaction))) return;
      if (!isRole) {
        tempChannel.permittedUsers = tempChannel.permittedUsers.filter((id) => id !== targetId);
        if (!tempChannel.deniedUsers.includes(targetId)) {
          tempChannel.deniedUsers.push(targetId);
        }
        await tempChannel.save();
      }

      await channel.permissionOverwrites.edit(targetId, { Connect: false });

      if (!isRole && targetMember?.voice.channelId === channel.id) {
        await targetMember.voice.disconnect('Rejected by room owner').catch(() => null);
      }

      if (isRole) {
        for (const [memberId, voiceMember] of channel.members) {
          if (voiceMember.roles.cache.has(targetId) && memberId !== tempChannel.ownerId) {
            await voiceMember.voice.disconnect('Role rejected by room owner').catch(() => null);
          }
        }
      }

      await refreshRoomPanel(channel, tempChannel, member, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'permissionChanges',
        title: 'User / Role Rejected',
        description: `${interaction.user} rejected ${mention} from \`${channel.name}\``,
        color: 0xed4245,
        executor,
      }).catch(() => null);

      const rejectMessage = tempChannel.isLocked
        ? `${mention} can no longer access the room.`
        : `Even though the room is unlocked, ${mention} has been explicitly rejected and can no longer join.`;

      return interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.REFUSED} Access rejected`, rejectMessage)],
        components: [],
      });
    }

    if (interaction.customId === 'mentionable_opt_transfer') {
      if (!(await enforceFeature(tempChannel, 'transfer', interaction))) return;
      if (isRole) {
        return interaction.editReply({
          embeds: [buildRoomEmbed('Select a user', 'Ownership cannot be transferred to a role.')],
          components: [],
        });
      }

      if (targetId === tempChannel.ownerId) {
        return interaction.editReply({
          embeds: [buildRoomEmbed(`${EMOJIS.ALERT} Already owner`, 'You are already the owner of this room.')],
          components: [],
        });
      }

      if (!targetMember || targetMember.voice.channelId !== channel.id) {
        return interaction.editReply({
          embeds: [buildRoomEmbed('User must be in the room', 'The new owner must already be connected to this voice channel.')],
          components: [],
        });
      }

      tempChannel.ownerId = targetId;
      await tempChannel.save();
      await clearOwnershipWarning(guild, tempChannel, 'transferred').catch(() => null);

      await refreshRoomPanel(channel, tempChannel, targetMember, settings, ENV.DASHBOARD_URL || undefined);
      void logEvent({
        guild,
        type: 'ownershipTransfer',
        title: 'Ownership Transferred',
        description: `${interaction.user} transferred ownership of \`${channel.name}\` to <@${targetId}>`,
        color: 0x8b5cf6,
        executor,
      }).catch(() => null);

      await interaction.editReply({
        embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} Ownership transferred`, `<@${targetId}> is now the owner of this room.`)],
        components: [],
      });
      await channel
        .send({ embeds: [buildRoomEmbed(`${EMOJIS.APPROVED} New room owner`, `<@${targetId}> is now the owner of this room.`)] })
        .catch(() => null);
    }
  } catch (error: any) {
    console.error('[MentionableSelect] Error:', error);
    const errorMessage = error?.message || String(error);
    const payload = {
      embeds: [
        buildRoomEmbed(
          `${EMOJIS.REFUSED} Action failed`,
          `I could not apply that change.\n**Error Details:** \`${errorMessage}\`\n\nCheck my channel permissions (\`Manage Roles\`, \`Move Members\`) and try again.`,
        ),
      ],
      components: [],
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.editReply(payload).catch(() => null);
    } else {
      await interaction.reply({ ...payload, ephemeral: true }).catch(() => null);
    }
  }
};
