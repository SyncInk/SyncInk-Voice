import { Client, Collection, GatewayIntentBits, Partials } from 'discord.js';
import { ENV } from '../config/config';
import { handleVoiceStateUpdate } from './events/voiceStateUpdate';
import { handleInteractionCreate } from './events/interactionCreate';
import { handleGuildCreate } from './events/guildCreate';
import { handleReady } from './events/ready';
import { handleMessageDelete } from './events/messageDelete';

export interface BotTelemetryEvent {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  component: 'discord' | 'database' | 'system';
  title: string;
  detail: string;
}

export class SyncinkBot extends Client {
  public commands: Collection<string, any>;
  public readonly startedAt: number;
  public lastDisconnectAt: number | null = null;
  public lastError: string | null = null;
  public recentEvents: BotTelemetryEvent[] = [];

  constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers,
      ],
      partials: [Partials.Message, Partials.Channel],
    });
    this.commands = new Collection();
    this.startedAt = Date.now();
    this.recordEvent('info', 'system', 'Bot Process Initialized', 'Bootstrapping Discord Gateway client');
  }

  public recordEvent(
    severity: BotTelemetryEvent['severity'],
    component: BotTelemetryEvent['component'],
    title: string,
    detail: string,
  ) {
    this.recentEvents.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      severity,
      component,
      title,
      detail,
    });
    if (this.recentEvents.length > 25) {
      this.recentEvents.length = 25;
    }
  }

  public async start() {
    this.on('error', (error) => {
      console.error('[Discord Error]', error);
      this.lastError = error?.message || 'Discord client error';
      this.recordEvent('critical', 'discord', 'Discord Client Error', this.lastError);
    });

    this.on('warn', (warning) => {
      console.warn('[Discord Warning]', warning);
      this.recordEvent('warning', 'discord', 'Discord Client Warning', warning);
    });

    this.on('shardError', (error, shardId) => {
      console.error(`[Discord Shard ${shardId} Error]`, error);
      this.lastError = error?.message || `Shard ${shardId} connection error`;
      this.recordEvent('critical', 'discord', `Shard ${shardId} Error`, this.lastError);
    });

    this.on('shardDisconnect', (event, shardId) => {
      console.warn(`[Discord Shard ${shardId}] Disconnected (code: ${event.code}). Auto-reconnecting...`);
      this.lastDisconnectAt = Date.now();
      this.recordEvent(
        'critical',
        'discord',
        `Shard ${shardId} Disconnected`,
        `Gateway closed with code ${event.code}. Reconnect pending.`,
      );
    });

    this.on('shardReconnecting', (shardId) => {
      console.log(`[Discord Shard ${shardId}] Reconnecting...`);
      this.recordEvent(
        'warning',
        'discord',
        `Shard ${shardId} Reconnecting`,
        'Attempting to re-establish Discord WebSocket session.',
      );
    });

    this.on('shardResume', (shardId, replayedEvents) => {
      console.log(`[Discord Shard ${shardId}] Resumed successfully (${replayedEvents} events replayed).`);
      this.lastError = null;
      this.recordEvent(
        'info',
        'discord',
        `Shard ${shardId} Resumed`,
        `Session restored cleanly (${replayedEvents} events replayed).`,
      );
    });

    this.once('clientReady', () => {
      this.lastError = null;
      this.recordEvent(
        'info',
        'discord',
        'Discord Gateway Ready',
        `Connected across ${this.guilds.cache.size} servers (${Math.round(this.ws.ping)}ms WS ping).`,
      );
      handleReady(this);
    });

    this.on('voiceStateUpdate', (oldState, newState) => handleVoiceStateUpdate(this, oldState, newState));
    this.on('interactionCreate', (interaction) => handleInteractionCreate(this, interaction));
    this.on('guildCreate', (guild) => handleGuildCreate(this, guild));
    this.on('messageDelete', (message) => handleMessageDelete(message));

    await this.login(ENV.TOKEN);
  }
}
