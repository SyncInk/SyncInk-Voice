import React, { useEffect, useState } from 'react';
import { Bot, Image as ImageIcon, Lock, RotateCcw, Save, Upload, User } from 'lucide-react';
import { InfoBanner } from '../components/layout/InfoBanner';
import { UnsavedBar } from '../components/ui/UnsavedBar';
import { LiquidButton, LiquidGlass } from '../components/liquid/LiquidSurface';
import { fetchJsonWithRetry, LOGO_URL } from '../api';
import { SkeletonCard } from '../components/ui/SkeletonLoader';

interface Props {
  guildId: string | null;
  permissionLevel: 'Developer' | 'Owner' | 'Administrator' | 'Moderator' | 'Staff' | 'Member';
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}

const CAN_EDIT: Record<Props['permissionLevel'], { nickname: boolean; bio: boolean; avatar: boolean }> = {
  Developer: { nickname: true, bio: true, avatar: true },
  Owner: { nickname: true, bio: true, avatar: true },
  Administrator: { nickname: true, bio: true, avatar: false },
  Moderator: { nickname: false, bio: false, avatar: false },
  Staff: { nickname: false, bio: false, avatar: false },
  Member: { nickname: false, bio: false, avatar: false },
};

const EMPTY_PROFILE = {
  nickname: '',
  bio: '',
  avatarUrl: '',
  serverAvatarUrl: '',
  defaultName: 'SyncInk Voice',
};

export default function BotProfile({ guildId, permissionLevel, addToast }: Props) {
  const [saved, setSaved] = useState(EMPTY_PROFILE);
  const [state, setState] = useState(EMPTY_PROFILE);
  const [serverAvatar, setServerAvatar] = useState('');
  const [serverBanner, setServerBanner] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);

  const perms = CAN_EDIT[permissionLevel] ?? CAN_EDIT.Member;
  const hasChanges = JSON.stringify(saved) !== JSON.stringify(state);

  useEffect(() => {
    if (!guildId) {
      setLoading(false);
      setSaved(EMPTY_PROFILE);
      setState(EMPTY_PROFILE);
      setServerAvatar('');
      setServerBanner('');
      return;
    }
    let mounted = true;
    setLoading(true);
    fetchJsonWithRetry<{
      nickname?: string;
      bio?: string;
      avatarUrl?: string;
      serverAvatarUrl?: string;
      serverBannerUrl?: string;
      defaultName?: string;
    }>(`/api/guilds/${guildId}/bot-profile`, { credentials: 'include' })
      .then(({ ok, data }) => {
        if (!mounted || !ok || !data) return;
        const prof = {
          nickname: data.nickname ?? '',
          bio: data.bio ?? '',
          avatarUrl: data.avatarUrl ?? '',
          serverAvatarUrl: data.serverAvatarUrl ?? '',
          defaultName: data.defaultName ?? 'SyncInk Voice',
        };
        setSaved(prof);
        setState(prof);
        setServerAvatar(data.serverAvatarUrl || '');
        setServerBanner(data.serverBannerUrl || '');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [guildId]);

  const handleSave = async () => {
    if (!guildId) return;
    setSaving(true);
    try {
      const res = await fetchJsonWithRetry<{ success?: boolean; error?: string }>(
        `/api/guilds/${guildId}/bot-profile`,
        {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nickname: state.nickname, bio: state.bio }),
        },
      );
      if (!res.ok) throw new Error(res.data?.error || 'Failed to save bot profile');
      setSaved({ ...state });
      addToast('success', 'Bot profile updated for this server!');
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Failed to save bot profile');
    } finally {
      setSaving(false);
    }
  };

  const processImage = (file: File, maxWidth: number, maxHeight: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL(file.type || 'image/png', 0.84));
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'banner',
  ) => {
    const file = e.target.files?.[0];
    if (!file || !guildId) return;
    if (file.size > 10 * 1024 * 1024) {
      addToast('error', 'File too large. Maximum size is 10MB.');
      return;
    }

    if (kind === 'avatar') setAvatarUploading(true);
    else setBannerUploading(true);

    try {
      const base64 = await processImage(
        file,
        kind === 'avatar' ? 512 : 1024,
        kind === 'avatar' ? 512 : 512,
      );
      const body = kind === 'avatar' ? { serverAvatar: base64 } : { serverBanner: base64 };
      const res = await fetchJsonWithRetry<{ success?: boolean; error?: string }>(
        `/api/guilds/${guildId}/branding`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw new Error(res.data?.error || 'Upload failed');
      if (kind === 'avatar') setServerAvatar(base64);
      else setServerBanner(base64);
      addToast('success', `Server ${kind === 'avatar' ? 'Avatar' : 'Banner'} updated!`);
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Upload failed');
    } finally {
      if (kind === 'avatar') setAvatarUploading(false);
      else setBannerUploading(false);
    }
  };

  if (!guildId) {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 48 }}>
          <User size={40} style={{ color: 'var(--text-dim)', marginBottom: 12 }} />
          <div style={{ fontSize: 16, fontWeight: 600 }}>Select a server from the sidebar</div>
        </div>
      </div>
    );
  }

  if (permissionLevel === 'Member' || permissionLevel === 'Moderator') {
    return (
      <div className="page-content">
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 48 }}>
          <Lock size={34} style={{ color: '#f87171', marginBottom: 12 }} />
          <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-strong)' }}>Access Restricted</div>
          <p className="section-desc" style={{ maxWidth: 380, margin: '8px auto 0' }}>
            Bot Profile settings require Administrator or Owner permissions. Signed in as{' '}
            <strong>{permissionLevel}</strong>.
          </p>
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

  const effectiveAvatar = serverAvatar || state.avatarUrl || LOGO_URL;
  const effectiveName = state.nickname.trim() || state.defaultName;

  return (
    <div className="page-content">
      <InfoBanner message="Want help tuning custom branding for your guild? Visit our" />

      <div className="page-header">
        <div>
          <h1 className="page-title">Bot Profile</h1>
          <p className="page-subtitle">
            Customize SyncInk Voice&apos;s nickname, bio, avatar, and banner for this server
          </p>
        </div>
        <LiquidButton
          tone="glass"
          className="btn-sm"
          disabled={!hasChanges || saving}
          onClick={() => setState(saved)}
        >
          <RotateCcw size={13} />
          <span>Revert</span>
        </LiquidButton>
      </div>

      {/* Live Discord Identity Card */}
      <LiquidGlass variant="elevated" accent="blue" style={{ marginBottom: 20, overflow: 'hidden', borderRadius: 18 }}>
        <div
          style={{
            height: 112,
            background: serverBanner
              ? `center / cover no-repeat url(${serverBanner})`
              : 'linear-gradient(125deg, rgba(88, 101, 242, 0.35), rgba(6, 182, 212, 0.22), rgba(15, 23, 42, 0.7))',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        />
        <div style={{ padding: '0 22px 22px', position: 'relative', zIndex: 4 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 14,
              marginTop: -36,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14 }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 9999,
                  overflow: 'hidden',
                  border: '4px solid #090c14',
                  background: '#050609',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                  flexShrink: 0,
                }}
              >
                <img src={effectiveAvatar} alt={effectiveName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ paddingBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-strong)' }}>
                    {effectiveName}
                  </span>
                  <span className="status-pill status-pill-blue">APP</span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  {state.bio.trim() || 'Dynamic temporary voice hubs & audio controls.'}
                </div>
              </div>
            </div>

            {perms.nickname && (
              <LiquidButton tone="primary" className="btn-sm" onClick={handleSave} disabled={!hasChanges || saving}>
                <Save size={13} />
                <span>{saving ? 'Saving...' : 'Save Identity'}</span>
              </LiquidButton>
            )}
          </div>
        </div>
      </LiquidGlass>

      {/* Identity Form + Media Uploads */}
      <div className="grid-2">
        <div className="card liquid-glass liquid-glass-surface">
          <div className="section-label" style={{ marginBottom: 14 }}>
            <Bot size={16} style={{ color: '#818cf8' }} />
            <span>Server Nickname &amp; Bio</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="field-label" htmlFor="bot-nickname">
                Server Nickname
              </label>
              <div className="input-with-counter">
                <input
                  id="bot-nickname"
                  className="input-field"
                  style={{ paddingRight: 52 }}
                  maxLength={32}
                  disabled={!perms.nickname}
                  value={state.nickname}
                  onChange={(e) => setState((s) => ({ ...s, nickname: e.target.value }))}
                  placeholder={state.defaultName}
                />
                <span className="input-counter">{state.nickname.length}/32</span>
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="bot-bio">
                Custom Embed Bio / Notes
              </label>
              <div className="input-with-counter">
                <input
                  id="bot-bio"
                  className="input-field"
                  style={{ paddingRight: 60 }}
                  maxLength={190}
                  disabled={!perms.bio}
                  value={state.bio}
                  onChange={(e) => setState((s) => ({ ...s, bio: e.target.value }))}
                  placeholder="Describe your server's voice hubs..."
                />
                <span className="input-counter">{state.bio.length}/190</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card liquid-glass liquid-glass-surface">
          <div className="section-label" style={{ marginBottom: 4 }}>
            <ImageIcon size={16} style={{ color: '#22d3ee' }} />
            <span>Server Avatar &amp; Banner</span>
          </div>
          <p className="section-desc" style={{ marginBottom: 16 }}>
            {perms.avatar
              ? 'Upload custom per-guild assets (auto-resized cleanly up to 10MB).'
              : 'Server asset uploads require Server Owner permissions.'}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label
              className="liquid-glass liquid-glass-subtle rounded-xl"
              style={{
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: perms.avatar ? 'pointer' : 'not-allowed',
                opacity: perms.avatar ? 1 : 0.55,
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                  Server Avatar (512×512)
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                  PNG, JPG, or WEBP
                </div>
              </div>
              <span className="liquid-glass-btn liquid-btn-glass btn-sm">
                <Upload size={13} />
                <span>{avatarUploading ? 'Uploading...' : 'Upload'}</span>
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={!perms.avatar || avatarUploading}
                onChange={(e) => handleUpload(e, 'avatar')}
                style={{ display: 'none' }}
              />
            </label>

            <label
              className="liquid-glass liquid-glass-subtle rounded-xl"
              style={{
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: perms.avatar ? 'pointer' : 'not-allowed',
                opacity: perms.avatar ? 1 : 0.55,
              }}
            >
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-strong)' }}>
                  Server Banner (1024×512)
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
                  16:8 widescreen header artwork
                </div>
              </div>
              <span className="liquid-glass-btn liquid-btn-glass btn-sm">
                <Upload size={13} />
                <span>{bannerUploading ? 'Uploading...' : 'Upload'}</span>
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={!perms.avatar || bannerUploading}
                onChange={(e) => handleUpload(e, 'banner')}
                style={{ display: 'none' }}
              />
            </label>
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
