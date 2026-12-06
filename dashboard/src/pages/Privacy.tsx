import { Lock, Shield, Mail, ExternalLink } from 'lucide-react';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';

const SECTIONS = [
  {
    number: '01',
    title: 'Discord OAuth2 & Identity Scope',
    points: [
      'We authenticate solely through Discord Official OAuth2 Authorization Code flows (identify + guilds scopes).',
      'User IDs, display usernames, and avatar hashes are temporarily cached solely for rendering your dashboard session.',
      'SyncInk Voice never prompts for, collects, or stores Discord account passwords or private payment details.',
    ],
  },
  {
    number: '02',
    title: 'Server & Voice Configuration Storage',
    points: [
      'When admins configure Voice Setups, Role Toggles, Logging Channels, or Access Tiers, only required Snowflake IDs and numeric/string defaults are persisted.',
      'Personal defaults configured under Global Profile (channel name template, user limit, and bitrate) are associated with your Discord User ID to persist across servers.',
    ],
  },
  {
    number: '03',
    title: 'Zero Audio Stream Recording Guarantee',
    points: [
      'SyncInk Voice operates strictly at the Discord channel metadata and permission level.',
      'We do not join voice calls to capture, buffer, store, transcribe, or analyze spoken audio streams.',
    ],
  },
  {
    number: '04',
    title: 'Retention, Encryption & Removal Requests',
    points: [
      'All session traffic executes exclusively over HTTPS/TLS encryption between syncink.site and Discord APIs.',
      'Temporary voice room tracking entries are purged automatically once a room becomes empty and deletes.',
      'You may request full deletion of persisted server or personal configurations at any time via support@syncink.site or our official Discord support server.',
    ],
  },
];

export default function Privacy() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <LiquidGlass variant="elevated" accent="emerald" style={{ padding: '28px 26px' }}>
        <div style={{ position: 'relative', zIndex: 4 }}>
          <span className="status-pill status-pill-emerald" style={{ marginBottom: 12 }}>
            <Lock size={12} />
            <span>Legal Documentation · Privacy Policy</span>
          </span>
          <h1 className="page-title" style={{ fontSize: 28 }}>
            SyncInk Voice Privacy Policy
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 680, marginTop: 6 }}>
            Effective Date: December 2026 · Transparency over minimal configuration data and zero voice recording guarantees.
          </p>
        </div>
      </LiquidGlass>

      {SECTIONS.map((sec) => (
        <div key={sec.number} className="doc-card card liquid-glass liquid-glass-surface">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span className="status-pill status-pill-blue">Section {sec.number}</span>
            <h2 style={{ fontSize: 17, fontWeight: 600, color: 'var(--text-strong)' }}>{sec.title}</h2>
          </div>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sec.points.map((pt) => (
              <li key={pt} style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6, paddingLeft: 14, borderLeft: '2px solid rgba(52, 211, 153, 0.35)' }}>
                {pt}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <LiquidGlass variant="surface" accent="blue" className="doc-cta" style={{ padding: '22px 24px' }}>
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
            <Shield size={20} style={{ color: '#818cf8' }} />
            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>
                Privacy Questions or Deletion Requests
              </div>
              <div className="section-desc">Reach out directly via email or our official Discord server.</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <LiquidButton href="mailto:support@syncink.site" external tone="glass" className="btn-sm">
              <Mail size={13} />
              <span>support@syncink.site</span>
            </LiquidButton>
            <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="primary" className="btn-sm">
              <span>Support Discord</span>
              <ExternalLink size={12} />
            </LiquidButton>
          </div>
        </div>
      </LiquidGlass>
    </div>
  );
}
