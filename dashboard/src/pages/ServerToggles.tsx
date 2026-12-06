import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, Sliders, ToggleLeft } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { ThreeToggle } from '../components/ui/ThreeToggle';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { LiquidButton } from '../components/liquid/LiquidSurface';
import type { ToggleState } from '../types';
import { fetchJsonWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Props {
  guildId?: string | null;
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

interface SetupRecord {
  _id: string;
  name: string;
  features?: Record<string, boolean>;
}

const FEATURE_DEFS = [
  { key: 'rename', label: 'Rename Channel', desc: 'Allow room owners to customize their voice channel title' },
  { key: 'userLimit', label: 'User Limit', desc: 'Restrict maximum voice participants per channel' },
  { key: 'status', label: 'Channel Status', desc: 'Allow setting custom voice status messages' },
  { key: 'lock', label: 'Lock / Unlock', desc: 'Allow toggling public connect permissions' },
  { key: 'claim', label: 'Claim Channel', desc: 'Allow claiming ownership if permitted' },
  { key: 'ghost', label: 'Ghost / Hide Mode', desc: 'Allow hiding rooms from standard server members' },
  { key: 'transfer', label: 'Transfer Ownership', desc: 'Allow room owners to transfer host rights' },
  { key: 'permit', label: 'Permit Users', desc: 'Allow whitelisting specific friends into locked rooms' },
  { key: 'reject', label: 'Reject / Kick Users', desc: 'Allow removing disruptive users from temporary rooms' },
  { key: 'invite', label: 'Invite Links', desc: 'Create direct channel invite links from the panel' },
  { key: 'bitrate', label: 'Bitrate Control', desc: 'Adjust voice fidelity between 8 kbps and server maximum' },
  { key: 'region', label: 'RTC Region Override', desc: 'Switch voice server geographic region cleanly' },
  { key: 'nsfw', label: 'NSFW Mode Toggle', desc: 'Allow toggling age-restricted channel flags' },
  { key: 'textChannel', label: 'Companion Text Chat', desc: 'Generate a bound private text thread beside voice' },
  { key: 'requestToJoin', label: 'Request to Join', desc: 'Allow knocking for entry into locked voice rooms' },
] as const;

const buildInherit = () =>
  Object.fromEntries(FEATURE_DEFS.map((f) => [f.key, 'inherit' as ToggleState])) as Record<
    string,
    ToggleState
  >;

export default function ServerToggles({ guildId, addToast }: Props) {
  const [setups, setSetups] = useState<SetupRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(guildId));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Record<string, ToggleState>>(buildInherit);
  const [toggles, setToggles] = useState<Record<string, ToggleState>>(buildInherit);

  useEffect(() => {
    if (!guildId) {
      setSetups([]);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    fetchJsonWithRetry<{ setups?: SetupRecord[] }>(`/api/guilds/${guildId}/setups`, {
      credentials: 'include',
    })
      .then(({ ok, data }) => {
        if (!mounted || !ok) return;
        const list = data?.setups ?? [];
        setSetups(list);

        const derived: Record<string, ToggleState> = {};
        for (const f of FEATURE_DEFS) {
          if (list.length === 0) {
            derived[f.key] = 'inherit';
          } else {
            const vals = list.map((s) => (s.features?.[f.key] ?? true) === true);
            const allTrue = vals.every(Boolean);
            const allFalse = vals.every((v) => !v);
            derived[f.key] = allTrue ? 'enabled' : allFalse ? 'disabled' : 'inherit';
          }
        }
        setSaved(derived);
        setToggles(derived);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [guildId]);

  const hasChanges = JSON.stringify(saved) !== JSON.stringify(toggles);

  const handleSave = async () => {
    if (!guildId || setups.length === 0) {
      addToast('warning', 'Create at least one Voice Setup first so server toggles can apply.');
      return;
    }

    setSaving(true);
    try {
      const overrides: Record<string, boolean> = {};
      for (const [key, val] of Object.entries(toggles)) {
        if (val === 'enabled') overrides[key] = true;
        else if (val === 'disabled') overrides[key] = false;
      }

      if (Object.keys(overrides).length > 0) {
        const results = await Promise.all(
          setups.map((setup) =>
            fetchJsonWithRetry<{ success?: boolean; error?: string }>(
              `/api/guilds/${guildId}/setups/${setup._id}`,
              {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                  features: {
                    ...(setup.features ?? {}),
                    ...overrides,
                  },
                }),
              },
            ),
          ),
        );
        const failed = results.find((r) => !r.ok);
        if (failed) throw new Error(failed.data?.error || 'Failed to update setup policies');
      }

      setSaved({ ...toggles });
      addToast(
        'success',
        `Applied feature overrides across ${setups.length} voice setup${setups.length === 1 ? '' : 's'}!`,
      );
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to apply server toggles');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="page-content">
      <InfoBanner message="Want role-by-role permission overrides instead? Configure Role Toggles or ask in our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Server Feature Toggles</h1>
          <p className="page-subtitle">
            Batch-enable or lock voice panel capabilities across all setups in this server (
            {setups.length} setup{setups.length === 1 ? '' : 's'} active)
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Link to="/role-toggles" className="liquid-glass-btn liquid-btn-glass btn-sm">
            <Sliders size={13} />
            <span>Role Toggles</span>
          </Link>
          <Link to="/setup" className="liquid-glass-btn liquid-btn-ghost btn-sm">
            <Settings size={13} />
            <span>Edit Setups</span>
          </Link>
        </div>
      </div>

      {setups.length === 0 && (
        <div
          className="card liquid-glass liquid-glass-subtle"
          style={{ marginBottom: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
        >
          <div style={{ fontSize: 13, color: 'var(--text-sub)' }}>
            No Voice Setups exist in this server yet. Create a Join-to-Create setup to persist feature overrides.
          </div>
          <LiquidButton to="/setup" tone="primary" className="btn-sm">
            Open Voice Setups
          </LiquidButton>
        </div>
      )}

      <div className="card liquid-glass liquid-glass-surface">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
          <div className="section-label">
            <ToggleLeft size={16} style={{ color: '#22d3ee' }} />
            <span>Master Panel Matrix</span>
          </div>
          <span className="status-pill">Allow · Inherit Setup · Disable</span>
        </div>

        <div className="grid-2">
          {FEATURE_DEFS.map((f) => (
            <div
              key={f.key}
              className="liquid-glass liquid-glass-subtle rounded-xl"
              style={{
                padding: '13px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                  {f.label}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {f.desc}
                </div>
              </div>
              <ThreeToggle
                value={toggles[f.key] ?? 'inherit'}
                onChange={(val) => setToggles((prev) => ({ ...prev, [f.key]: val }))}
              />
            </div>
          ))}
        </div>
      </div>

      <UnsavedBar
        show={hasChanges}
        saving={saving}
        onSave={handleSave}
        onReset={() => setToggles(saved)}
      />
    </div>
  );
}
