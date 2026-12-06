import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Shield,
  WifiOff,
  X,
} from 'lucide-react';
import { LOGO_URL } from '../../api';
import { LiquidButton, LiquidCluster } from '../liquid/LiquidSurface';
import { LiquidChromeLens } from '../liquid/LiquidChromeLens';
import { useHealthMonitor } from '../../hooks/useHealthMonitor';
import { spring } from '../../lib/motion-tokens';

interface TopbarProps {
  user?: {
    username: string;
    avatarUrl?: string;
    globalName?: string | null;
    id?: string;
  };
  onLogout?: () => void;
  onMobileToggle?: () => void;
  isPublic?: boolean;
}

const PUBLIC_NAV_ITEMS = [
  { id: 'guide', label: 'Setup Guide', to: '/guide' },
  { id: 'status', label: 'Status', to: '/status' },
  { id: 'faq', label: 'FAQ', to: '/faq' },
  { id: 'privacy', label: 'Privacy', to: '/privacy' },
  { id: 'terms', label: 'Terms', to: '/terms' },
];

export const Topbar = ({ user, onLogout, onMobileToggle, isPublic }: TopbarProps) => {
  const { pathname } = useLocation();
  const [legalOpen, setLegalOpen] = useState(false);
  const [mobilePublicOpen, setMobilePublicOpen] = useState(false);
  const legalRef = useRef<HTMLDivElement>(null);
  const capsuleRef = useRef<HTMLElement>(null);

  const health = useHealthMonitor(20000);
  const displayName = user?.globalName || user?.username || 'Member';

  const activePublicId =
    pathname.startsWith('/guide')
      ? 'guide'
      : pathname.startsWith('/status')
        ? 'status'
        : pathname.startsWith('/faq')
          ? 'faq'
          : pathname.startsWith('/privacy')
            ? 'privacy'
            : pathname.startsWith('/terms')
              ? 'terms'
              : '';

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (legalRef.current && !legalRef.current.contains(e.target as Node)) {
        setLegalOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLegalOpen(false);
        setMobilePublicOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    setLegalOpen(false);
    setMobilePublicOpen(false);
  }, [pathname]);

  const showPublicNav = Boolean(isPublic || !onMobileToggle);

  const statusBadgeText =
    health.overall === 'outage'
      ? !health.browserOnline
        ? 'Offline'
        : !health.apiReachable
          ? 'API Down'
          : health.payload?.bot?.status === 'down'
            ? 'Bot Down'
            : 'Outage'
      : health.overall === 'degraded'
        ? 'Degraded'
        : health.overall === 'checking'
          ? 'Checking'
          : 'Operational';

  const statusBadgeTone =
    health.overall === 'outage'
      ? { color: '#fca5a5', borderColor: 'rgba(248, 113, 113, 0.35)' }
      : health.overall === 'degraded' || health.overall === 'checking'
        ? { color: '#fcd34d', borderColor: 'rgba(251, 191, 36, 0.3)' }
        : { color: '#6ee7b7' };

  return (
    <div className="topbar-wrap">
      <header ref={capsuleRef} className="topbar-capsule liquid-glass liquid-glass-capsule lg-chromatic">
        <LiquidChromeLens containerRef={capsuleRef} cornerRadius={29} />

        {/* Left: Mobile Trigger + Brand / Ecosystem link */}
        <div className="topbar-left">
          {onMobileToggle ? (
            <button
              type="button"
              onClick={onMobileToggle}
              aria-label="Open navigation menu"
              className="mobile-menu-btn motion-btn-smooth"
            >
              <Menu size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobilePublicOpen((v) => !v)}
              aria-label="Toggle menu"
              className="mobile-menu-btn motion-btn-smooth"
            >
              {mobilePublicOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}

          {showPublicNav ? (
            <Link to="/" className="brand-mark" style={{ paddingLeft: 2 }}>
              <div className="brand-avatar-ring" style={{ width: 32, height: 32 }}>
                <img src={LOGO_URL} alt="SyncInk Voice" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="brand-title">SyncInk</span>
                <span className="brand-tag">Voice</span>
              </div>
            </Link>
          ) : (
            <a
              href="https://syncink.site/dashboard"
              className="liquid-glass liquid-glass-pill motion-btn-smooth"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: 9999,
                fontSize: 12,
                color: 'var(--text-sub)',
              }}
            >
              <span className={`status-dot ${health.overall === 'operational' ? 'status-dot-live' : ''}`} />
              <span>syncink.site</span>
              <ArrowUpRight size={12} style={{ color: 'var(--text-dim)' }} />
            </a>
          )}
        </div>

        {/* Center: Public LiquidCluster Nav */}
        {showPublicNav && (
          <nav className="hide-on-mobile" aria-label="Documentation Navigation">
            <LiquidCluster
              items={PUBLIC_NAV_ITEMS}
              activeId={activePublicId}
              persistKey="voice-public-cluster"
            />
          </nav>
        )}

        {/* Right: Quick Live Status / Legal / User Controls */}
        <div className="topbar-right">
          {!showPublicNav && (
            <>
              <NavLink
                to="/status"
                className="liquid-glass liquid-glass-pill motion-btn-smooth hide-on-mobile"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 9999,
                  fontSize: 12,
                  ...statusBadgeTone,
                }}
                title={health.detail}
              >
                {health.overall === 'outage' ? (
                  !health.browserOnline || !health.apiReachable ? (
                    <WifiOff size={13} />
                  ) : (
                    <AlertOctagon size={13} />
                  )
                ) : (
                  <Activity size={13} />
                )}
                <span>{statusBadgeText}</span>
              </NavLink>

              <div ref={legalRef} className="hide-on-mobile" style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setLegalOpen((o) => !o)}
                  className="liquid-glass-btn liquid-btn-ghost btn-sm"
                  aria-expanded={legalOpen}
                >
                  <Scale size={13} />
                  <span>Docs</span>
                  <ChevronDown
                    size={13}
                    style={{
                      transform: legalOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s var(--ease-glass)',
                    }}
                  />
                </button>

                <AnimatePresence>
                  {legalOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={spring.gentle}
                      className="liquid-glass liquid-glass-dropdown rounded-2xl"
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: 'calc(100% + 8px)',
                        width: 210,
                        padding: 8,
                        zIndex: 90,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      {[
                        { to: '/guide', icon: <BookOpen size={14} />, label: 'Setup Guide' },
                        { to: '/faq', icon: <HelpCircle size={14} />, label: 'FAQ & Troubleshooting' },
                        { to: '/privacy', icon: <Shield size={14} />, label: 'Privacy Policy' },
                        { to: '/terms', icon: <FileText size={14} />, label: 'Terms of Service' },
                      ].map((item) => (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setLegalOpen(false)}
                          className="nav-item"
                          style={{ padding: '7px 10px', minHeight: 34, fontSize: 12.5 }}
                        >
                          <span className="nav-item-left">
                            {item.icon}
                            <span>{item.label}</span>
                          </span>
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}

          {showPublicNav && (
            <LiquidButton to="/" tone="primary" className="btn-sm">
              <LayoutDashboard size={13} />
              <span>{user ? 'Console' : 'Sign In'}</span>
            </LiquidButton>
          )}

          {user && (
            <>
              <div className="user-pill liquid-glass liquid-glass-pill">
                <div className="user-avatar-sm">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={displayName} />
                  ) : (
                    <span>{displayName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <span
                  className="hide-on-mobile"
                  style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {displayName}
                </span>
              </div>

              {onLogout && (
                <LiquidButton
                  tone="ghost"
                  className="btn-sm"
                  onClick={onLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  style={{ padding: '6px 10px' }}
                >
                  <LogOut size={14} />
                  <span className="hide-on-mobile">Log out</span>
                </LiquidButton>
              )}
            </>
          )}
        </div>
      </header>

      {/* Mobile Dropdown Sheet for Public Docs Routes */}
      <AnimatePresence>
        {showPublicNav && mobilePublicOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={spring.gentle}
            className="liquid-glass liquid-glass-dropdown rounded-2xl"
            style={{
              pointerEvents: 'auto',
              marginTop: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                onClick={() => setMobilePublicOpen(false)}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <span>{item.label}</span>
              </NavLink>
            ))}
            <a
              href="https://discord.gg/rB6gNZaK9u"
              target="_blank"
              rel="noopener noreferrer"
              className="nav-item"
            >
              <span>Discord Support Server</span>
              <ArrowUpRight size={13} />
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
