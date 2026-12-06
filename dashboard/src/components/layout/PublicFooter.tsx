import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail } from 'lucide-react';
import { LOGO_URL } from '../../api';
import { useHealthMonitor } from '../../hooks/useHealthMonitor';

const DOC_LINKS = [
  { label: 'Setup Guide', to: '/guide' },
  { label: 'System Status', to: '/status' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Voice Console', to: '/' },
];

const LEGAL_LINKS = [
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms of Service', to: '/terms' },
  { label: 'SyncInk Platform', href: 'https://syncink.site' },
  { label: 'Server Rules', href: 'https://syncink.site/rules' },
];

const SUITE_ITEMS = [
  {
    name: 'SyncInk Ticket Bot',
    desc: 'Private-thread ticketing and encrypted HTML transcripts',
    href: 'https://syncink.site/dashboard/tickets',
    meta: 'Public',
  },
  {
    name: 'SyncInk Voice Bot',
    desc: 'Join-to-create temporary voice hubs with auto-purge',
    to: '/',
    meta: 'Active',
  },
  {
    name: 'SyncInk Radio · Audia AI',
    desc: 'Lossless 48kHz streaming and taste-vector AutoPlay',
    href: 'https://syncink.site/dashboard/radio',
    meta: 'Live',
  },
  {
    name: 'Support & Security Bot',
    desc: 'Automated raid dampening, quarantine, and telemetry',
    href: 'https://syncink.site/dashboard/security',
    meta: 'Shield',
  },
];

export function PublicFooter() {
  const year = new Date().getFullYear();
  const health = useHealthMonitor(30000);

  const footerStatusClass =
    health.overall === 'outage'
      ? 'status-pill-danger'
      : health.overall === 'degraded' || health.overall === 'checking'
        ? 'status-pill-amber'
        : 'status-pill-emerald';

  const footerStatusText =
    health.overall === 'outage'
      ? health.headline
      : health.overall === 'degraded'
        ? 'Degraded performance'
        : health.overall === 'checking'
          ? 'Checking telemetry...'
          : 'All systems operational';

  return (
    <footer className="public-footer liquid-glass liquid-glass-surface">
      <div className="public-footer-inner">
        <div className="public-footer-grid">
          {/* Brand Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Link to="/" className="brand-mark">
              <div className="brand-avatar-ring" style={{ width: 32, height: 32 }}>
                <img src={LOGO_URL} alt="SyncInk Voice" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="brand-title">SyncInk</span>
                <span className="brand-tag">Voice</span>
              </div>
            </Link>

            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: 340 }}>
              Dedicated Discord temporary voice rooms, instant creator control panels, and granular
              role permission overrides built for responsive community audio.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <Link to="/status" className={`status-pill ${footerStatusClass}`}>
                <span className={`status-dot ${health.overall === 'operational' ? 'status-dot-live' : ''}`} />
                <span>{footerStatusText}</span>
              </Link>

              <a
                href="https://discord.gg/rB6gNZaK9u"
                target="_blank"
                rel="noopener noreferrer"
                className="status-pill"
              >
                <span>Discord</span>
                <ArrowUpRight size={12} />
              </a>

              <a href="mailto:support@syncink.site" className="status-pill">
                <Mail size={12} style={{ color: '#93c5fd' }} />
                <span>support@syncink.site</span>
              </a>
            </div>
          </div>

          {/* Docs & Legal Columns */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <div>
              <h4 style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-sub)', marginBottom: 12 }}>
                Voice Engine
              </h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 9, fontSize: 13 }}>
                {DOC_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} style={{ color: 'var(--text-muted)' }}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-sub)', marginBottom: 12 }}>
                Legal &amp; Ecosystem
              </h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 9, fontSize: 13 }}>
                {LEGAL_LINKS.map((item) => (
                  <li key={item.label}>
                    {'to' in item && item.to ? (
                      <Link to={item.to} style={{ color: 'var(--text-muted)' }}>
                        {item.label}
                      </Link>
                    ) : (
                      <a
                        href={item.href}
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {item.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Ecosystem Cards */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h4 style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-sub)' }}>Product suite</h4>
              <a
                href="https://syncink.site"
                style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}
              >
                syncink.site
              </a>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {SUITE_ITEMS.map((item) => {
                const inner = (
                  <div
                    className="liquid-glass liquid-glass-subtle rounded-xl"
                    style={{
                      padding: '10px 13px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {item.desc}
                      </div>
                    </div>
                    <span className="status-pill" style={{ fontSize: 10, padding: '2px 8px' }}>
                      {item.meta}
                    </span>
                  </div>
                );

                return item.to ? (
                  <Link key={item.name} to={item.to}>
                    {inner}
                  </Link>
                ) : (
                  <a key={item.name} href={item.href}>
                    {inner}
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 32,
            paddingTop: 20,
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 12,
            color: 'var(--text-dim)',
          }}
        >
          <span className="tabular-nums">© {year} SyncInk. All rights reserved.</span>
          <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
            <Link to="/guide">Guide</Link>
            <Link to="/status">Status</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
