import { useState } from 'react';
import { Moon, RotateCcw, Sparkles, Sun, Zap } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { Switch } from '../components/ui/Switch';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';
import { useLiquid } from '../components/liquid/LiquidProvider';

interface Props {
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

const PREFS_KEY = 'syncink_prefs';

export interface Prefs {
  theme: 'dark' | 'purple' | 'light';
  animations: boolean;
  compact: boolean;
  toasts: boolean;
  autoRefresh: boolean;
}

export const defaultPrefs: Prefs = {
  theme: 'dark',
  animations: true,
  compact: false,
  toasts: true,
  autoRefresh: false,
};

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...defaultPrefs, ...JSON.parse(raw) } : defaultPrefs;
  } catch {
    return defaultPrefs;
  }
}

export function applyPrefs(p: Prefs) {
  const r = document.documentElement;
  r.dataset.theme = p.theme;
  r.dataset.animations = p.animations ? 'on' : 'off';
  r.dataset.compact = p.compact ? 'true' : 'false';
}

const THEMES = [
  {
    id: 'dark' as const,
    name: 'Obsidian Glass',
    desc: 'Official syncink.site pitch-obsidian 64px optical grid.',
    icon: Sparkles,
    swatch: '#050609',
  },
  {
    id: 'purple' as const,
    name: 'Void Violet',
    desc: 'Deep amethyst-tinted obsidian surface for night sessions.',
    icon: Moon,
    swatch: '#130c28',
  },
  {
    id: 'light' as const,
    name: 'Daylight Frost',
    desc: 'High-clarity light frost mode for bright environments.',
    icon: Sun,
    swatch: '#eef2f8',
  },
];

export default function Interface({ addToast }: Props) {
  const [saved, setSaved] = useState<Prefs>(loadPrefs);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const { webglActive } = useLiquid();

  const hasChanges = JSON.stringify(saved) !== JSON.stringify(prefs);

  const update = <K extends keyof Prefs>(key: K, val: Prefs[K]) => {
    const next = { ...prefs, [key]: val };
    setPrefs(next);
    applyPrefs(next);
  };

  const handleSave = () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    applyPrefs(prefs);
    setSaved({ ...prefs });
    addToast('success', 'Interface preferences saved!');
  };

  const handleReset = () => {
    setPrefs(saved);
    applyPrefs(saved);
  };

  return (
    <div className="page-content">
      <InfoBanner message="Want to report a visual quirk or suggest a theme? Visit our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Interface &amp; Liquid Glass</h1>
          <p className="page-subtitle">
            Customize optical surface density, color grading, and tactile motion physics
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className={`status-pill ${webglActive ? 'status-pill-emerald' : 'status-pill-amber'}`}>
            <span className={`status-dot ${webglActive ? 'status-dot-live' : ''}`} />
            <span>{webglActive ? 'WebGL2 Optical Active' : 'CSS Glass Fallback'}</span>
          </span>
          <LiquidButton
            tone="glass"
            className="btn-sm"
            onClick={() => {
              setPrefs(defaultPrefs);
              applyPrefs(defaultPrefs);
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </LiquidButton>
        </div>
      </div>

      {/* Theme Picker */}
      <div className="card liquid-glass liquid-glass-surface" style={{ marginBottom: 18 }}>
        <div className="section-label" style={{ marginBottom: 4 }}>Visual Surface Mode</div>
        <p className="section-desc" style={{ marginBottom: 16 }}>
          Obsidian Glass mirrors the main syncink.site workspace with WebGL2 chromatic bevel refraction.
        </p>

        <div className="grid-3">
          {THEMES.map((t) => {
            const Icon = t.icon;
            const active = prefs.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => update('theme', t.id)}
                className="motion-btn-smooth rounded-2xl"
                style={{
                  textAlign: 'left',
                  padding: 16,
                  background: active
                    ? 'linear-gradient(155deg, rgba(88, 101, 242, 0.22), rgba(255, 255, 255, 0.05))'
                    : 'rgba(255, 255, 255, 0.025)',
                  border: active
                    ? '1px solid rgba(165, 180, 252, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.1)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 9999,
                      background: t.swatch,
                      border: '1px solid rgba(255, 255, 255, 0.28)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={13} style={{ color: t.id === 'light' ? '#0f172a' : '#e2e8f0' }} />
                  </div>
                  {active && <span className="status-pill status-pill-blue">Active</span>}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)' }}>{t.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                  {t.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Motion & Density */}
      <LiquidGlass variant="surface" accent="purple" className="card">
        <div className="section-block" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="section-label">
              <Zap size={15} style={{ color: '#22d3ee' }} />
              <span>Liquid Motion &amp; Ripples</span>
            </div>
            <p className="section-desc">
              Enables spring micro-interactions, tap ripples, and GPU optical bevel lighting.
            </p>
          </div>
          <Switch checked={prefs.animations} onChange={(v) => update('animations', v)} label="Liquid motion" />
        </div>

        <div className="section-block" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="section-label">Compact Control Density</div>
            <p className="section-desc">Tightens card padding for dense multi-setup workflows.</p>
          </div>
          <Switch checked={prefs.compact} onChange={(v) => update('compact', v)} label="Compact mode" />
        </div>

        <div className="section-block" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div className="section-label">Action Toast Feedback</div>
            <p className="section-desc">Show glass confirmation banners when saving or updating rooms.</p>
          </div>
          <Switch checked={prefs.toasts} onChange={(v) => update('toasts', v)} label="Toast notifications" />
        </div>
      </LiquidGlass>

      <UnsavedBar
        show={hasChanges}
        onSave={handleSave}
        onReset={handleReset}
      />
    </div>
  );
}
