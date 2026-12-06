import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Globe,
  Headphones,
  Lock,
  Palette,
  Plus,
  Server,
  Settings,
  Shield,
  Sliders,
  ToggleLeft,
} from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { NAV_ACCESS, type PermLevel } from '../components/layout/Sidebar';
import { LiquidGlass, LiquidButton } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry } from '../api';

interface HomeProps {
  guildId?: string | null;
  guildName: string;
  botPresent?: boolean;
  permLevel: PermLevel;
  managedCount?: number;
}

const FEATURES = [
  {
    to: '/setup',
    title: 'Voice Setups',
    desc: 'Create join-to-create generators, naming templates, and room defaults.',
    icon: Settings,
    accent: 'blue' as const,
  },
  {
    to: '/server-toggles',
    title: 'Server Toggles',
    desc: 'Apply bulk feature policies across all temporary room setups.',
    icon: ToggleLeft,
    accent: 'cyan' as const,
  },
  {
    to: '/role-toggles',
    title: 'Role Overrides',
    desc: 'Allow, inherit, or restrict individual controls per Discord role.',
    icon: Sliders,
    accent: 'purple' as const,
  },
  {
    to: '/misc',
    title: 'Logging & LFM',
    desc: 'Route audit logs and customize Looking For Members embeds.',
    icon: Server,
    accent: 'emerald' as const,
  },
  {
    to: '/bot-profile',
    title: 'Bot Identity',
    desc: 'Set per-server nickname, bio, custom avatar, and server banner.',
    icon: Bot,
    accent: 'blue' as const,
  },
  {
    to: '/access',
    title: 'Dashboard Access',
    desc: 'Delegate control cleanly with tiered Discord role permissions.',
    icon: Shield,
    accent: 'amber' as const,
  },
  {
    to: '/global-profile',
    title: 'Global Profile',
    desc: 'Customize your personal room name, user limit, and audio bitrate.',
    icon: Globe,
    accent: 'cyan' as const,
  },
  {
    to: '/interface',
    title: 'Interface & Glass',
    desc: 'Tune dashboard theme, compact spacing, and optical animations.',
    icon: Palette,
    accent: 'purple' as const,
  },
];

export default function Home({
  guildId,
  guildName,
  botPresent = false,
  permLevel,
  managedCount = 0,
}: HomeProps) {
  const [activeRooms, setActiveRooms] = useState<number | null>(null);
  const [setupCount, setSetupCount] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    if (!guildId) {
      setActiveRooms(null);
      setSetupCount(null);
      return;
    }

    Promise.all([
      fetchJsonWithRetry<{ activeRooms?: number }>(`/api/guilds/${guildId}/settings`),
      fetchJsonWithRetry<{ setups?: unknown[] }>(`/api/guilds/${guildId}/setups`),
    ])
      .then(([settingsRes, setupsRes]) => {
        if (!mounted) return;
        if (settingsRes.ok && typeof settingsRes.data?.activeRooms === 'number') {
          setActiveRooms(settingsRes.data.activeRooms);
        }
        if (setupsRes.ok && Array.isArray(setupsRes.data?.setups)) {
          setSetupCount(setupsRes.data.setups.length);
        }
      })
      .catch(() => {
        // Leave null cleanly if guild lacks admin read access
      });

    return () => {
      mounted = false;
    };
  }, [guildId]);

  return (
    <div className="page-content">
      <InfoBanner message="Need setup help or custom troubleshooting? Join our" />

      {/* Hero Obsidian Glass Panel */}
      <LiquidGlass
        variant="elevated"
        accent="blue"
        style={{ padding: '26px', marginBottom: 22 }}
      >
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <div style={{ maxWidth: 620 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <span className={`status-pill ${botPresent ? 'status-pill-emerald' : 'status-pill-amber'}`}>
                <span className={`status-dot ${botPresent ? 'status-dot-live' : ''}`} />
                <span>{botPresent ? 'Bot Active in Server' : 'Invite Required'}</span>
              </span>
              <span className="status-pill status-pill-blue">
                <Shield size={12} />
                <span>{permLevel} Access</span>
              </span>
            </div>

            <h1 className="page-title" style={{ fontSize: 26 }}>
              Managing {guildName}
            </h1>
            <p className="page-subtitle" style={{ marginTop: 6 }}>
              Zero-latency join-to-create voice rooms, automatic cleanup when empty, and real-time
              dashboard control synced straight to Discord.
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {NAV_ACCESS['/setup']?.[permLevel] && (
              <LiquidButton to="/setup" tone="primary">
                <Settings size={14} />
                <span>Manage Setups</span>
              </LiquidButton>
            )}
            {!botPresent && (
              <LiquidButton to="/invite" tone="cyan">
                <Plus size={14} />
                <span>Invite Bot</span>
              </LiquidButton>
            )}
            <LiquidButton to="/guide" tone="glass">
              <span>Setup Guide</span>
              <ArrowRight size={14} />
            </LiquidButton>
          </div>
        </div>
      </LiquidGlass>

      {/* Live Telemetry Row */}
      <div className="grid-3" style={{ marginBottom: 24 }}>
        <div className="card liquid-glass liquid-glass-surface">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Voice Hubs Configured</span>
            <Headphones size={16} style={{ color: '#818cf8' }} />
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-strong)' }}>
            {setupCount === null ? '—' : setupCount}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 4 }}>
            Join-to-create generators in {guildName}
          </div>
        </div>

        <div className="card liquid-glass liquid-glass-surface">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Active Temp Rooms</span>
            <Activity size={16} style={{ color: '#34d399' }} />
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-strong)' }}>
            {activeRooms === null ? '—' : activeRooms}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 4 }}>
            Currently live in this server
          </div>
        </div>

        <div className="card liquid-glass liquid-glass-surface">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Manageable Servers</span>
            <Server size={16} style={{ color: '#22d3ee' }} />
          </div>
          <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-strong)' }}>
            {managedCount}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 4 }}>
            Synced via Discord OAuth2
          </div>
        </div>
      </div>

      {/* Feature Matrix */}
      <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)' }}>Control Modules</h2>
        <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
          Instant sync
        </span>
      </div>

      <div className="grid-2">
        {FEATURES.map((feat) => {
          const Icon = feat.icon;
          const allowed = NAV_ACCESS[feat.to]?.[permLevel] ?? false;

          const cardInner = (
            <LiquidGlass
              variant="surface"
              accent={feat.accent}
              className={allowed ? 'card card-interactive' : 'card'}
              style={{
                opacity: allowed ? 1 : 0.52,
                height: '100%',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
              }}
            >
              <div
                className="liquid-glass liquid-glass-subtle rounded-xl"
                style={{
                  width: 42,
                  height: 42,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  color: '#a5b4fc',
                }}
              >
                <Icon size={19} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                    {feat.title}
                  </span>
                  {allowed ? (
                    <ArrowRight size={14} style={{ color: 'var(--text-dim)' }} />
                  ) : (
                    <Lock size={13} style={{ color: 'var(--text-dim)' }} />
                  )}
                </div>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
                  {feat.desc}
                </p>
              </div>
            </LiquidGlass>
          );

          return allowed ? (
            <Link key={feat.to} to={feat.to} style={{ display: 'block' }}>
              {cardInner}
            </Link>
          ) : (
            <div key={feat.to} title={`Requires elevated permissions (${permLevel})`}>
              {cardInner}
            </div>
          );
        })}
      </div>
    </div>
  );
}
