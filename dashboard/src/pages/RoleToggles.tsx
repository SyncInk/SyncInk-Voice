import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Plus, RefreshCw, Search, Shield, Sliders, X } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { ThreeToggle } from '../components/ui/ThreeToggle';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { Modal } from '../components/ui/Modal';
import { LiquidButton } from '../components/liquid/LiquidSurface';
import type { ToggleState } from '../types';
import { fetchJsonWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Props {
  guildId: string | null;
  permLevel?: string;
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

interface DiscordRole {
  id: string;
  name: string;
  color: string;
  position: number;
  isOrphaned?: boolean;
}

const TOGGLE_FEATURES = [
  { key: 'channelName', label: 'Channel Name', desc: 'Rename temporary rooms' },
  { key: 'userLimit', label: 'User Limit', desc: 'Adjust participant capacity' },
  { key: 'channelStatus', label: 'Channel Status', desc: 'Set custom voice status' },
  { key: 'channelLock', label: 'Channel Lock', desc: 'Lock / unlock access' },
  { key: 'channelClaim', label: 'Channel Claim', desc: 'Claim idle channels' },
  { key: 'rejectUsers', label: 'Reject Users', desc: 'Disconnect or ban members' },
  { key: 'permitUsers', label: 'Permit Users', desc: 'Allow whitelisted members' },
  { key: 'ghostMode', label: 'Ghost Mode', desc: 'Hide room from channel list' },
  { key: 'lfmSystem', label: 'LFM System', desc: 'Broadcast LFM invites' },
  { key: 'textChannel', label: 'Text Channel', desc: 'Create bound text chat' },
  { key: 'bitrateControl', label: 'Bitrate Control', desc: 'Tune audio fidelity' },
  { key: 'inviteControl', label: 'Invite Control', desc: 'Generate voice invites' },
  { key: 'nsfwToggle', label: 'NSFW Toggle', desc: 'Toggle age-restricted flag' },
  { key: 'regionControl', label: 'Region Control', desc: 'Switch RTC server region' },
  { key: 'channelTransfer', label: 'Channel Transfer', desc: 'Hand over room host' },
  { key: 'channelRequest', label: 'Channel Request', desc: 'Request entry to locked rooms' },
];

const defaultToggles = () =>
  Object.fromEntries(TOGGLE_FEATURES.map((f) => [f.key, 'inherit' as ToggleState])) as Record<
    string,
    ToggleState
  >;

export default function RoleToggles({ guildId, permLevel, addToast }: Props) {
  const [allRoles, setAllRoles] = useState<DiscordRole[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Record<string, ToggleState>>>(new Map());
  const [savedProfiles, setSavedProfiles] = useState<Map<string, Record<string, ToggleState>>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [fetchError, setFetchError] = useState(false);

  const canEdit = permLevel === 'Owner' || permLevel === 'Administrator' || permLevel === 'Developer';

  const loadData = useCallback(() => {
    if (!guildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFetchError(false);

    Promise.all([
      fetchJsonWithRetry<{ roles?: DiscordRole[] }>(`/api/guilds/${guildId}/roles`, { credentials: 'include' }),
      fetchJsonWithRetry<{ roleToggles?: Record<string, Record<string, ToggleState>> }>(
        `/api/guilds/${guildId}/role-toggles`,
        { credentials: 'include' },
      ),
    ])
      .then(([rolesRes, togglesRes]) => {
        if (!rolesRes.ok || !togglesRes.ok) throw new Error('Failed to load roles');
        setAllRoles(rolesRes.data?.roles ?? []);
        const map = new Map<string, Record<string, ToggleState>>();
        const rt = togglesRes.data?.roleToggles ?? {};
        for (const [rId, val] of Object.entries(rt)) {
          map.set(rId, val);
        }
        setProfiles(map);
        setSavedProfiles(new Map(map));
        const firstKey = map.keys().next().value ?? null;
        setSelectedId(firstKey);
      })
      .catch(() => setFetchError(true))
      .finally(() => setLoading(false));
  }, [guildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const hasChanges = JSON.stringify([...profiles]) !== JSON.stringify([...savedProfiles]);

  const addableRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return allRoles
      .filter((r) => !profiles.has(r.id))
      .filter((r) => (!q ? true : r.name.toLowerCase().includes(q)));
  }, [allRoles, profiles, roleSearch]);

  const addRole = (roleId: string) => {
    setProfiles((p) => {
      const m = new Map(p);
      m.set(roleId, defaultToggles());
      return m;
    });
    setSelectedId(roleId);
    setShowAdd(false);
    setRoleSearch('');
  };

  const removeRole = (roleId: string) => {
    setProfiles((p) => {
      const m = new Map(p);
      m.delete(roleId);
      if (selectedId === roleId) {
        setSelectedId(m.keys().next().value ?? null);
      }
      return m;
    });
  };

  const setToggle = (key: string, val: ToggleState) => {
    if (!selectedId || !canEdit) return;
    setProfiles((p) => {
      const m = new Map(p);
      const cur = m.get(selectedId) ?? defaultToggles();
      m.set(selectedId, { ...cur, [key]: val });
      return m;
    });
  };

  const handleSave = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      const obj = Object.fromEntries(profiles);
      const res = await fetchJsonWithRetry<{ success?: boolean; error?: string }>(
        `/api/guilds/${guildId}/role-toggles`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ roleToggles: obj }),
        },
      );
      if (!res.ok) throw new Error(res.data?.error || 'Failed to save role overrides');
      setSavedProfiles(new Map(profiles));
      addToast('success', 'Role overrides saved!');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save role toggles');
    } finally {
      setSaving(false);
    }
  };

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
          <div style={{ fontSize: 16, fontWeight: 600 }}>Failed to load role permissions</div>
          <LiquidButton tone="primary" className="btn-sm" onClick={loadData} style={{ marginTop: 14 }}>
            <RefreshCw size={13} />
            <span>Retry</span>
          </LiquidButton>
        </div>
      </div>
    );
  }

  const profileIds = Array.from(profiles.keys());
  const selectedRole = selectedId ? allRoles.find((r) => r.id === selectedId) : null;
  const selectedToggles = selectedId ? profiles.get(selectedId) ?? defaultToggles() : null;

  return (
    <div className="page-content">
      <InfoBanner message="Role overrides supersede server defaults for holders of that role. Questions? Ask in our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Role Feature Overrides</h1>
          <p className="page-subtitle">
            Configure custom voice room capabilities per Discord role (e.g., VIP, Booster, Staff)
          </p>
        </div>
        {canEdit ? (
          <LiquidButton tone="primary" className="btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} />
            <span>Add Role Override</span>
          </LiquidButton>
        ) : (
          <span className="status-pill status-pill-amber">
            <Lock size={12} />
            <span>View Only ({permLevel})</span>
          </span>
        )}
      </div>

      {profileIds.length === 0 ? (
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 44 }}>
          <Sliders size={34} style={{ color: '#a78bfa', marginBottom: 12 }} />
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)' }}>
            No role profiles configured yet
          </div>
          <p className="section-desc" style={{ maxWidth: 420, margin: '6px auto 18px' }}>
            Grant Boosters extended bitrates, or lock sensitive toggles cleanly per Discord role.
          </p>
          {canEdit && (
            <LiquidButton tone="primary" onClick={() => setShowAdd(true)}>
              <Plus size={14} />
              <span>Add First Role</span>
            </LiquidButton>
          )}
        </div>
      ) : (
        <div className="split-panel-layout">
          {/* Role List Column (Stacks cleanly above matrix on mobile!) */}
          <div className="card liquid-glass liquid-glass-surface" style={{ padding: 14 }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)', padding: '2px 6px 10px' }}>
              Configured Roles ({profileIds.length})
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {profileIds.map((rId) => {
                const role = allRoles.find((r) => r.id === rId);
                const active = selectedId === rId;
                return (
                  <div
                    key={rId}
                    className={`guild-option ${active ? 'active' : ''}`}
                    style={{ justifyContent: 'space-between', cursor: 'pointer' }}
                    onClick={() => setSelectedId(rId)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 9999,
                          background: role?.color && role.color !== '#000000' ? role.color : '#818cf8',
                          flexShrink: 0,
                        }}
                      />
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: active ? 600 : 500,
                          color: active ? 'var(--text-strong)' : 'var(--text-sub)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {role?.name || `Role ${rId}`}
                      </span>
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`Remove ${role?.name || rId}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeRole(rId);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-dim)',
                          cursor: 'pointer',
                          padding: 4,
                          display: 'inline-flex',
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Toggle Matrix */}
          <div className="card liquid-glass liquid-glass-surface">
            {selectedId && selectedToggles ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    paddingBottom: 14,
                    marginBottom: 14,
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <div>
                    <div className="section-label">
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 9999,
                          background:
                            selectedRole?.color && selectedRole.color !== '#000000'
                              ? selectedRole.color
                              : '#818cf8',
                        }}
                      />
                      <span>@{selectedRole?.name || selectedId}</span>
                    </div>
                    <div className="section-desc">Allow, Inherit Server Setup, or Deny individually</div>
                  </div>
                  {canEdit && (
                    <LiquidButton
                      tone="ghost"
                      className="btn-sm"
                      onClick={() => {
                        setProfiles((p) => {
                          const m = new Map(p);
                          m.set(selectedId, defaultToggles());
                          return m;
                        });
                      }}
                    >
                      Set All Inherit
                    </LiquidButton>
                  )}
                </div>

                <div className="grid-2">
                  {TOGGLE_FEATURES.map((f) => (
                    <div
                      key={f.key}
                      className="liquid-glass liquid-glass-subtle rounded-xl"
                      style={{
                        padding: '12px 13px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-strong)' }}>
                          {f.label}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{f.desc}</div>
                      </div>
                      <ThreeToggle
                        disabled={!canEdit}
                        value={selectedToggles[f.key] ?? 'inherit'}
                        onChange={(val) => setToggle(f.key, val)}
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Add Role Modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add Role Override"
        subtitle="Pick a server role to customize its temporary voice permissions"
        maxWidth={460}
      >
        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search
            size={14}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
          />
          <input
            className="input-field"
            style={{ paddingLeft: 34 }}
            placeholder="Search roles..."
            value={roleSearch}
            onChange={(e) => setRoleSearch(e.target.value)}
            autoFocus
          />
        </div>
        <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {addableRoles.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              No remaining matching roles found.
            </div>
          ) : (
            addableRoles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => addRole(role.id)}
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

      <UnsavedBar
        show={hasChanges}
        saving={saving}
        onSave={handleSave}
        onReset={() => setProfiles(new Map(savedProfiles))}
      />
    </div>
  );
}
