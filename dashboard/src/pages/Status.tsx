import { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  RefreshCw,
  Server,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';
import {
  useHealthMonitor,
  type BotTelemetryEvent,
  type ComponentHealthState,
} from '../hooks/useHealthMonitor';

function formatDuration(totalSec?: number | null): string {
  if (typeof totalSec !== 'number' || totalSec <= 0) return '0s';
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatClock(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

function statusPillClass(state: ComponentHealthState): string {
  if (state === 'operational') return 'status-pill-emerald';
  if (state === 'degraded' || state === 'checking') return 'status-pill-amber';
  return 'status-pill-danger';
}

function statusLabel(state: ComponentHealthState): string {
  if (state === 'operational') return 'Operational';
  if (state === 'degraded') return 'Degraded';
  if (state === 'checking') return 'Checking';
  return 'Down';
}

export default function Status() {
  const {
    checking,
    overall,
    headline,
    detail,
    browserOnline,
    apiReachable,
    networkError,
    rttMs,
    lastCheckedAt,
    payload,
    probes,
    localEvents,
    refreshNow,
  } = useHealthMonitor(10000);

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const botState: ComponentHealthState = !apiReachable
    ? 'down'
    : payload?.bot?.status ?? (payload?.bot?.ready ? 'operational' : 'down');

  const dbState: ComponentHealthState = !apiReachable
    ? 'down'
    : payload?.database?.status ?? (payload?.database?.connected ? 'operational' : 'down');

  const apiState: ComponentHealthState = !browserOnline
    ? 'down'
    : !apiReachable
      ? 'down'
      : checking && !payload
        ? 'checking'
        : rttMs !== null && rttMs > 900
          ? 'degraded'
          : 'operational';

  const networkState: ComponentHealthState = !browserOnline
    ? 'down'
    : !apiReachable
      ? 'down'
      : 'operational';

  // Combine genuine server-recorded rolling samples and local live probe history
  const timelineSamples = useMemo(() => {
    const serverHist = payload?.history ?? [];
    if (probes.length === 0 && serverHist.length === 0) return [];

    // Use live probe checks once user has polled, or server telemetry samples on first load
    const combined = [
      ...serverHist.map((s, idx) => ({
        id: `srv-${idx}-${s.timestamp}`,
        timestamp: s.timestamp,
        overall: s.status,
        label: s.status === 'operational' ? 'Operational' : s.status === 'degraded' ? 'Degraded' : 'Outage',
        wsPingMs: s.wsPingMs,
        dbPingMs: s.dbPingMs,
        rttMs: null as number | null,
        source: 'Server Heartbeat',
      })),
      ...probes.map((p) => ({
        id: p.id,
        timestamp: p.timestamp,
        overall: p.overall,
        label: p.note,
        wsPingMs: p.wsPingMs,
        dbPingMs: p.dbPingMs,
        rttMs: p.rttMs,
        source: 'Live Browser Probe',
      })),
    ];

    return combined.slice(-60);
  }, [payload?.history, probes]);

  const combinedEvents = useMemo<BotTelemetryEvent[]>(() => {
    const srv = payload?.events ?? [];
    const merged = [...localEvents, ...srv];
    merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return merged.slice(0, 20);
  }, [localEvents, payload?.events]);

  const inspectedSample =
    selectedIdx !== null && timelineSamples[selectedIdx]
      ? timelineSamples[selectedIdx]
      : timelineSamples[timelineSamples.length - 1] ?? null;

  const accentTone =
    overall === 'outage' ? 'red' : overall === 'degraded' || overall === 'checking' ? 'amber' : 'emerald';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Live Status Hero Banner */}
      <LiquidGlass
        variant="elevated"
        accent={accentTone}
        className="status-banner"
        style={{ padding: '28px 26px' }}
      >
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, maxWidth: 680 }}>
            <div
              className="liquid-glass liquid-glass-subtle rounded-2xl"
              style={{
                width: 50,
                height: 50,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color:
                  overall === 'outage'
                    ? '#f87171'
                    : overall === 'degraded' || overall === 'checking'
                      ? '#fbbf24'
                      : '#34d399',
              }}
            >
              {overall === 'outage' ? (
                !browserOnline || !apiReachable ? (
                  <WifiOff size={24} />
                ) : (
                  <AlertOctagon size={24} />
                )
              ) : overall === 'degraded' ? (
                <AlertTriangle size={24} />
              ) : overall === 'checking' ? (
                <Activity size={24} />
              ) : (
                <CheckCircle2 size={24} />
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                <span
                  className={`status-pill ${
                    overall === 'outage'
                      ? 'status-pill-danger'
                      : overall === 'degraded' || overall === 'checking'
                        ? 'status-pill-amber'
                        : 'status-pill-emerald'
                  }`}
                >
                  <span className={`status-dot ${overall === 'operational' ? 'status-dot-live' : ''}`} />
                  <span>LIVE TELEMETRY · AUTO-POLL 10s</span>
                </span>
                {rttMs !== null && apiReachable && (
                  <span className="status-pill status-pill-cyan tabular-nums">
                    API RTT: {rttMs}ms
                  </span>
                )}
              </div>

              <h1 className="page-title" style={{ fontSize: 24 }}>
                {headline}
              </h1>
              <p className="page-subtitle" style={{ marginTop: 4 }}>
                {detail}
              </p>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: 6 }}>
                Last verified: {formatClock(lastCheckedAt)}
              </div>
            </div>
          </div>

          <LiquidButton tone="glass" className="btn-sm" onClick={refreshNow} disabled={checking}>
            <RefreshCw size={13} className={checking ? 'lg-spin' : ''} />
            <span>{checking ? 'Probing...' : 'Run Live Check'}</span>
          </LiquidButton>
        </div>
      </LiquidGlass>

      {/* Network Error Callout when unreachable */}
      {networkError && (
        <div
          className="liquid-glass liquid-glass-surface rounded-2xl"
          style={{
            padding: '14px 18px',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.22)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            color: '#fecaca',
            fontSize: 13,
          }}
        >
          <WifiOff size={18} style={{ color: '#f87171', flexShrink: 0 }} />
          <div>
            <strong>Immediate Connectivity Alert:</strong> {networkError}
          </div>
        </div>
      )}

      {/* 4 Live Component Diagnostic Cards */}
      <div className="grid-2">
        {/* 1. Discord Voice Bot */}
        <LiquidGlass variant="surface" accent={botState === 'down' ? 'red' : 'blue'} className="card">
          <div style={{ position: 'relative', zIndex: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Server size={18} style={{ color: '#818cf8' }} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                    Discord Voice Bot &amp; Gateway
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {payload?.bot?.tag || 'SyncinkBot WebSocket Client'}
                  </div>
                </div>
              </div>
              <span className={`status-pill ${statusPillClass(botState)}`}>{statusLabel(botState)}</span>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>GATEWAY PING</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable
                    ? 'Unreachable'
                    : payload?.bot?.pingMs !== null && payload?.bot?.pingMs !== undefined
                      ? `${payload.bot.pingMs} ms`
                      : 'Disconnected'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>WS STATE</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? 'UNKNOWN' : payload?.bot?.wsLabel || 'UNKNOWN'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>CONNECTED GUILDS</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? '—' : payload?.bot?.guilds ?? '—'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>BOT UPTIME</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? '—' : formatDuration(payload?.bot?.uptimeSeconds)}
                </div>
              </div>
            </div>
          </div>
        </LiquidGlass>

        {/* 2. MongoDB Database */}
        <LiquidGlass variant="surface" accent={dbState === 'down' ? 'red' : 'emerald'} className="card">
          <div style={{ position: 'relative', zIndex: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Database size={18} style={{ color: '#34d399' }} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                    MongoDB Persistence Cluster
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Live admin ping &amp; active temporary channel state
                  </div>
                </div>
              </div>
              <span className={`status-pill ${statusPillClass(dbState)}`}>{statusLabel(dbState)}</span>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>MEASURED DB PING</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable
                    ? 'Unreachable'
                    : payload?.database?.pingMs !== null && payload?.database?.pingMs !== undefined
                      ? `${payload.database.pingMs} ms`
                      : 'Failed'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>DRIVER STATE</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? 'UNKNOWN' : payload?.database?.stateLabel || 'UNKNOWN'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>LIVE TEMP ROOMS</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? '—' : payload?.rooms?.activeCount ?? 'Unavailable'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>HEALTH CHECK</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: payload?.database?.error ? '#fca5a5' : '#6ee7b7', marginTop: 2 }}>
                  {payload?.database?.error ? payload.database.error : 'Ping OK'}
                </div>
              </div>
            </div>
          </div>
        </LiquidGlass>

        {/* 3. REST API & OAuth */}
        <LiquidGlass variant="surface" accent={apiState === 'down' ? 'red' : 'cyan'} className="card">
          <div style={{ position: 'relative', zIndex: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Wifi size={18} style={{ color: '#22d3ee' }} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                    REST API &amp; OAuth2 Endpoint
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Direct browser-to-backend HTTP latency &amp; process uptime
                  </div>
                </div>
              </div>
              <span className={`status-pill ${statusPillClass(apiState)}`}>{statusLabel(apiState)}</span>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>HTTP ROUND-TRIP</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {rttMs !== null ? `${rttMs} ms` : 'Timeout / Failed'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>PROCESS UPTIME</div>
                <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                  {!apiReachable ? '—' : formatDuration(payload?.api?.uptimeSeconds)}
                </div>
              </div>
            </div>
          </div>
        </LiquidGlass>

        {/* 4. Network & Browser Transport */}
        <LiquidGlass variant="surface" accent={networkState === 'down' ? 'red' : 'purple'} className="card">
          <div style={{ position: 'relative', zIndex: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Globe size={18} style={{ color: '#a78bfa' }} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                    Browser Network &amp; Origin Route
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Live local client internet status and endpoint reachability
                  </div>
                </div>
              </div>
              <span className={`status-pill ${statusPillClass(networkState)}`}>
                {browserOnline ? (apiReachable ? 'Connected' : 'Route Down') : 'Offline'}
              </span>
            </div>

            <div className="grid-2" style={{ gap: 8 }}>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>BROWSER LINK</div>
                <div style={{ fontSize: 14, fontWeight: 600, color: browserOnline ? '#6ee7b7' : '#fca5a5', marginTop: 2 }}>
                  {browserOnline ? 'Online' : 'Offline'}
                </div>
              </div>
              <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>ORIGIN HOST</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {typeof window !== 'undefined' ? window.location.host : 'syncink.site'}
                </div>
              </div>
            </div>
          </div>
        </LiquidGlass>
      </div>

      {/* Live Verified Probe History Strip (Only Real Observations) */}
      <div className="card liquid-glass liquid-glass-surface">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 14,
          }}
        >
          <div className="section-label">
            <Activity size={16} style={{ color: '#22d3ee' }} />
            <span>Live Observed Probe History ({timelineSamples.length} verified checks)</span>
          </div>
          {inspectedSample && (
            <span className="status-pill tabular-nums">
              {formatClock(inspectedSample.timestamp)} · {inspectedSample.label}
              {inspectedSample.rttMs !== null ? ` · ${inspectedSample.rttMs}ms RTT` : ''}
            </span>
          )}
        </div>

        {timelineSamples.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
            Collecting live checks...
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.max(12, timelineSamples.length)}, minmax(0, 1fr))`,
              gap: 3,
              height: 30,
              alignItems: 'stretch',
            }}
            role="list"
            aria-label="Live observed health probe history"
          >
            {timelineSamples.map((s, idx) => {
              const barColor =
                s.overall === 'outage'
                  ? '#ef4444'
                  : s.overall === 'degraded'
                    ? '#f59e0b'
                    : 'rgba(16, 185, 129, 0.85)';
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`${formatClock(s.timestamp)}: ${s.label}`}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => setSelectedIdx(idx)}
                  className="uptime-bar"
                  style={{
                    background: barColor,
                    outline: selectedIdx === idx ? '2px solid #ffffff' : 'none',
                  }}
                />
              );
            })}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 10,
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-dim)',
          }}
        >
          <span>{timelineSamples[0] ? formatClock(timelineSamples[0].timestamp) : 'Start'}</span>
          <span>Tap or hover any check to inspect real measured metrics</span>
          <span>Latest</span>
        </div>
      </div>

      {/* Real Event Log */}
      <div className="card liquid-glass liquid-glass-surface">
        <div className="section-label" style={{ marginBottom: 12 }}>
          <ShieldCheck size={16} style={{ color: '#818cf8' }} />
          <span>Genuine Gateway &amp; Network Events</span>
        </div>

        {combinedEvents.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            No gateway errors or disconnects observed yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {combinedEvents.map((ev) => {
              const sevClass =
                ev.severity === 'critical'
                  ? 'status-pill-danger'
                  : ev.severity === 'warning'
                    ? 'status-pill-amber'
                    : 'status-pill-emerald';
              return (
                <div
                  key={ev.id}
                  className="liquid-glass liquid-glass-subtle rounded-xl"
                  style={{
                    padding: '11px 14px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={`status-pill ${sevClass}`} style={{ padding: '2px 8px', fontSize: 10 }}>
                        {ev.component.toUpperCase()}
                      </span>
                      <strong style={{ fontSize: 13.5, color: 'var(--text-strong)' }}>{ev.title}</strong>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>{ev.detail}</div>
                  </div>
                  <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                    {formatClock(ev.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
