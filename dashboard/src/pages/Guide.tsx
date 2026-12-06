import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Copy,
  Check,
  Headphones,
  Layers,
  Mic,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { LiquidButton, LiquidCluster, LiquidGlass } from '../components/liquid/LiquidSurface';

interface StepBlock {
  id: string;
  number: string;
  title: string;
  badge: string;
  tone: 'blue' | 'cyan' | 'emerald' | 'purple';
  summary: string;
  bullets: string[];
  codeHint?: string;
}

const STEPS: StepBlock[] = [
  {
    id: 'step-invite',
    number: 'Step 01',
    title: 'Authorize SyncInk Voice & Position Role Hierarchy',
    badge: 'Foundation',
    tone: 'blue',
    summary:
      'Invite the bot with Manage Channels, Move Members, Manage Permissions, and Embed Links enabled so it can orchestrate rooms instantaneously.',
    bullets: [
      'Ensure the SyncInk Voice role sits above member roles whose temporary rooms it manages.',
      'Target categories must allow SyncInk Voice to create and configure child voice and text channels.',
    ],
  },
  {
    id: 'step-generator',
    number: 'Step 02',
    title: 'Bind a Join-to-Create Generator Hub',
    badge: 'Voice Setups',
    tone: 'cyan',
    summary:
      'Open the Voice Setups panel in the dashboard and map an empty Discord voice channel as your Join-to-Create trigger.',
    bullets: [
      'Select any existing voice channel as the Generator VC and assign a Target Category for spawned rooms.',
      'Customize dynamic naming templates with variables like {user}, {username}, and {displayname}.',
      'Optionally enable Companion Text Channels and custom welcome embeds per room.',
    ],
    codeHint: "{user}'s Squad",
  },
  {
    id: 'step-controls',
    number: 'Step 03',
    title: 'Configure Feature Policies & Role Overrides',
    badge: 'Permissions',
    tone: 'purple',
    summary:
      'Fine-tune which panel controls room creators receive—either globally per setup or via per-role 3-state overrides.',
    bullets: [
      'Use Server Toggles to bulk-enable or disable controls such as Lock, Ghost Mode, Bitrate, and Permit/Reject.',
      'Use Role Toggles to unlock perks (like high bitrates) for Boosters and VIPs while inheriting defaults elsewhere.',
    ],
  },
  {
    id: 'step-lifecycle',
    number: 'Step 04',
    title: 'Automatic Empty-Room & Bot Cleanup',
    badge: 'Zero Orphans',
    tone: 'emerald',
    summary:
      'Temporary voice channels monitor live voice state changes cleanly and self-delete automatically once zero human members remain inside.',
    bullets: [
      'Leaving a channel empty triggers immediate cleanup—even if third-party music bots were the last accounts inside.',
      'Configure Logging & LFM in the console to stream room lifecycle audits to a private staff channel.',
    ],
  },
];

const PLACEHOLDERS = [
  { token: '{user}', desc: 'Clean display name of the room creator (first two words)' },
  { token: '{username}', desc: 'Discord handle username of the room creator' },
  { token: '{displayname}', desc: 'Full server nickname or display name' },
];

export default function Guide() {
  const [filter, setFilter] = useState<'all' | 'setup' | 'permissions'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleSteps = STEPS.filter((s) => {
    if (filter === 'all') return true;
    if (filter === 'setup') return s.id === 'step-invite' || s.id === 'step-generator';
    return s.id === 'step-controls' || s.id === 'step-lifecycle';
  });

  const handleCopy = (id: string) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Header Banner */}
      <LiquidGlass variant="elevated" accent="blue" style={{ padding: '28px 26px' }}>
        <div style={{ position: 'relative', zIndex: 4, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="status-pill status-pill-blue">
              <BookOpen size={12} />
              <span>Documentation · Deployment Guide</span>
            </span>
            <LiquidButton to="/" tone="primary" className="btn-sm">
              <span>Open Console</span>
              <ArrowRight size={13} />
            </LiquidButton>
          </div>

          <h1 className="page-title" style={{ fontSize: 28 }}>
            SyncInk Voice Setup Guide
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 680 }}>
            Deploy dynamic Join-to-Create voice hubs, configure tiered role controls, and automate
            room cleanup in minutes—styled seamlessly for community scale.
          </p>

          <div style={{ paddingTop: 4 }}>
            <LiquidCluster
              scrollable
              persistKey="voice-guide-filter"
              activeId={filter}
              onSelect={(id) => setFilter(id as typeof filter)}
              items={[
                { id: 'all', label: 'All Walkthrough Steps' },
                { id: 'setup', label: <><Settings size={13} /> Hub &amp; Generators</> },
                { id: 'permissions', label: <><Shield size={13} /> Permissions &amp; Cleanup</> },
              ]}
            />
          </div>
        </div>
      </LiquidGlass>

      {/* Numbered Step Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {visibleSteps.map((step) => {
          const pillTone =
            step.tone === 'emerald'
              ? 'status-pill-emerald'
              : step.tone === 'cyan'
                ? 'status-pill-cyan'
                : step.tone === 'purple'
                  ? 'status-pill-blue'
                  : 'status-pill-blue';

          return (
            <LiquidGlass
              key={step.id}
              id={step.id}
              variant="surface"
              accent={step.tone}
              className="doc-card card"
            >
              <div style={{ position: 'relative', zIndex: 4 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <span className="status-pill" style={{ fontWeight: 600 }}>
                      {step.number}
                    </span>
                    <span className={`status-pill ${pillTone}`}>{step.badge}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(step.id)}
                    className="liquid-glass-btn liquid-btn-ghost btn-sm"
                    style={{ minHeight: 30, padding: '4px 10px', fontSize: 11.5 }}
                  >
                    {copiedId === step.id ? <Check size={12} style={{ color: '#34d399' }} /> : <Copy size={12} />}
                    <span>{copiedId === step.id ? 'Copied link' : 'Share section'}</span>
                  </button>
                </div>

                <h2 style={{ fontSize: 17.5, fontWeight: 600, color: 'var(--text-strong)', marginBottom: 6 }}>
                  {step.title}
                </h2>
                <p style={{ fontSize: 13.5, color: 'var(--text-sub)', lineHeight: 1.6, marginBottom: 12 }}>
                  {step.summary}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {step.bullets.map((line) => (
                    <div key={line} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--text-muted)' }}>
                      <CheckCircle2 size={15} style={{ color: '#34d399', marginTop: 2, flexShrink: 0 }} />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>

                {step.codeHint && (
                  <div
                    className="liquid-glass liquid-glass-subtle rounded-xl"
                    style={{
                      marginTop: 14,
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12.5,
                      color: '#67e8f9',
                    }}
                  >
                    <Terminal size={14} />
                    <span>Example template: {step.codeHint}</span>
                  </div>
                )}
              </div>
            </LiquidGlass>
          );
        })}
      </div>

      {/* Template Tokens & Architecture Summary */}
      <div className="grid-2">
        <div className="card liquid-glass liquid-glass-surface">
          <div className="section-label" style={{ marginBottom: 12 }}>
            <Sparkles size={16} style={{ color: '#22d3ee' }} />
            <span>Dynamic Channel Tokens</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {PLACEHOLDERS.map((p) => (
              <div
                key={p.token}
                className="liquid-glass liquid-glass-subtle rounded-xl"
                style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              >
                <code style={{ color: '#a5b4fc', fontSize: 12.5 }}>{p.token}</code>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>{p.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card liquid-glass liquid-glass-surface">
          <div className="section-label" style={{ marginBottom: 12 }}>
            <Layers size={16} style={{ color: '#818cf8' }} />
            <span>Core Capabilities</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { icon: Mic, title: 'Multi-Hub Routing', desc: 'Unlimited generator channels per guild' },
              { icon: Headphones, title: 'Audio Fidelity', desc: '8 to 384 kbps bitrate & RTC region' },
              { icon: Sliders, title: '3-State Matrix', desc: 'Force enable, inherit, or deny per role' },
              { icon: Shield, title: 'Role Access', desc: 'Delegate dashboard tiers safely' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="liquid-glass liquid-glass-subtle rounded-xl" style={{ padding: 12 }}>
                  <Icon size={15} style={{ color: '#818cf8', marginBottom: 6 }} />
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-strong)' }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{item.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom CTA */}
      <LiquidGlass variant="elevated" accent="cyan" className="doc-cta" style={{ padding: '24px' }}>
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
          <div>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)' }}>
              Need custom troubleshooting for your server?
            </div>
            <p className="section-desc">
              Join our official Discord support server or check the FAQ for permission edge cases.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="cyan" className="btn-sm">
              <span>Join Support Server</span>
            </LiquidButton>
            <LiquidButton to="/faq" tone="glass" className="btn-sm">
              <span>Read FAQ</span>
            </LiquidButton>
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
