import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { Modal } from '../components/ui/Modal';
import { LiquidButton } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Role {
  id: string;
  name: string;
  color: string;
  position: number;
  permissions?: string;
}

interface AccessManagerProps {
  guildId: string | null;
  permissionLevel: 'Developer' | 'Owner' | 'Administrator' | 'Moderator' | 'Staff' | 'Member';
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

export type AccessLevel = 'low' | 'medium' | 'high' | 'critical' | 'developer';

export interface IAccessRole {
  roleId: string;
  level: AccessLevel;
}

const ACCESS_LEVEL_META: Record<
  AccessLevel,
  { label: string; description: string; tone: string; iconUrl: string; gradientText?: string }
> = {
  developer: {
    label: 'Developer',
    description: 'Full configuration access including server rules and branding.',
    tone: '#60a5fa',
    iconUrl: 'https://cdn.discordapp.com/emojis/1519379532409344142.png',
    gradientText: 'linear-gradient(90deg, #60a5fa 0%, #a78bfa 50%, #f472b6 100%)',
  },
  critical: {
    label: 'Owner',
    description: 'Unrestricted console administration and identity controls.',
    tone: '#f472b6',
    iconUrl: 'https://cdn.discordapp.com/emojis/1513803214674464788.webp?size=40',
    gradientText: 'linear-gradient(90deg, #a78bfa 0%, #f472b6 50%, #fb923c 100%)',
  },
  high: {
    label: 'Administrator',
    description: 'Manage setups, toggles, access rules, and logs.',
    tone: '#f87171',
    iconUrl: 'https://cdn.discordapp.com/emojis/1518924309668823160.webp?size=40',
  },
  medium: {
    label: 'Moderator',
    description: 'Manage voice room setups and moderation logs.',
    tone: '#22d3ee',
    iconUrl: 'https://cdn.discordapp.com/emojis/1518924931482779809.webp?size=40',
  },
  low: {
    label: 'Staff',
    description: 'Access UI personalization and personal defaults.',
    tone: '#818cf8',
    iconUrl: 'https://cdn.discordapp.com/emojis/1513328514529624185.webp?size=40',
  },
};

const TIER_ORDER: AccessLevel[] = ['developer', 'critical', 'high', 'medium', 'low'];

const ADMIN_MASK = 1n << 3n;
const MANAGE_GUILD_MASK = 1n << 5n;

const safePermissions = (value?: string) => {
  if (!value) return 0n;
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
};

const getSuggestedLevel = (role: Role, allRoles: Role[]): AccessLevel => {
  const name = role.name.toLowerCase();
  const perms = safePermissions(role.permissions);
  if (name.includes('dev')) return 'developer';
  if (name.includes('owner')) return 'critical';
  if (name.includes('admin') || (perms & ADMIN_MASK) === ADMIN_MASK) return 'critical';
  if (name.includes('mod') || name.includes('manager') || (perms & MANAGE_GUILD_MASK) === MANAGE_GUILD_MASK)
    return 'high';
  const index = allRoles.findIndex((r) => r.id === role.id);
  const ratio = index >= 0 ? index / Math.max(allRoles.length, 1) : 1;
  if (ratio < 0.25) return 'high';
  if (ratio < 0.55) return 'medium';
  return 'low';
};

export default function AccessManager({ guildId, permissionLevel, addToast }: AccessManagerProps) {
  const [allowedRoles, setAllowedRoles] = useState<IAccessRole[]>([]);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [fetchError, setFetchError] = useState(false);

  const loadData = useCallback(() => {
    if (!guildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFetchError(false);

    Promise.all([
      fetchJsonWithRetry<{ roles?: Role[] }>(`/api/guilds/${guildId}/roles`, { credentials: 'include' }),
      fetchJsonWithRetry<{ allowedRoles?: IAccessRole[] }>(`/api/guilds/${guildId}/access`, { credentials: 'include' }),
    ])
      .then(([rolesRes, accessRes]) => {
        if (!rolesRes.ok || !accessRes.ok) throw new Error('Failed to load access control');
        setAllRoles(rolesRes.data?.roles ?? []);
        setAllowedRoles(accessRes.data?.allowedRoles ?? []);
      })
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [guildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      const res = await fetchJsonWithRetry<{ success?: boolean; error?: string }>(
        `/api/guilds/${guildId}/access`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ allowedRoles }),
        },
      );
      if (!res.ok) throw new Error(res.data?.error || 'Failed to save access rules');
      addToast('success', 'Dashboard access rules saved!');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save access rules');
    } finally {
      setSaving(false);
    }
  };

  const unassignedRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return allRoles
      .filter((r) => !allowedRoles.some((a) => a.roleId === r.id))
      .filter((r) => (!q ? true : r.name.toLowerCase().includes(q)));
  }, [allRoles, allowedRoles, roleSearch]);

  if (!guildId) {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 48 }}>
          <Shield size={40} style={{ color: 'var(--text-dim)', marginBottom: 12 }} />
          <div style={{ fontSize: 16, fontWeight: 600 }}>Select a server from the sidebar</div>
        </div>
      </div>
    );
  }

  if (permissionLevel !== 'Developer' && permissionLevel !== 'Owner' && permissionLevel !== 'Administrator') {
    return (
      <div className="page-content">
        <InfoBanner message="Administrator or Owner permissions are required to manage role access." />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="page-content">
        <SkeletonCard />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 40 }}>
          <AlertTriangle size={34} style={{ color: '#f87171', marginBottom: 10 }} />
          <div style={{ fontSize: 16, fontWeight: 600 }}>Failed to load dashboard access rules</div>
          <LiquidButton tone="primary" className="btn-sm" onClick={loadData} style={{ marginTop: 14 }}>
            <RefreshCw size={13} />
            <span>Retry</span>
          </LiquidButton>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <InfoBanner message="Owner and Administrator permissions are inherited automatically. Need help? Visit our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard Access Manager</h1>
          <p className="page-subtitle">
            Delegate web dashboard access cleanly by assigning Discord roles to permission tiers
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <LiquidButton tone="glass" className="btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} />
            <span>Add Role</span>
          </LiquidButton>
          <LiquidButton tone="primary" className="btn-sm" onClick={handleSave} disabled={saving}>
            <Save size={14} />
            <span>{saving ? 'Saving...' : 'Save Access Rules'}</span>
          </LiquidButton>
        </div>
      </div>

      {/* 5-Tier Overview Grid (5 col PC -> 3 col tablet -> 1 col mobile) */}
      <div className="tiers-grid" style={{ marginBottom: 22 }}>
        {TIER_ORDER.map((tierKey) => {
          const meta = ACCESS_LEVEL_META[tierKey];
          const count = allowedRoles.filter((r) => r.level === tierKey).length;
          return (
            <div key={tierKey} className="tier-card liquid-glass liquid-glass-surface rounded-2xl" style={{ padding: 15 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <img src={meta.iconUrl} alt={meta.label} style={{ width: 16, height: 16, objectFit: 'contain' }} />
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: meta.tone,
                      ...(meta.gradientText
                        ? {
                            background: meta.gradientText,
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                          }
                        : {}),
                    }}
                  >
                    {meta.label}
                  </span>
                </div>
                <span className="status-pill tabular-nums" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                  {count}
                </span>
              </div>
              <p style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                {meta.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Whitelisted Roles List */}
      <div className="card liquid-glass liquid-glass-surface">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div className="section-label">
            <ShieldCheck size={16} style={{ color: '#34d399' }} />
            <span>Whitelisted Discord Roles</span>
          </div>
          <span className="status-pill tabular-nums">{allowedRoles.length} assigned</span>
        </div>

        {allowedRoles.length === 0 ? (
          <div
            className="liquid-glass liquid-glass-subtle rounded-xl"
            style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}
          >
            <p style={{ fontSize: 13.5 }}>
              No custom roles whitelisted yet. Only Discord Owners and Administrators can open this console.
            </p>
            <LiquidButton tone="primary" className="btn-sm" onClick={() => setShowAdd(true)} style={{ marginTop: 14 }}>
              <Plus size={14} />
              <span>Whitelist First Role</span>
            </LiquidButton>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {allowedRoles.map((entry) => {
              const role = allRoles.find((r) => r.id === entry.roleId);
              return (
                <div
                  key={entry.roleId}
                  className="liquid-glass liquid-glass-subtle rounded-xl"
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 9999,
                        background: role?.color && role.color !== '#000000' ? role.color : '#818cf8',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                        {role?.name || `Role ${entry.roleId}`}
                      </div>
                      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                        {entry.roleId}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <select
                      className="select-field"
                      style={{ width: 'auto', minWidth: 150, padding: '6px 12px', minHeight: 34, fontSize: 12.5 }}
                      value={entry.level}
                      onChange={(e) => {
                        const lvl = e.target.value as AccessLevel;
                        setAllowedRoles((prev) =>
                          prev.map((r) => (r.roleId === entry.roleId ? { ...r, level: lvl } : r)),
                        );
                      }}
                    >
                      {TIER_ORDER.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {ACCESS_LEVEL_META[lvl].label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setAllowedRoles((prev) => prev.filter((r) => r.roleId !== entry.roleId))}
                      aria-label="Remove role"
                      className="motion-btn-smooth"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9999,
                        border: '1px solid rgba(248, 113, 113, 0.25)',
                        background: 'rgba(239, 68, 68, 0.14)',
                        color: '#fca5a5',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Role Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Whitelist Discord Role"
        subtitle="Select a server role to grant tiered SyncInk Voice dashboard access"
        maxWidth={480}
      >
        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search
            size={14}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
          />
          <input
            className="input-field"
            style={{ paddingLeft: 34 }}
            placeholder="Search server roles..."
            value={roleSearch}
            onChange={(e) => setRoleSearch(e.target.value)}
            autoFocus
          />
        </div>

        <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {unassignedRoles.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              No matching unassigned roles found.
            </div>
          ) : (
            unassignedRoles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => {
                  const suggested = getSuggestedLevel(role, allRoles);
                  setAllowedRoles((prev) => [...prev, { roleId: role.id, level: suggested }]);
                  setShowAdd(false);
                  setRoleSearch('');
                }}
                className="guild-option liquid-glass liquid-glass-subtle"
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 9999,
                    background: role.color && role.color !== '#000000' ? role.color : '#818cf8',
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: 'var(--text-strong)' }}>
                  @{role.name}
                </span>
                <Plus size={14} style={{ color: '#818cf8' }} />
              </button>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
