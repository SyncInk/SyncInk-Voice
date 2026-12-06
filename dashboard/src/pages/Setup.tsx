import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit2,
  Eye,
  Globe,
  Hash,
  Lock,
  MessageSquare,
  Mic,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Star,
  Trash2,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { Modal } from '../components/ui/Modal';
import { Switch } from '../components/ui/Switch';
import { LiquidButton, LiquidCluster, LiquidGlass } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry, fetchWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface DiscordChannel {
  id: string;
  name: string;
  type: number;
}

interface GuildSetup {
  _id: string;
  name: string;
  generatorChannelId: string | null;
  categoryId: string | null;
  channelNameTemplate: string;
  defaultUserLimit: number;
  defaultBitrate: number;
  defaultRegion: string | null;
  defaultStatus: string;
  autoTextChannel: boolean;
  welcomeMessage: string;
  isDefault: boolean;
  features: Record<string, boolean>;
  createdAt: string;
  isLegacy?: boolean;
  _channelName?: string;
  _categoryName?: string;
}

const BLANK_FEATURES: Record<string, boolean> = {
  rename: true,
  userLimit: true,
  status: true,
  lock: true,
  claim: true,
  ghost: true,
  transfer: true,
  permit: true,
  reject: true,
  invite: true,
  bitrate: true,
  region: true,
  nsfw: false,
  textChannel: true,
  requestToJoin: false,
};

const BLANK_SETUP: Omit<GuildSetup, '_id' | 'createdAt'> = {
  name: 'Join to Create',
  generatorChannelId: null,
  categoryId: null,
  channelNameTemplate: "{user}'s Room",
  defaultUserLimit: 0,
  defaultBitrate: 64,
  defaultRegion: null,
  defaultStatus: '',
  autoTextChannel: false,
  welcomeMessage: '',
  isDefault: false,
  features: { ...BLANK_FEATURES },
};

const REGIONS = [
  { value: '', label: 'Automatic (Closest RTC)' },
  { value: 'brazil', label: 'Brazil' },
  { value: 'hongkong', label: 'Hong Kong' },
  { value: 'india', label: 'India' },
  { value: 'japan', label: 'Japan' },
  { value: 'singapore', label: 'Singapore' },
  { value: 'sydney', label: 'Sydney' },
  { value: 'us-central', label: 'US Central' },
  { value: 'us-east', label: 'US East' },
  { value: 'us-south', label: 'US South' },
  { value: 'us-west', label: 'US West' },
];

const FEATURE_LIST: { key: string; label: string; icon: React.ElementType; desc: string }[] = [
  { key: 'rename', label: 'Rename Channel', icon: Edit2, desc: 'Allow room owners to rename channels' },
  { key: 'userLimit', label: 'User Limit', icon: Users, desc: 'Set participant limits' },
  { key: 'status', label: 'Channel Status', icon: MessageSquare, desc: 'Custom channel status messages' },
  { key: 'lock', label: 'Lock / Unlock', icon: Lock, desc: 'Restrict join permissions' },
  { key: 'claim', label: 'Claim Channel', icon: Star, desc: 'Allow claiming when enabled' },
  { key: 'ghost', label: 'Ghost Mode', icon: Eye, desc: 'Hide room from channel list' },
  { key: 'transfer', label: 'Transfer Ownership', icon: Shield, desc: 'Pass room host permissions' },
  { key: 'permit', label: 'Permit Users', icon: Check, desc: 'Grant entry to specific users' },
  { key: 'reject', label: 'Reject Users', icon: X, desc: 'Disconnect unwanted members' },
  { key: 'invite', label: 'Invite Control', icon: Plus, desc: 'Generate voice channel invites' },
  { key: 'bitrate', label: 'Bitrate Control', icon: Volume2, desc: 'Customize voice quality' },
  { key: 'region', label: 'Region Control', icon: Globe, desc: 'Override voice RTC region' },
  { key: 'nsfw', label: 'NSFW Toggle', icon: AlertTriangle, desc: 'Allow age-restricted flagging' },
  { key: 'textChannel', label: 'Text Channels', icon: Hash, desc: 'Allow linked text chat' },
  { key: 'requestToJoin', label: 'Request to Join', icon: MessageSquare, desc: 'Knock for access on locked rooms' },
];

interface Props {
  guildId: string | null;
  permLevel?: string;
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

export default function Setup({ guildId, permLevel, addToast }: Props) {
  const [setups, setSetups] = useState<GuildSetup[]>([]);
  const [channels, setChannels] = useState<DiscordChannel[]>([]);
  const [categories, setCategories] = useState<DiscordChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<null | (Omit<GuildSetup, '_id' | 'createdAt'> & { _id?: string })>(null);
  const [modalTab, setModalTab] = useState<'general' | 'defaults' | 'permissions' | 'automation'>('general');
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GuildSetup | null>(null);

  const canEdit = ['Developer', 'Owner', 'Administrator', 'Moderator', 'Staff'].includes(permLevel || '');

  const loadData = useCallback(async () => {
    if (!guildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFetchError(false);
    try {
      const [setupsRes, channelsRes] = await Promise.all([
        fetchJsonWithRetry<{ setups?: GuildSetup[] }>(`/api/guilds/${guildId}/setups`, { credentials: 'include' }),
        fetchJsonWithRetry<{
          categories?: DiscordChannel[];
          voice?: DiscordChannel[];
        }>(`/api/guilds/${guildId}/channels`, { credentials: 'include' }),
      ]);
      if (!setupsRes.ok || !channelsRes.ok) throw new Error('Failed to load setups');
      setSetups(setupsRes.data?.setups ?? []);
      setChannels(channelsRes.data?.voice ?? []);
      setCategories(channelsRes.data?.categories ?? []);
    } catch {
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  }, [guildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (data: Omit<GuildSetup, '_id' | 'createdAt'> & { _id?: string }) => {
    setModal({ ...data, features: { ...BLANK_FEATURES, ...(data.features ?? {}) } });
    setModalTab('general');
    setModalError('');
  };

  const handleSaveModal = async () => {
    if (!modal || !guildId) return;
    if (!modal.generatorChannelId) return setModalError('Please select a Generator Voice Channel.');
    if (!modal.categoryId) return setModalError('Please select a Target Category.');
    if (!modal.name.trim()) return setModalError('Setup name is required.');

    setSaving(true);
    setModalError('');
    try {
      const isEdit = Boolean(modal._id);
      const url = isEdit
        ? `/api/guilds/${guildId}/setups/${modal._id}`
        : `/api/guilds/${guildId}/setups`;
      const res = await fetchWithRetry(url, {
        method: isEdit ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modal),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save setup');

      setSetups((prev) => {
        const idx = prev.findIndex((s) => s._id === data.setup._id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = data.setup;
          return next;
        }
        return [...prev, data.setup];
      });
      addToast('success', isEdit ? 'Setup updated successfully!' : 'Setup created successfully!');
      setModal(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save setup');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (setup: GuildSetup) => {
    if (!guildId) return;
    try {
      const res = await fetchWithRetry(`/api/guilds/${guildId}/setups/${setup._id}/duplicate`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Duplicate failed');
      setSetups((prev) => [...prev, data.setup]);
      addToast('success', `Duplicated as "${data.setup.name}". Assign a unique generator channel.`);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to duplicate setup');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !guildId) return;
    try {
      const res = await fetchWithRetry(`/api/guilds/${guildId}/setups/${deleteTarget._id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error();
      setSetups((prev) => prev.filter((s) => s._id !== deleteTarget._id));
      addToast('success', `Deleted setup "${deleteTarget.name}".`);
    } catch {
      addToast('error', 'Failed to delete setup.');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (!guildId) {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 48 }}>
          <Settings size={40} style={{ color: 'var(--text-dim)', marginBottom: 12 }} />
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
          <div style={{ fontSize: 16, fontWeight: 600 }}>Failed to load Voice Setups</div>
          <LiquidButton tone="primary" className="btn-sm" onClick={loadData} style={{ marginTop: 14 }}>
            <RefreshCw size={13} />
            <span>Retry</span>
          </LiquidButton>
        </div>
      </div>
    );
  }

  const filtered = setups.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.channelNameTemplate.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="page-content">
      <InfoBanner message="Want step-by-step guidance wiring your first Join-to-Create hub? Ask in our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Voice Setups</h1>
          <p className="page-subtitle">
            Configure Join-to-Create generator voice channels, naming templates, and per-hub automation
          </p>
        </div>

        {canEdit && (
          <LiquidButton tone="primary" onClick={() => openModal(BLANK_SETUP)}>
            <Plus size={15} />
            <span>Create Setup</span>
          </LiquidButton>
        )}
      </div>

      {/* Filter Bar */}
      <div style={{ position: 'relative', marginBottom: 18, maxWidth: 420 }}>
        <Search
          size={15}
          style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
        />
        <input
          className="liquid-glass-input"
          style={{ paddingLeft: 38 }}
          placeholder="Search setups by name or room template..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Setups Grid */}
      {filtered.length === 0 ? (
        <LiquidGlass variant="surface" accent="blue" style={{ padding: 42, textAlign: 'center' }}>
          <Mic size={36} style={{ color: '#818cf8', marginBottom: 12 }} />
          <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--text-strong)' }}>
            {setups.length === 0 ? 'No Join-to-Create Setups Yet' : 'No matching setups'}
          </div>
          <p className="section-desc" style={{ maxWidth: 420, margin: '8px auto 20px' }}>
            Link an existing Discord voice channel as your generator hub so joining it creates private, auto-deleting rooms.
          </p>
          {canEdit && setups.length === 0 && (
            <LiquidButton tone="primary" onClick={() => openModal(BLANK_SETUP)}>
              <Plus size={14} />
              <span>Create First Setup</span>
            </LiquidButton>
          )}
        </LiquidGlass>
      ) : (
        <div className="grid-2">
          {filtered.map((setup) => {
            const genCh = channels.find((c) => c.id === setup.generatorChannelId);
            const cat = categories.find((c) => c.id === setup.categoryId);
            const activeFeatures = Object.values(setup.features ?? {}).filter(Boolean).length;

            return (
              <LiquidGlass
                key={setup._id}
                variant="surface"
                accent={setup.isDefault ? 'blue' : 'cyan'}
                className="setup-card card card-interactive"
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)' }}>
                        {setup.name}
                      </span>
                      {setup.isDefault && <span className="status-pill status-pill-blue">Default</span>}
                    </div>
                    <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: 4 }}>
                      Template: {setup.channelNameTemplate}
                    </div>
                  </div>

                  {canEdit && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => openModal(setup)}
                        title="Edit setup"
                        aria-label={`Edit ${setup.name}`}
                        className="liquid-glass-btn liquid-btn-ghost btn-sm"
                        style={{ padding: '6px 9px' }}
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(setup)}
                        title="Duplicate setup"
                        aria-label={`Duplicate ${setup.name}`}
                        className="liquid-glass-btn liquid-btn-ghost btn-sm"
                        style={{ padding: '6px 9px' }}
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(setup)}
                        title="Delete setup"
                        aria-label={`Delete ${setup.name}`}
                        className="liquid-glass-btn liquid-btn-danger btn-sm"
                        style={{ padding: '6px 9px' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      GENERATOR VC
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-strong)', marginTop: 2 }}>
                      {genCh ? genCh.name : setup._channelName || 'Unassigned'}
                    </div>
                  </div>
                  <div className="liquid-glass liquid-glass-subtle rounded-lg" style={{ padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      CATEGORY
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-strong)', marginTop: 2 }}>
                      {cat ? cat.name : setup._categoryName || 'Unassigned'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <span className="status-pill">
                    Limit: {setup.defaultUserLimit === 0 ? '∞' : setup.defaultUserLimit}
                  </span>
                  <span className="status-pill status-pill-cyan">
                    {setup.defaultBitrate} kbps
                  </span>
                  <span className="status-pill status-pill-emerald">
                    {activeFeatures}/{FEATURE_LIST.length} controls
                  </span>
                </div>
              </LiquidGlass>
            );
          })}
        </div>
      )}

      {/* Setup Wizard Modal */}
      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?._id ? `Edit "${modal.name}"` : 'Create Voice Setup'}
        subtitle="Changes synchronize immediately with Discord voice handlers"
        maxWidth={660}
        footer={
          <>
            <LiquidButton tone="ghost" className="btn-sm" onClick={() => setModal(null)}>
              Cancel
            </LiquidButton>
            <LiquidButton tone="primary" className="btn-sm" onClick={handleSaveModal} disabled={saving}>
              {saving ? 'Saving...' : modal?._id ? 'Update Setup' : 'Create Setup'}
            </LiquidButton>
          </>
        }
      >
        {modal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <LiquidCluster
              scrollable
              persistKey="setup-wizard-tabs"
              activeId={modalTab}
              onSelect={(id) => setModalTab(id as typeof modalTab)}
              items={[
                { id: 'general', label: <><Settings size={13} /> General</> },
                { id: 'defaults', label: <><Zap size={13} /> Defaults</> },
                { id: 'permissions', label: <><Shield size={13} /> Permissions</> },
                { id: 'automation', label: <><MessageSquare size={13} /> Automation</> },
              ]}
            />

            {modalError && (
              <div
                className="status-pill status-pill-danger"
                style={{ width: '100%', padding: '10px 14px', borderRadius: 12, justifyContent: 'flex-start' }}
              >
                <AlertTriangle size={14} />
                <span>{modalError}</span>
              </div>
            )}

            {modalTab === 'general' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label className="field-label">Setup Label</label>
                  <input
                    className="input-field"
                    maxLength={50}
                    value={modal.name}
                    onChange={(e) => setModal((m) => (m ? { ...m, name: e.target.value } : m))}
                    placeholder="e.g. Duo Gaming Hub"
                  />
                </div>
                <div className="grid-2">
                  <div>
                    <label className="field-label">Generator Voice Channel</label>
                    <select
                      className="select-field"
                      value={modal.generatorChannelId ?? ''}
                      onChange={(e) => setModal((m) => (m ? { ...m, generatorChannelId: e.target.value || null } : m))}
                    >
                      <option value="">Select voice channel...</option>
                      {channels.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Target Category</label>
                    <select
                      className="select-field"
                      value={modal.categoryId ?? ''}
                      onChange={(e) => setModal((m) => (m ? { ...m, categoryId: e.target.value || null } : m))}
                    >
                      <option value="">Select category...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div
                  className="liquid-glass liquid-glass-subtle rounded-xl"
                  style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>Default Server Setup</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Mark as primary fallback setup</div>
                  </div>
                  <Switch
                    checked={modal.isDefault}
                    onChange={(val) => setModal((m) => (m ? { ...m, isDefault: val } : m))}
                  />
                </div>
              </div>
            )}

            {modalTab === 'defaults' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label className="field-label">Channel Naming Template</label>
                  <input
                    className="input-field"
                    maxLength={80}
                    value={modal.channelNameTemplate}
                    onChange={(e) => setModal((m) => (m ? { ...m, channelNameTemplate: e.target.value } : m))}
                    placeholder="{user}'s Room"
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <label className="field-label" style={{ marginBottom: 0 }}>Default User Limit</label>
                    <span className="status-pill">{modal.defaultUserLimit === 0 ? 'Unlimited' : modal.defaultUserLimit}</span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    min={0}
                    max={99}
                    value={modal.defaultUserLimit}
                    onChange={(e) => setModal((m) => (m ? { ...m, defaultUserLimit: Number(e.target.value) } : m))}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <label className="field-label" style={{ marginBottom: 0 }}>Default Bitrate</label>
                    <span className="status-pill status-pill-cyan">{modal.defaultBitrate} kbps</span>
                  </div>
                  <input
                    type="range"
                    className="range-input"
                    min={8}
                    max={384}
                    value={modal.defaultBitrate}
                    onChange={(e) => setModal((m) => (m ? { ...m, defaultBitrate: Number(e.target.value) } : m))}
                  />
                </div>
                <div className="grid-2">
                  <div>
                    <label className="field-label">Default RTC Region</label>
                    <select
                      className="select-field"
                      value={modal.defaultRegion ?? ''}
                      onChange={(e) => setModal((m) => (m ? { ...m, defaultRegion: e.target.value || null } : m))}
                    >
                      {REGIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Default Voice Status</label>
                    <input
                      className="input-field"
                      maxLength={200}
                      value={modal.defaultStatus}
                      onChange={(e) => setModal((m) => (m ? { ...m, defaultStatus: e.target.value } : m))}
                      placeholder="Optional room status..."
                    />
                  </div>
                </div>
              </div>
            )}

            {modalTab === 'permissions' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    Choose which panel actions owners can access inside channels spawned by this setup
                  </span>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <LiquidButton
                      tone="ghost"
                      className="btn-sm"
                      onClick={() => {
                        const all = Object.fromEntries(FEATURE_LIST.map((f) => [f.key, true]));
                        setModal((m) => (m ? { ...m, features: all } : m));
                      }}
                    >
                      All On
                    </LiquidButton>
                    <LiquidButton
                      tone="ghost"
                      className="btn-sm"
                      onClick={() => {
                        const none = Object.fromEntries(FEATURE_LIST.map((f) => [f.key, false]));
                        setModal((m) => (m ? { ...m, features: none } : m));
                      }}
                    >
                      All Off
                    </LiquidButton>
                  </div>
                </div>

                <div className="grid-2">
                  {FEATURE_LIST.map((f) => {
                    const Icon = f.icon;
                    return (
                      <div
                        key={f.key}
                        className="liquid-glass liquid-glass-subtle rounded-xl"
                        style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <Icon size={14} style={{ color: '#818cf8', flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-strong)' }}>{f.label}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>{f.desc}</div>
                          </div>
                        </div>
                        <Switch
                          checked={Boolean(modal.features?.[f.key])}
                          onChange={(v) =>
                            setModal((m) => (m ? { ...m, features: { ...m.features, [f.key]: v } } : m))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {modalTab === 'automation' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div
                  className="liquid-glass liquid-glass-subtle rounded-xl"
                  style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>Auto Companion Text Channel</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Create an isolated text chat per spawned voice room</div>
                  </div>
                  <Switch
                    checked={modal.autoTextChannel}
                    onChange={(val) => setModal((m) => (m ? { ...m, autoTextChannel: val } : m))}
                  />
                </div>
                <div>
                  <label className="field-label">Welcome Embed / Panel Header</label>
                  <textarea
                    className="input-field"
                    rows={3}
                    maxLength={500}
                    style={{ resize: 'vertical', minHeight: 84 }}
                    value={modal.welcomeMessage}
                    onChange={(e) => setModal((m) => (m ? { ...m, welcomeMessage: e.target.value } : m))}
                    placeholder="Welcome to your private SyncInk room! Use the controls below to manage settings."
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Voice Setup?"
        subtitle="Existing temporary channels stay untouched until empty, but this generator stops spawning rooms."
        maxWidth={440}
        footer={
          <>
            <LiquidButton tone="ghost" className="btn-sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </LiquidButton>
            <LiquidButton tone="danger" className="btn-sm" onClick={handleDelete}>
              <Trash2 size={13} />
              <span>Delete Setup</span>
            </LiquidButton>
          </>
        }
      >
        <p style={{ fontSize: 13.5, color: 'var(--text-sub)', lineHeight: 1.55 }}>
          Are you sure you want to permanently remove setup{' '}
          <strong style={{ color: 'var(--text-strong)' }}>{deleteTarget?.name}</strong>?
        </p>
      </Modal>
    </div>
  );
}
