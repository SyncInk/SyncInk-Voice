import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, FileText, Hash, RefreshCw, RotateCcw } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { Switch } from '../components/ui/Switch';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { LiquidButton } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Props {
  guildId: string | null;
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

const LOGGING_EVENTS = [
  'channelCreated',
  'channelDeleted',
  'ownershipTransfer',
  'userMovement',
  'commandUsage',
  'interfaceUsage',
  'permissionChanges',
  'channelRenamed',
  'channelLocked',
  'channelUnlocked',
] as const;

const LOGGING_LABELS: Record<string, { label: string; desc: string }> = {
  channelCreated: { label: 'Channel Created', desc: 'Temp voice room spawned by a member' },
  channelDeleted: { label: 'Channel Deleted', desc: 'Room cleaned up automatically when empty' },
  ownershipTransfer: { label: 'Ownership Transfer', desc: 'Admin or system ownership handoffs' },
  userMovement: { label: 'User Movement', desc: 'Members joining or switching rooms' },
  commandUsage: { label: 'Command Usage', desc: 'Slash commands invoked for voice rooms' },
  interfaceUsage: { label: 'Interface Usage', desc: 'Control panel button & menu actions' },
  permissionChanges: { label: 'Permission Changes', desc: 'Permit, reject, and visibility edits' },
  channelRenamed: { label: 'Channel Renamed', desc: 'Room title edits saved to Discord' },
  channelLocked: { label: 'Channel Locked', desc: 'Connect permissions restricted' },
  channelUnlocked: { label: 'Channel Unlocked', desc: 'Connect permissions reopened' },
};

const INITIAL_STATE = {
  loggingChannelId: '',
  lfmChannelId: '',
  lfmMessage: '',
  loggingEnabled: false,
  loggingEvents: Object.fromEntries(LOGGING_EVENTS.map((e) => [e, true])) as Record<string, boolean>,
};

export default function Misc({ guildId, addToast }: Props) {
  const [saved, setSaved] = useState(INITIAL_STATE);
  const [state, setState] = useState(INITIAL_STATE);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [textChannels, setTextChannels] = useState<{ id: string; name: string; parentId: string | null }[]>([]);

  const hasChanges = JSON.stringify(saved) !== JSON.stringify(state);

  const loadData = useCallback(() => {
    if (!guildId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setFetchError(false);

    Promise.all([
      fetchJsonWithRetry<{ text?: { id: string; name: string; parentId: string | null }[] }>(
        `/api/guilds/${guildId}/channels`,
        { credentials: 'include' },
      ),
      fetchJsonWithRetry<{
        loggingChannelId?: string | null;
        lfmChannelId?: string | null;
        lfmMessage?: string;
        loggingEvents?: Record<string, boolean>;
      }>(`/api/guilds/${guildId}/logging`, { credentials: 'include' }),
    ])
      .then(([channelsRes, loggingRes]) => {
        if (!channelsRes.ok || !loggingRes.ok) throw new Error('Failed to load logging config');
        setTextChannels(channelsRes.data?.text ?? []);
        const next = {
          loggingChannelId: loggingRes.data?.loggingChannelId || '',
          lfmChannelId: loggingRes.data?.lfmChannelId || '',
          lfmMessage: loggingRes.data?.lfmMessage || '',
          loggingEnabled: Boolean(loggingRes.data?.loggingChannelId),
          loggingEvents: {
            ...INITIAL_STATE.loggingEvents,
            ...(loggingRes.data?.loggingEvents || {}),
          },
        };
        setSaved(next);
        setState(next);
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
        `/api/guilds/${guildId}/logging`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            loggingChannelId: state.loggingEnabled ? state.loggingChannelId : '',
            lfmChannelId: state.lfmChannelId,
            lfmMessage: state.lfmMessage,
            loggingEvents: state.loggingEnabled ? state.loggingEvents : {},
          }),
        },
      );
      if (!res.ok) throw new Error(res.data?.error || 'Failed to save configuration');
      setSaved({ ...state });
      addToast('success', 'Logging & LFM settings saved!');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (!guildId) {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 48 }}>
          <Hash size={40} style={{ color: 'var(--text-dim)', marginBottom: 12 }} />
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
          <div style={{ fontSize: 16, fontWeight: 600 }}>Unable to load Logging &amp; LFM settings</div>
          <p className="section-desc" style={{ marginBottom: 16 }}>
            Ensure the bot has access to channels in this server.
          </p>
          <LiquidButton tone="primary" className="btn-sm" onClick={loadData}>
            <RefreshCw size={13} />
            <span>Retry</span>
          </LiquidButton>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <InfoBanner message="Want audit trails routed cleanly or need help testing LFM? Ask in our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Logging &amp; LFM Announcements</h1>
          <p className="page-subtitle">
            Monitor voice channel activity and configure Looking For Members invitations
          </p>
        </div>
        <LiquidButton tone="glass" className="btn-sm" onClick={() => setState(INITIAL_STATE)}>
          <RotateCcw size={13} />
          <span>Reset Form</span>
        </LiquidButton>
      </div>

      {/* Audit Logging Card */}
      <div className="card liquid-glass liquid-glass-surface" style={{ marginBottom: 18 }}>
        <div
          className="section-block"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}
        >
          <div>
            <div className="section-label">
              <FileText size={16} style={{ color: '#818cf8' }} />
              <span>Voice Event Logging</span>
            </div>
            <p className="section-desc">Stream room lifecycle and moderation logs into a staff text channel.</p>
          </div>
          <Switch
            checked={state.loggingEnabled}
            onChange={(v) => setState((s) => ({ ...s, loggingEnabled: v }))}
            label="Enable audit logging"
          />
        </div>

        {state.loggingEnabled && (
          <>
            <div className="section-block">
              <label className="field-label" htmlFor="logging-channel-select">
                Destination Log Channel
              </label>
              <select
                id="logging-channel-select"
                className="select-field"
                value={state.loggingChannelId}
                onChange={(e) => setState((s) => ({ ...s, loggingChannelId: e.target.value }))}
              >
                <option value="">Select a text channel...</option>
                {textChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    # {ch.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="section-block">
              <div className="section-label" style={{ marginBottom: 12 }}>Tracked Events</div>
              <div className="grid-2">
                {LOGGING_EVENTS.map((evKey) => {
                  const meta = LOGGING_LABELS[evKey];
                  return (
                    <div
                      key={evKey}
                      className="liquid-glass liquid-glass-subtle rounded-xl"
                      style={{
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                          {meta.label}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{meta.desc}</div>
                      </div>
                      <Switch
                        checked={Boolean(state.loggingEvents[evKey])}
                        onChange={(val) =>
                          setState((s) => ({
                            ...s,
                            loggingEvents: { ...s.loggingEvents, [evKey]: val },
                          }))
                        }
                        label={meta.label}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* LFM Configuration Card */}
      <div className="card liquid-glass liquid-glass-surface">
        <div className="section-label" style={{ marginBottom: 4 }}>
          <Bell size={16} style={{ color: '#22d3ee' }} />
          <span>Looking For Members (LFM)</span>
        </div>
        <p className="section-desc" style={{ marginBottom: 16 }}>
          Allow room owners to broadcast an invite card inside a designated community LFM channel.
        </p>

        <div className="grid-2">
          <div>
            <label className="field-label" htmlFor="lfm-channel-select">
              LFM Target Channel
            </label>
            <select
              id="lfm-channel-select"
              className="select-field"
              value={state.lfmChannelId}
              onChange={(e) => setState((s) => ({ ...s, lfmChannelId: e.target.value }))}
            >
              <option value="">Disabled (No LFM Channel)</option>
              {textChannels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  # {ch.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="lfm-msg-input">
              Custom Announcement Format
            </label>
            <div className="input-with-counter">
              <input
                id="lfm-msg-input"
                className="input-field"
                style={{ paddingRight: 58 }}
                maxLength={250}
                value={state.lfmMessage}
                onChange={(e) => setState((s) => ({ ...s, lfmMessage: e.target.value }))}
                placeholder="{user} is looking for teammates in {channel}!"
              />
              <span className="input-counter">{state.lfmMessage.length}/250</span>
            </div>
          </div>
        </div>
      </div>

      <UnsavedBar
        show={hasChanges}
        saving={saving}
        onSave={handleSave}
        onReset={() => setState(saved)}
      />
    </div>
  );
}
