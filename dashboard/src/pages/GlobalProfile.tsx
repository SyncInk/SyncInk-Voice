import { useEffect, useState } from 'react';
import { Headphones, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Props {
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

interface GlobalSettingsState {
  defaultName: string;
  defaultLimit: number;
  defaultBitrate: number;
}

const DEFAULTS: GlobalSettingsState = {
  defaultName: "{user}'s Room",
  defaultLimit: 0,
  defaultBitrate: 64,
};

export default function GlobalProfile({ addToast }: Props) {
  const [saved, setSaved] = useState<GlobalSettingsState>(DEFAULTS);
  const [state, setState] = useState<GlobalSettingsState>(DEFAULTS);
  const [stats, setStats] = useState({ managedGuilds: 0, activeRoomsOwned: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const hasChanges = JSON.stringify(saved) !== JSON.stringify(state);

  useEffect(() => {
    let mounted = true;
    fetchJsonWithRetry<{
      settings?: { defaultName?: string; defaultLimit?: number | null; defaultBitrate?: number | null };
      overview?: { managedGuilds?: number; activeRoomsOwned?: number };
    }>('/api/users/me')
      .then(({ ok, data }) => {
        if (!mounted || !ok || !data) return;
        const next: GlobalSettingsState = {
          defaultName: data.settings?.defaultName || "{user}'s Room",
          defaultLimit: data.settings?.defaultLimit ?? 0,
          defaultBitrate: data.settings?.defaultBitrate ?? 64,
        };
        setSaved(next);
        setState(next);
        setStats({
          managedGuilds: data.overview?.managedGuilds ?? 0,
          activeRoomsOwned: data.overview?.activeRoomsOwned ?? 0,
        });
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        defaultName: state.defaultName.trim(),
        defaultLimit: state.defaultLimit === 0 ? null : state.defaultLimit,
        defaultBitrate: state.defaultBitrate,
      };
      const res = await fetchJsonWithRetry<{
        success?: boolean;
        error?: string;
        settings?: { defaultName?: string; defaultLimit?: number | null; defaultBitrate?: number | null };
      }>('/api/users/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(res.data?.error || 'Failed to save personal defaults');
      }
      const next: GlobalSettingsState = {
        defaultName: res.data?.settings?.defaultName || state.defaultName,
        defaultLimit: res.data?.settings?.defaultLimit ?? 0,
        defaultBitrate: res.data?.settings?.defaultBitrate ?? state.defaultBitrate,
      };
      setSaved(next);
      setState(next);
      addToast('success', 'Global profile saved across all SyncInk servers!');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save global profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="page-content">
      <InfoBanner message="Your global defaults follow your Discord account everywhere. Questions? Ask in our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Global Profile</h1>
          <p className="page-subtitle">
            Personal temporary channel preferences applied whenever you join any generator hub
          </p>
        </div>
        <LiquidButton tone="glass" className="btn-sm" onClick={() => setState(DEFAULTS)}>
          <RotateCcw size={13} />
          <span>Reset Defaults</span>
        </LiquidButton>
      </div>

      {/* Live Preview Banner */}
      <LiquidGlass variant="elevated" accent="cyan" style={{ padding: '20px 22px', marginBottom: 18 }}>
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="liquid-glass liquid-glass-subtle rounded-xl"
              style={{ width: 42, height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22d3ee' }}
            >
              <Headphones size={20} />
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                LIVE CHANNEL PREVIEW
              </div>
              <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)', marginTop: 2 }}>
                {(state.defaultName || "{user}'s Room").replace('{user}', 'Member')}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <span className="status-pill status-pill-cyan">
              Limit: {state.defaultLimit === 0 ? 'Unlimited' : state.defaultLimit}
            </span>
            <span className="status-pill status-pill-blue">
              Bitrate: {state.defaultBitrate} kbps
            </span>
            <span className="status-pill">
              Active Owned: {stats.activeRoomsOwned} · Servers: {stats.managedGuilds}
            </span>
          </div>
        </div>
      </LiquidGlass>

      <div className="card liquid-glass liquid-glass-surface">
        {/* Default Name */}
        <div className="section-block">
          <div className="section-label">
            <Sparkles size={15} style={{ color: '#818cf8' }} />
            <span>Default Channel Name</span>
          </div>
          <p className="section-desc" style={{ marginBottom: 12 }}>
            Automatically overrides your temporary room name when spawned. Supports{' '}
            <code>{'{user}'}</code>, <code>{'{username}'}</code>, and <code>{'{displayname}'}</code>.
          </p>
          <div className="input-with-counter">
            <input
              className="input-field"
              style={{ paddingRight: 64 }}
              maxLength={80}
              value={state.defaultName}
              onChange={(e) => setState((s) => ({ ...s, defaultName: e.target.value }))}
              placeholder="{user}'s Room"
            />
            <span className="input-counter">{state.defaultName.length}/80</span>
          </div>
        </div>

        {/* User Limit */}
        <div className="section-block">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="section-label">Default User Limit</div>
              <p className="section-desc">Maximum members allowed in rooms you create (0 = unlimited).</p>
            </div>
            <span className="status-pill status-pill-blue tabular-nums">
              {state.defaultLimit === 0 ? 'Unlimited' : `${state.defaultLimit} users`}
            </span>
          </div>
          <div style={{ marginTop: 14 }}>
            <input
              type="range"
              className="range-input"
              min={0}
              max={99}
              value={state.defaultLimit}
              onChange={(e) => setState((s) => ({ ...s, defaultLimit: Number(e.target.value) }))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: 6 }}>
              <span>Unlimited (0)</span>
              <span>25</span>
              <span>50</span>
              <span>99 max</span>
            </div>
          </div>
        </div>

        {/* Audio Bitrate */}
        <div className="section-block">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="section-label">
                <Volume2 size={15} style={{ color: '#22d3ee' }} />
                <span>Default Audio Bitrate</span>
              </div>
              <p className="section-desc">Preferred voice fidelity in kbps (capped by server boost tier).</p>
            </div>
            <span className="status-pill status-pill-cyan tabular-nums">{state.defaultBitrate} kbps</span>
          </div>
          <div style={{ marginTop: 14 }}>
            <input
              type="range"
              className="range-input"
              min={8}
              max={384}
              value={state.defaultBitrate}
              onChange={(e) => setState((s) => ({ ...s, defaultBitrate: Number(e.target.value) }))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: 6 }}>
              <span>8 kbps</span>
              <span>64 kbps (Default)</span>
              <span>128 kbps</span>
              <span>384 kbps</span>
            </div>
          </div>
        </div>
      </div>

      <UnsavedBar
        show={hasChanges}
        saving={saving}
        onSave={handleSave}
        onReset={() => setState(saved)}
      />
    </div>
  );
}
