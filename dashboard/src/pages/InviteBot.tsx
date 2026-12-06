import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Headphones,
  LifeBuoy,
  Mic,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { LOGO_URL } from '../api';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';

const INVITE_LINK =
  'https://discord.com/oauth2/authorize?client_id=1516578887109181520&permissions=286346256&integration_type=0&scope=bot+applications.commands';

const PERMISSIONS = [
  'Manage Channels — auto-creates and purges temporary voice channels when empty',
  'Move Members — routes users seamlessly from Join-to-Create into private hubs',
  'Manage Permissions — enforces lock, permit, reject, ghost, and user limits',
  'Embed Links & Send Messages — renders the interactive Voice Control Panel',
];

export default function InviteBot() {
  return (
    <div className="page-content">
      <InfoBanner message="Deploying on a large community server? Get fast setup assistance in our" />

      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <LiquidGlass
          variant="elevated"
          accent="blue"
          style={{ padding: '36px 28px', textAlign: 'center', marginBottom: 20 }}
        >
          <div style={{ position: 'relative', zIndex: 4, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              className="brand-avatar-ring"
              style={{
                width: 72,
                height: 72,
                marginBottom: 18,
                boxShadow: '0 0 28px rgba(88, 101, 242, 0.34)',
              }}
            >
              <img src={LOGO_URL} alt="SyncInk Voice" />
            </div>

            <span className="status-pill status-pill-emerald" style={{ marginBottom: 12 }}>
              <span className="status-dot status-dot-live" />
              <span>Ready for immediate deployment</span>
            </span>

            <h1 className="page-title" style={{ fontSize: 28 }}>
              Deploy SyncInk Voice to Discord
            </h1>
            <p className="page-subtitle" style={{ maxWidth: 520, marginTop: 8 }}>
              Add automatic Join-to-Create voice hubs, zero-orphan room cleanup, role-tiered
              control panels, and custom server branding in under a minute.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 24 }}>
              <LiquidButton href={INVITE_LINK} external tone="primary" className="btn-lg">
                <Plus size={16} />
                <span>Authorize Bot on Discord</span>
                <ExternalLink size={14} />
              </LiquidButton>

              <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="glass" className="btn-lg">
                <LifeBuoy size={16} />
                <span>Join Support Server</span>
              </LiquidButton>
            </div>
          </div>
        </LiquidGlass>

        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div className="card liquid-glass liquid-glass-surface">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
              <ShieldCheck size={17} style={{ color: '#34d399' }} />
              <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                Included Scopes &amp; Permissions
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {PERMISSIONS.map((perm) => (
                <div key={perm} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, color: 'var(--text-muted)' }}>
                  <CheckCircle2 size={15} style={{ color: '#34d399', marginTop: 2, flexShrink: 0 }} />
                  <span>{perm}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card liquid-glass liquid-glass-surface">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
              <Sparkles size={17} style={{ color: '#22d3ee' }} />
              <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                Quick Onboarding Flow
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, color: 'var(--text-muted)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mic size={14} style={{ color: '#818cf8', flexShrink: 0 }} />
                <span>1. Select your Discord server and confirm bot permissions.</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Headphones size={14} style={{ color: '#22d3ee', flexShrink: 0 }} />
                <span>2. Open Voice Setups to choose a generator channel and category.</span>
              </div>
              <div style={{ marginTop: 6 }}>
                <Link to="/guide" className="liquid-glass-btn liquid-btn-ghost btn-sm">
                  Read Full Setup Guide
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
