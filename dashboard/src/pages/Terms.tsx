import { ExternalLink, FileText, Mail, ShieldAlert } from 'lucide-react';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';

const CLAUSES = [
  {
    number: '01',
    title: 'Acceptance & Discord Platform Compliance',
    points: [
      'By inviting SyncInk Voice to a Discord server or authenticating via syncink.site/dashboard/voice, you agree to abide by these Terms alongside Discord Terms of Service and Community Guidelines.',
      'Users must meet minimum age requirements established by Discord within their jurisdiction.',
    ],
  },
  {
    number: '02',
    title: 'Acceptable Use & Channel Integrity',
    points: [
      'Prohibited: Using dynamic channel naming, statuses, or LFM messages for harassment, hate speech, sexual solicitation, doxing, or unlawful content.',
      'Prohibited: Automated scripting, join-leave channel spam floods designed to exhaust Discord rate limits, or attempts to bypass server role overrides.',
    ],
  },
  {
    number: '03',
    title: 'Automated Ephemeral Lifecycle',
    points: [
      'SyncInk Voice spawns and deletes temporary channels on behalf of server administrators based on live voice occupancy.',
      'Text threads attached to temporary channels are strictly ephemeral and permanently deleted alongside empty rooms.',
    ],
  },
  {
    number: '04',
    title: 'Availability, Service Changes & Intellectual Property',
    points: [
      'While we strive for continuous high-availability uptime, SyncInk Voice is provided "as is" without warranty against third-party Discord API disruptions or maintenance windows.',
      'All SyncInk branding, Living Liquid Glass interface code, and bot software remain the proprietary intellectual property of SyncInk.',
    ],
  },
];

export default function Terms() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <LiquidGlass variant="elevated" accent="blue" style={{ padding: '28px 26px' }}>
        <div style={{ position: 'relative', zIndex: 4 }}>
          <span className="status-pill status-pill-blue" style={{ marginBottom: 12 }}>
            <FileText size={12} />
            <span>Legal Documentation · Terms of Service</span>
          </span>
          <h1 className="page-title" style={{ fontSize: 28 }}>
            SyncInk Voice Terms of Service
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 680, marginTop: 6 }}>
            Effective Date: December 2026 · Usage standards and operational boundaries for SyncInk Voice and its web dashboard.
          </p>
        </div>
      </LiquidGlass>

      {CLAUSES.map((clause) => (
        <div key={clause.number} className="doc-card card liquid-glass liquid-glass-surface">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span className="status-pill status-pill-cyan">Clause {clause.number}</span>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: 'var(--text-strong)' }}>{clause.title}</h2>
          </div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {clause.points.map((pt) => (
              <li key={pt} style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6, paddingLeft: 14, borderLeft: '2px solid rgba(129, 140, 248, 0.35)' }}>
                {pt}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <LiquidGlass variant="surface" accent="amber" className="doc-cta" style={{ padding: '22px 24px' }}>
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
            <ShieldAlert size={20} style={{ color: '#fbbf24' }} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                Compliance &amp; Abuse Reporting
              </div>
              <div className="section-desc">
                Report violations or appeal server restrictions directly to our moderation team.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <LiquidButton href="mailto:support@syncink.site" external tone="glass" className="btn-sm">
              <Mail size={13} />
              <span>support@syncink.site</span>
            </LiquidButton>
            <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="primary" className="btn-sm">
              <span>Support Server</span>
              <ExternalLink size={12} />
            </LiquidButton>
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
