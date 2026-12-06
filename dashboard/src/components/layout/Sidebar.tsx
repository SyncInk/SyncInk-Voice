import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ExternalLink,
  Globe,
  HelpCircle,
  Home,
  Lock,
  Palette,
  Plus,
  Search,
  Server,
  Settings,
  Shield,
  Sliders,
  ToggleLeft,
  Users,
  X,
} from 'lucide-react';
import type { Guild } from '../../types';
import { LOGO_URL } from '../../api';
import { spring } from '../../lib/motion-tokens';

export type PermLevel =
  | 'Developer'
  | 'Owner'
  | 'Administrator'
  | 'Moderator'
  | 'Staff'
  | 'Member';

const IconImg = ({ src, alt }: { src: string; alt: string }) => (
  <img
    src={src}
    alt={alt}
    style={{ width: 13, height: 13, objectFit: 'contain', display: 'inline-block', flexShrink: 0 }}
  />
);

export const PERM_META: Record<
  PermLevel,
  { color: string; bg: string; icon: React.ReactNode; label: string; gradientText?: string }
> = {
  Developer: {
    color: '#60a5fa',
    bg: 'rgba(59,130,246,0.14)',
    icon: <IconImg src="https://cdn.discordapp.com/emojis/1519379532409344142.png" alt="Developer" />,
    label: 'Developer',
    gradientText: 'linear-gradient(90deg, #60a5fa 0%, #a78bfa 50%, #f472b6 100%)',
  },
  Owner: {
    color: '#f472b6',
    bg: 'rgba(244,114,182,0.14)',
    icon: <IconImg src="https://cdn.discordapp.com/emojis/1513803214674464788.webp?size=40" alt="Owner" />,
    label: 'Owner',
    gradientText: 'linear-gradient(90deg, #a78bfa 0%, #f472b6 50%, #fb923c 100%)',
  },
  Administrator: {
    color: '#f87171',
    bg: 'rgba(239,68,68,0.14)',
    icon: <IconImg src="https://cdn.discordapp.com/emojis/1518924309668823160.webp?size=40" alt="Administrator" />,
    label: 'Administrator',
  },
  Moderator: {
    color: '#22d3ee',
    bg: 'rgba(6,182,212,0.14)',
    icon: <IconImg src="https://cdn.discordapp.com/emojis/1518924931482779809.webp?size=40" alt="Moderator" />,
    label: 'Moderator',
  },
  Staff: {
    color: '#818cf8',
    bg: 'rgba(99,102,241,0.14)',
    icon: <IconImg src="https://cdn.discordapp.com/emojis/1513328514529624185.webp?size=40" alt="Staff" />,
    label: 'Staff',
  },
  Member: {
    color: '#94a3b8',
    bg: 'rgba(148,163,184,0.12)',
    icon: <Users size={11} />,
    label: 'Member',
  },
};

export const NAV_ACCESS: Record<string, Record<PermLevel, boolean>> = {
  '/': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
  '/setup': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: false, Member: false },
  '/server-toggles': { Developer: true, Owner: true, Administrator: true, Moderator: false, Staff: false, Member: false },
  '/role-toggles': { Developer: true, Owner: true, Administrator: true, Moderator: false, Staff: false, Member: false },
  '/misc': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: false, Member: false },
  '/bot-profile': { Developer: true, Owner: true, Administrator: true, Moderator: false, Staff: false, Member: false },
  '/global-profile': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
  '/access': { Developer: true, Owner: true, Administrator: true, Moderator: false, Staff: false, Member: false },
  '/interface': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
  '/invite': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
  '/guide': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
  '/status': { Developer: true, Owner: true, Administrator: true, Moderator: true, Staff: true, Member: true },
};

interface SidebarProps {
  guilds: Guild[];
  selectedGuild: Guild | null;
  onSelectGuild: (g: Guild) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export const Sidebar = ({
  guilds,
  selectedGuild,
  onSelectGuild,
  mobileOpen,
  onMobileClose,
}: SidebarProps) => {
  const [guildOpen, setGuildOpen] = useState(false);
  const [guildQuery, setGuildQuery] = useState('');
  const dropRef = useRef<HTMLDivElement>(null);

  const permLevel = (selectedGuild?.permissionLevel as PermLevel) ?? 'Member';
  const perm = PERM_META[permLevel] ?? PERM_META.Member;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setGuildOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGuildOpen(false);
        if (mobileOpen) onMobileClose();
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen, onMobileClose]);

  const filteredGuilds = useMemo(() => {
    const q = guildQuery.trim().toLowerCase();
    if (!q) return guilds;
    return guilds.filter((g) => g.name.toLowerCase().includes(q));
  }, [guilds, guildQuery]);

  const getGuildIcon = (g: Guild) =>
    g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=64` : null;

  const renderNavLink = (
    to: string,
    icon: React.ReactNode,
    label: string,
    externalAccess = false,
  ) => {
    const allowed = externalAccess || (NAV_ACCESS[to]?.[permLevel] ?? false);
    if (!allowed) {
      return (
        <div
          key={to}
          className="nav-item locked"
          title={`Requires higher server permissions (${permLevel})`}
        >
          <span className="nav-item-left">
            {icon}
            <span className="nav-item-label">{label}</span>
          </span>
          <Lock size={12} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
        </div>
      );
    }

    return (
      <NavLink
        key={to}
        to={to}
        end={to === '/'}
        onClick={onMobileClose}
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
      >
        <span className="nav-item-left">
          {icon}
          <span className="nav-item-label">{label}</span>
        </span>
      </NavLink>
    );
  };

  return (
    <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Dashboard Navigation">
      {/* Brand Row */}
      <div className="sidebar-brand-row">
        <Link to="/" onClick={onMobileClose} className="brand-mark">
          <div className="brand-avatar-ring">
            <img src={LOGO_URL} alt="SyncInk Voice" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="brand-title">SyncInk</span>
              <span className="brand-tag">Voice</span>
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
              Control Console
            </div>
          </div>
        </Link>

        <button
          type="button"
          onClick={onMobileClose}
          aria-label="Close sidebar"
          className="mobile-close-btn motion-btn-smooth"
        >
          <X size={16} />
        </button>
      </div>

      {/* Guild Switcher */}
      <div className="guild-selector-wrap" ref={dropRef}>
        <button
          type="button"
          onClick={() => setGuildOpen((o) => !o)}
          className="guild-selector-btn liquid-glass liquid-glass-subtle motion-btn-smooth"
          aria-expanded={guildOpen}
        >
          <div className="guild-icon-circle">
            {selectedGuild && getGuildIcon(selectedGuild) ? (
              <img src={getGuildIcon(selectedGuild)!} alt={selectedGuild.name} />
            ) : (
              <span>{selectedGuild?.name?.charAt(0).toUpperCase() || <Server size={13} />}</span>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--text-strong)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {selectedGuild ? selectedGuild.name : 'Select a Server'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  color: perm.color,
                }}
              >
                {perm.icon}
                <span
                  style={
                    perm.gradientText
                      ? {
                          background: perm.gradientText,
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }
                      : undefined
                  }
                >
                  {perm.label}
                </span>
              </span>
              {selectedGuild && !selectedGuild.botPresent && (
                <span
                  style={{
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    color: '#fcd34d',
                  }}
                >
                  · No Bot
                </span>
              )}
            </div>
          </div>
          <ChevronDown
            size={15}
            style={{
              color: 'var(--text-muted)',
              transition: 'transform 0.2s var(--ease-glass)',
              transform: guildOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              flexShrink: 0,
            }}
          />
        </button>

        <AnimatePresence>
          {guildOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={spring.gentle}
              className="guild-dropdown-panel liquid-glass liquid-glass-dropdown"
            >
              {guilds.length > 4 && (
                <div style={{ position: 'relative' }}>
                  <Search
                    size={13}
                    style={{
                      position: 'absolute',
                      left: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-dim)',
                    }}
                  />
                  <input
                    className="liquid-glass-input"
                    style={{ padding: '6px 10px 6px 30px', minHeight: 32, fontSize: 12 }}
                    placeholder="Filter servers..."
                    value={guildQuery}
                    onChange={(e) => setGuildQuery(e.target.value)}
                    autoFocus
                  />
                </div>
              )}

              <div className="guild-dropdown-list">
                {filteredGuilds.length === 0 ? (
                  <div style={{ padding: '14px 10px', textAlign: 'center', fontSize: 12, color: 'var(--text-dim)' }}>
                    No manageable servers found
                  </div>
                ) : (
                  filteredGuilds.map((g) => {
                    const icon = getGuildIcon(g);
                    const active = g.id === selectedGuild?.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          onSelectGuild(g);
                          setGuildOpen(false);
                          setGuildQuery('');
                        }}
                        className={`guild-option ${active ? 'active' : ''}`}
                      >
                        <div className="guild-icon-circle" style={{ width: 26, height: 26 }}>
                          {icon ? <img src={icon} alt={g.name} /> : g.name.charAt(0).toUpperCase()}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 12.5,
                              fontWeight: active ? 600 : 500,
                              color: 'var(--text-strong)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {g.name}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>
                            {g.botPresent ? 'Bot active' : 'Invite required'} · {g.permissionLevel || 'Member'}
                          </div>
                        </div>
                        {active && <Check size={14} style={{ color: '#818cf8', flexShrink: 0 }} />}
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Navigation Sections */}
      <nav className="sidebar-nav">
        <div>
          <div className="nav-group-label">Overview</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {renderNavLink('/', <Home size={16} />, 'Overview')}
            {renderNavLink('/setup', <Settings size={16} />, 'Voice Setups')}
            {renderNavLink('/invite', <Plus size={16} />, 'Invite Bot')}
          </div>
        </div>

        <div>
          <div className="nav-group-label">Permissions & Logic</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {renderNavLink('/server-toggles', <ToggleLeft size={16} />, 'Server Toggles')}
            {renderNavLink('/role-toggles', <Sliders size={16} />, 'Role Toggles')}
            {renderNavLink('/misc', <Server size={16} />, 'Logging & LFM')}
            {renderNavLink('/access', <Shield size={16} />, 'Dashboard Access')}
          </div>
        </div>

        <div>
          <div className="nav-group-label">Customization</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {renderNavLink('/bot-profile', <Bot size={16} />, 'Bot Profile')}
            {renderNavLink('/global-profile', <Globe size={16} />, 'Global Profile')}
            {renderNavLink('/interface', <Palette size={16} />, 'Interface')}
          </div>
        </div>

        <div>
          <div className="nav-group-label">Resources</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {renderNavLink('/guide', <BookOpen size={16} />, 'Setup Guide', true)}
            {renderNavLink('/status', <Activity size={16} />, 'System Status', true)}
            {renderNavLink('/faq', <HelpCircle size={16} />, 'FAQ', true)}
          </div>
        </div>
      </nav>

      {/* Bottom Ecosystem Card */}
      <div className="sidebar-footer">
        <div
          className="liquid-glass liquid-glass-subtle rounded-xl"
          style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-strong)' }}>SyncInk Suite</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>Voice Engine v2.4</div>
          </div>
          <a
            href="https://discord.gg/rB6gNZaK9u"
            target="_blank"
            rel="noopener noreferrer"
            className="liquid-glass-btn liquid-btn-ghost btn-sm"
            style={{ padding: '4px 10px', minHeight: 28, fontSize: 11 }}
          >
            <span>Support</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </aside>
  );
};
