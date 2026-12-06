import { useCallback, useEffect, useState } from 'react';
import { resolveApiUrl } from '../api';

export type ComponentHealthState = 'checking' | 'operational' | 'degraded' | 'down';

export interface BotTelemetryEvent {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical';
  component: 'discord' | 'database' | 'system' | 'network';
  title: string;
  detail: string;
}

export interface ServerHealthSample {
  timestamp: string;
  status: 'operational' | 'degraded' | 'outage';
  botReady: boolean;
  dbConnected: boolean;
  wsPingMs: number | null;
  dbPingMs: number | null;
}

export interface ApiHealthPayload {
  ok?: boolean;
  status?: 'operational' | 'degraded' | 'outage';
  uptime?: number;
  timestamp?: string;
  api?: {
    status: 'operational' | 'degraded' | 'down';
    uptimeSeconds: number;
    startedAt: string;
  };
  bot?: {
    status: 'operational' | 'degraded' | 'down';
    ready: boolean;
    wsStatus: number;
    wsLabel: string;
    pingMs: number | null;
    guilds: number;
    uptimeSeconds: number;
    tag: string | null;
    lastDisconnectAt: string | null;
    lastError: string | null;
  };
  database?: {
    status: 'operational' | 'degraded' | 'down';
    connected: boolean;
    readyState: number;
    stateLabel: string;
    pingMs: number | null;
    error: string | null;
  };
  rooms?: {
    activeCount: number | null;
  };
  events?: BotTelemetryEvent[];
  history?: ServerHealthSample[];
}

export interface ProbeRecord {
  id: string;
  timestamp: string;
  overall: 'operational' | 'degraded' | 'outage';
  apiReachable: boolean;
  browserOnline: boolean;
  rttMs: number | null;
  botStatus: ComponentHealthState;
  dbStatus: ComponentHealthState;
  wsPingMs: number | null;
  dbPingMs: number | null;
  note: string;
}

export interface MonitorSnapshot {
  checking: boolean;
  overall: 'checking' | 'operational' | 'degraded' | 'outage';
  headline: string;
  detail: string;
  browserOnline: boolean;
  apiReachable: boolean;
  networkError: string | null;
  rttMs: number | null;
  lastCheckedAt: string | null;
  payload: ApiHealthPayload | null;
  probes: ProbeRecord[];
  localEvents: BotTelemetryEvent[];
}

const MAX_LOCAL_PROBES = 60;
const MAX_LOCAL_EVENTS = 25;

let sharedState: MonitorSnapshot = {
  checking: true,
  overall: 'checking',
  headline: 'Verifying live telemetry...',
  detail: 'Probing API server, Discord gateway, and database cluster.',
  browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  apiReachable: true,
  networkError: null,
  rttMs: null,
  lastCheckedAt: null,
  payload: null,
  probes: [],
  localEvents: [],
};

const listeners = new Set<(s: MonitorSnapshot) => void>();
let inFlightCheck: Promise<void> | null = null;
let pollTimer: number | null = null;
let subscriberCount = 0;

function publish(next: MonitorSnapshot) {
  sharedState = next;
  listeners.forEach((fn) => fn(next));
}

function appendLocalEvent(
  list: BotTelemetryEvent[],
  severity: BotTelemetryEvent['severity'],
  component: BotTelemetryEvent['component'],
  title: string,
  detail: string,
): BotTelemetryEvent[] {
  const top = list[0];
  if (top && top.title === title && top.detail === detail) {
    return list;
  }
  const next = [
    {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      severity,
      component,
      title,
      detail,
    },
    ...list,
  ];
  return next.slice(0, MAX_LOCAL_EVENTS);
}

export async function runLiveHealthCheck(): Promise<void> {
  if (inFlightCheck) return inFlightCheck;

  inFlightCheck = (async () => {
    const nowIso = new Date().toISOString();
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

    publish({ ...sharedState, checking: true, browserOnline: online });

    if (!online) {
      const errMsg = 'Browser reports offline — local internet connection unavailable.';
      const probe: ProbeRecord = {
        id: `p-${Date.now()}`,
        timestamp: nowIso,
        overall: 'outage',
        apiReachable: false,
        browserOnline: false,
        rttMs: null,
        botStatus: 'down',
        dbStatus: 'down',
        wsPingMs: null,
        dbPingMs: null,
        note: errMsg,
      };
      publish({
        ...sharedState,
        checking: false,
        overall: 'outage',
        headline: 'Network Connection Lost',
        detail: errMsg,
        browserOnline: false,
        apiReachable: false,
        networkError: errMsg,
        rttMs: null,
        lastCheckedAt: nowIso,
        probes: [...sharedState.probes, probe].slice(-MAX_LOCAL_PROBES),
        localEvents: appendLocalEvent(
          sharedState.localEvents,
          'critical',
          'network',
          'Browser Network Offline',
          errMsg,
        ),
      });
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    const started = performance.now();

    try {
      const res = await fetch(resolveApiUrl('/api/health'), {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      window.clearTimeout(timeoutId);
      const rttMs = Math.max(1, Math.round(performance.now() - started));

      if (!res.ok) {
        throw new Error(`API returned HTTP ${res.status} (${res.statusText || 'Error'})`);
      }

      const data = (await res.json()) as ApiHealthPayload;

      const botState: ComponentHealthState =
        data.bot?.status === 'down' || data.bot?.ready === false
          ? data.bot?.status === 'degraded'
            ? 'degraded'
            : 'down'
          : data.bot?.status === 'degraded'
            ? 'degraded'
            : data.bot?.ready
              ? 'operational'
              : data.ok === false
                ? 'down'
                : 'operational';

      const dbState: ComponentHealthState =
        data.database?.status ??
        (data.database?.connected === false ? 'down' : 'operational');

      let overall: 'operational' | 'degraded' | 'outage' = 'operational';
      let headline = 'All Systems Operational';
      let detail = `Discord bot connected (${data.bot?.guilds ?? 0} servers), MongoDB online, API responding in ${rttMs}ms.`;

      if (botState === 'down' && dbState === 'down') {
        overall = 'outage';
        headline = 'Bot & Database Disconnected';
        detail = 'Discord bot client and MongoDB database are currently offline.';
      } else if (botState === 'down') {
        overall = 'outage';
        headline = 'Discord Voice Bot Offline';
        detail = data.bot?.lastError
          ? `Bot disconnected: ${data.bot.lastError}`
          : `Gateway state is ${data.bot?.wsLabel || 'DISCONNECTED'} (not ready).`;
      } else if (dbState === 'down') {
        overall = 'outage';
        headline = 'Database Disconnected';
        detail = data.database?.error || `MongoDB state is ${data.database?.stateLabel || 'DISCONNECTED'}.`;
      } else if (data.status === 'degraded' || botState === 'degraded' || dbState === 'degraded') {
        overall = 'degraded';
        headline = 'Degraded Performance Detected';
        detail = `Elevated latency or gateway reconnect in progress (WS: ${data.bot?.wsLabel || 'UNKNOWN'}).`;
      }

      const probe: ProbeRecord = {
        id: `p-${Date.now()}`,
        timestamp: data.timestamp || nowIso,
        overall,
        apiReachable: true,
        browserOnline: true,
        rttMs,
        botStatus: botState,
        dbStatus: dbState,
        wsPingMs: data.bot?.pingMs ?? null,
        dbPingMs: data.database?.pingMs ?? null,
        note: headline,
      };

      const prevOverall = sharedState.overall;
      let nextEvents = sharedState.localEvents;
      if (prevOverall === 'outage' && overall === 'operational') {
        nextEvents = appendLocalEvent(
          nextEvents,
          'info',
          'network',
          'Connectivity Restored',
          `Live API probe recovered cleanly (${rttMs}ms RTT).`,
        );
      } else if (overall === 'outage' && prevOverall !== 'outage') {
        nextEvents = appendLocalEvent(nextEvents, 'critical', 'system', headline, detail);
      }

      publish({
        checking: false,
        overall,
        headline,
        detail,
        browserOnline: true,
        apiReachable: true,
        networkError: null,
        rttMs,
        lastCheckedAt: nowIso,
        payload: data,
        probes: [...sharedState.probes, probe].slice(-MAX_LOCAL_PROBES),
        localEvents: nextEvents,
      });
    } catch (err: unknown) {
      window.clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const msg = isAbort
        ? 'Health check timed out after 5 seconds — server or network unresponsive.'
        : err instanceof Error
          ? err.message
          : 'Network request failed while reaching SyncInk Voice API.';

      const probe: ProbeRecord = {
        id: `p-${Date.now()}`,
        timestamp: nowIso,
        overall: 'outage',
        apiReachable: false,
        browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        rttMs: null,
        botStatus: 'down',
        dbStatus: 'down',
        wsPingMs: null,
        dbPingMs: null,
        note: msg,
      };

      publish({
        ...sharedState,
        checking: false,
        overall: 'outage',
        headline: 'Backend API / Network Unreachable',
        detail: msg,
        browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        apiReachable: false,
        networkError: msg,
        rttMs: null,
        lastCheckedAt: nowIso,
        probes: [...sharedState.probes, probe].slice(-MAX_LOCAL_PROBES),
        localEvents: appendLocalEvent(sharedState.localEvents, 'critical', 'network', 'API Probe Failed', msg),
      });
    } finally {
      inFlightCheck = null;
    }
  })();

  return inFlightCheck;
}

export function useHealthMonitor(pollMs = 15000) {
  const [snapshot, setSnapshot] = useState<MonitorSnapshot>(sharedState);

  const refreshNow = useCallback(() => {
    void runLiveHealthCheck();
  }, []);

  useEffect(() => {
    listeners.add(setSnapshot);
    subscriberCount++;

    if (!pollTimer || sharedState.lastCheckedAt === null) {
      void runLiveHealthCheck();
    }

    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
    }
    pollTimer = window.setInterval(() => {
      void runLiveHealthCheck();
    }, pollMs);

    const onOnline = () => void runLiveHealthCheck();
    const onOffline = () => void runLiveHealthCheck();
    const onVisibility = () => {
      if (!document.hidden) void runLiveHealthCheck();
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      listeners.delete(setSnapshot);
      subscriberCount = Math.max(0, subscriberCount - 1);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
      if (subscriberCount === 0 && pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };
  }, [pollMs]);

  return { ...snapshot, refreshNow };
}
