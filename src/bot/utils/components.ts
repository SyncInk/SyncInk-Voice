import { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { ENV } from '../../config/config';
import { EMOJIS } from './emojis';

export const getPanelButtons = () => {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('btn_load_settings')
      .setLabel('Load Settings')
      .setEmoji(EMOJIS.raw.settings)
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('btn_refresh_panel')
      .setLabel('Refresh')
      .setEmoji(EMOJIS.raw.checkyes)
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setLabel('Dashboard')
      .setURL(ENV.DASHBOARD_URL || 'https://syncink.site/dashboard/voice')
      .setStyle(ButtonStyle.Link),
  );

  return [row];
};

export const getPanelDropdowns = () => {
  const ts = Date.now();
  const settingsMenu = new StringSelectMenuBuilder()
    .setCustomId(`menu_settings_${ts}`)
    .setPlaceholder('Room Settings')
    .addOptions(
      { label: 'Name', description: 'Rename your voice channel', value: 'opt_rename', emoji: { id: '1517255773405577416', name: 'syncinkvoicename' } },
      { label: 'Limit', description: 'Set maximum member limit', value: 'opt_limit', emoji: { id: '1517255341698453554', name: 'syncinkvoicelimit' } },
      { label: 'Status', description: 'Update voice status message', value: 'opt_status', emoji: { id: '1517256854361870386', name: 'syncinkvoicestatus' } },
      { label: 'Game', description: 'Sync name to your active game', value: 'opt_game', emoji: { id: '1517253861897801918', name: 'syncinkvoicegame' } },
      { label: 'LFM', description: 'Broadcast a Looking For Members invite', value: 'opt_lfm', emoji: { id: '1517255135846203635', name: 'syncinkvoicelfm' } },
      { label: 'Bitrate', description: 'Adjust audio bitrate quality', value: 'opt_bitrate', emoji: { id: '1517253080716935332', name: 'syncinkvoicebitrate' } },
      { label: 'Region', description: 'Select voice server region', value: 'opt_region', emoji: { id: '1517256470230732840', name: 'syncinkvoiceregion' } },
      { label: 'Text', description: 'Open companion private text chat', value: 'opt_text', emoji: { id: '1517256986901614732', name: 'syncinkvoicetext' } },
      { label: 'NSFW', description: 'Toggle age-restricted channel flag', value: 'opt_nsfw', emoji: { id: '1517255998761337014', name: 'syncinkvoicensfw' } },
    );

  const usersMenu = new StringSelectMenuBuilder()
    .setCustomId(`menu_users_${ts}`)
    .setPlaceholder('Room Permissions')
    .addOptions(
      { label: 'Lock', description: 'Prevent new members from joining', value: 'opt_lock', emoji: { id: '1517255505490215212', name: 'syncinkvoicelock' } },
      { label: 'Unlock', description: 'Allow server members to join', value: 'opt_unlock', emoji: { id: '1517257209371820052', name: 'syncinkvoiceunlock' } },
      { label: 'Permit', description: 'Allow a specific member or role', value: 'opt_permit', emoji: { id: '1517256162968338633', name: 'syncinkvoicepermit' } },
      { label: 'Reject', description: 'Kick and block a member or role', value: 'opt_reject', emoji: { id: '1517256700221198447', name: 'syncinkvoicereject' } },
      { label: 'Invite', description: 'Send a direct join invite link', value: 'opt_invite', emoji: { id: '1517254877632266280', name: 'syncinkvoiceinvite' } },
      { label: 'Ghost', description: 'Hide channel from the server list', value: 'opt_hide', emoji: { id: '1517254528158666824', name: 'syncinkvoiceghost' } },
      { label: 'Unghost', description: 'Make channel visible to everyone', value: 'opt_unhide', emoji: { id: '1517254681083248761', name: 'syncinkvoiceunghost' } },
    );

  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(settingsMenu),
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(usersMenu),
  ];
};
