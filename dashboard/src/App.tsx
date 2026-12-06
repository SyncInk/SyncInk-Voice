import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { LogOut } from 'lucide-react';
import { useToast } from './hooks/useToast';
import { ToastContainer } from './components/ui/Toast';
import { Modal } from './components/ui/Modal';
import { Sidebar, NAV_ACCESS, type PermLevel } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { PublicFooter } from './components/layout/PublicFooter';
import { LiquidProvider } from './components/liquid/LiquidProvider';
import { LiquidButton, LiquidGlass } from './components/liquid/LiquidSurface';
import { transition } from './lib/motion-tokens';
import LoginPage from './pages/Login';
import Home from './pages/Home';
import Setup from './pages/Setup';
import ServerToggles from './pages/ServerToggles';
import RoleToggles from './pages/RoleToggles';
import Misc from './pages/Misc';
import BotProfile from './pages/BotProfile';
import GlobalProfile from './pages/GlobalProfile';
import Interface, { applyPrefs } from './pages/Interface';
import AccessManager from './pages/AccessManager';
import Guide from './pages/Guide';
import InviteBot from './pages/InviteBot';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import FAQ from './pages/FAQ';
import Status from './pages/Status';
import type { Guild } from './types';
import { fetchJsonWithRetry, fetchWithRetry, resolveApiUrl, setAuthToken, LOGO_URL } from './api';
import './index.css';

interface AuthUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string;
}

const API = {
  async session(): Promise<AuthUser | null> {
    try {
      const res = await fetchJsonWithRetry<{
        authenticated: boolean;
        token?: string;
        user: AuthUser;
      }>('/api/auth/session');
      if (res.ok && res.data?.authenticated && res.data.user) {
        if (res.data.token) {
          setAuthToken(res.data.token);
        }
        return res.data.user;
      }
      return null;
    } catch {
      return null;
    }
  },
  async guilds(): Promise<Guild[]> {
    try {
      const res = await fetchJsonWithRetry<{
        guilds?: Array<{
          id: string;
          name: string;
          iconUrl: string | null;
          botConnected: boolean;
          permissionLevel?: string;
        }>;
      }>('/api/guilds');
      if (!res.ok || !res.data) return [];
      return (res.data.guilds ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        icon: g.iconUrl ? g.iconUrl.match(/icons\/\d+\/([^.?]+)/)?.[1] ?? null : null,
        owner: g.permissionLevel === 'Owner',
        permissions: '0',
        permissionLevel:
          (g.permissionLevel as 'Developer' | 'Owner' | 'Administrator' | 'Moderator' | 'Staff' | 'Member') ??
          'Member',
        botPresent: g.botConnected,
      }));
    } catch {
      return [];
    }
  },
  async logout() {
    try {
      await fetchWithRetry('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
  },
};

const pv = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};

function ProtectedRoute({
  children,
  path,
  permLevel,
}: {
  children: React.ReactNode;
  path: string;
  permLevel: PermLevel;
}) {
  const allowed = NAV_ACCESS[path]?.[permLevel] ?? false;
  if (!allowed) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function PublicLayout({
  children,
  user,
  onLogout,
}: {
  children: React.ReactNode;
  user?: AuthUser | null;
  onLogout?: () => void;
}) {
  return (
    <div className="public-shell">
      <Topbar user={user || undefined} onLogout={onLogout} isPublic />
      <main className="public-shell-main">{children}</main>
      <PublicFooter />
    </div>
  );
}

const getBasename = () => {
  if (typeof window !== 'undefined') {
    if (window.location.pathname.startsWith('/dashboard/voice')) {
      return '/dashboard/voice';
    }
  }
  return '';
};

function DashboardLayout({
  user,
  guilds,
  selectedGuild,
  onSelectGuild,
  onLogout,
  addToast,
}: {
  user: AuthUser;
  guilds: Guild[];
  selectedGuild: Guild | null;
  onSelectGuild: (g: Guild) => void;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'warning' | 'info', msg: string) => void;
}) {
  const permLevel = (selectedGuild?.permissionLevel as PermLevel) ?? 'Member';
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-layout">
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'visible' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />
      <Sidebar
        guilds={guilds}
        selectedGuild={selectedGuild}
        onSelectGuild={(g) => {
          onSelectGuild(g);
          setMobileOpen(false);
        }}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="main-content">
        <Topbar user={user} onLogout={onLogout} onMobileToggle={() => setMobileOpen((o) => !o)} />
        <AnimatePresence mode="wait">
          <Routes key={selectedGuild?.id || 'empty'}>
            <Route
              path="/"
              element={
                <motion.div key="home" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                  <Home
                    guildId={selectedGuild?.id ?? null}
                    guildName={selectedGuild?.name ?? 'your server'}
                    botPresent={Boolean(selectedGuild?.botPresent)}
                    permLevel={permLevel}
                    managedCount={guilds.length}
                  />
                </motion.div>
              }
            />
            <Route
              path="/setup"
              element={
                <ProtectedRoute path="/setup" permLevel={permLevel}>
                  <motion.div key="setup" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <Setup guildId={selectedGuild?.id ?? null} permLevel={permLevel} addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/server-toggles"
              element={
                <ProtectedRoute path="/server-toggles" permLevel={permLevel}>
                  <motion.div key="st" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <ServerToggles guildId={selectedGuild?.id ?? null} addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/role-toggles"
              element={
                <ProtectedRoute path="/role-toggles" permLevel={permLevel}>
                  <motion.div key="rt" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <RoleToggles guildId={selectedGuild?.id ?? null} permLevel={permLevel} addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/misc"
              element={
                <ProtectedRoute path="/misc" permLevel={permLevel}>
                  <motion.div key="misc" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <Misc guildId={selectedGuild?.id ?? null} addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bot-profile"
              element={
                <ProtectedRoute path="/bot-profile" permLevel={permLevel}>
                  <motion.div key="bp" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <BotProfile
                      guildId={selectedGuild?.id ?? null}
                      permissionLevel={selectedGuild?.permissionLevel ?? 'Member'}
                      addToast={addToast}
                    />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/global-profile"
              element={
                <ProtectedRoute path="/global-profile" permLevel={permLevel}>
                  <motion.div key="gp" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <GlobalProfile addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/access"
              element={
                <ProtectedRoute path="/access" permLevel={permLevel}>
                  <motion.div key="access" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <AccessManager
                      guildId={selectedGuild?.id ?? null}
                      permissionLevel={selectedGuild?.permissionLevel ?? 'Member'}
                      addToast={addToast}
                    />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/interface"
              element={
                <ProtectedRoute path="/interface" permLevel={permLevel}>
                  <motion.div key="iface" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <Interface addToast={addToast} />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/invite"
              element={
                <ProtectedRoute path="/invite" permLevel={permLevel}>
                  <motion.div key="invite" variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                    <InviteBot />
                  </motion.div>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [selectedGuild, setSelectedGuild] = useState<Guild | null>(null);
  const [loading, setLoading] = useState(true);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { toasts, addToast, removeToast } = useToast();

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hostname.endsWith('.onrender.com')) {
      const search = window.location.search || '';
      const hash = window.location.hash || '';
      window.location.replace(`https://syncink.site/dashboard/voice${search}${hash}`);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('syncink_prefs');
      if (raw) applyPrefs(JSON.parse(raw));
    } catch {
      // ignore invalid stored prefs
    }
  }, []);

  useEffect(() => {
    if (guilds.length === 0) {
      setSelectedGuild(null);
      return;
    }

    setSelectedGuild((current) => {
      const savedId = localStorage.getItem('syncink_selected_guild');
      const next =
        guilds.find((g) => g.id === current?.id) ??
        guilds.find((g) => g.id === savedId) ??
        guilds[0];
      return next ?? null;
    });
  }, [guilds]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginStatus = params.get('login');
    const tokenFromUrl = params.get('token');

    if (tokenFromUrl) {
      setAuthToken(tokenFromUrl);
    }

    API.session().then(async (u) => {
      if (u) {
        setUser(u);
        const gs = await API.guilds();
        setGuilds(gs);
        if (gs.length > 0) {
          const savedId = localStorage.getItem('syncink_selected_guild');
          const found = gs.find((g) => g.id === savedId);
          setSelectedGuild(found || gs[0]);
        }
        if (loginStatus === 'success') {
          const cleanPath =
            window.location.pathname && window.location.pathname.startsWith('/dashboard/voice')
              ? window.location.pathname
              : '/dashboard/voice';
          window.history.replaceState({}, '', cleanPath);
          addToast('success', `Welcome back, ${u.globalName ?? u.username}!`);
        }
      } else if (loginStatus === 'failed') {
        const cleanPath =
          window.location.pathname && window.location.pathname.startsWith('/dashboard/voice')
            ? window.location.pathname
            : '/dashboard/voice';
        window.history.replaceState({}, '', cleanPath);
        addToast('error', 'Login failed. Please try again.');
      }
      setLoading(false);
    });
  }, []);

  const handleLogin = useCallback(() => {
    const returnUrl =
      typeof window !== 'undefined' && window.location.origin
        ? `${window.location.origin}/dashboard/voice`
        : 'https://syncink.site/dashboard/voice';
    window.location.href = resolveApiUrl(`/api/auth/login?return_to=${encodeURIComponent(returnUrl)}`);
  }, []);

  const requestLogout = useCallback(() => {
    setLogoutConfirmOpen(true);
  }, []);

  const confirmLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await API.logout();
      setUser(null);
      setGuilds([]);
      setSelectedGuild(null);
      localStorage.removeItem('syncink_selected_guild');
      setLogoutConfirmOpen(false);
      addToast('info', 'You have been logged out.');
    } finally {
      setLoggingOut(false);
    }
  }, [addToast]);

  return (
    <MotionConfig reducedMotion="user">
      <LiquidProvider>
        {loading ? (
          <div
            style={{
              minHeight: '100vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
            }}
          >
            <LiquidGlass
              variant="surface"
              accent="blue"
              style={{
                padding: '28px 34px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div className="brand-avatar-ring" style={{ width: 52, height: 52 }}>
                <img src={LOGO_URL} alt="SyncInk Voice" />
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-strong)' }}>
                Initializing SyncInk Voice
              </div>
              <div className="status-pill status-pill-blue">
                <span className="status-dot status-dot-live" />
                <span>Syncing session</span>
              </div>
            </LiquidGlass>
          </div>
        ) : (
          <BrowserRouter basename={getBasename()}>
            <Routes>
              <Route
                path="/privacy"
                element={
                  <PublicLayout user={user} onLogout={requestLogout}>
                    <motion.div variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                      <Privacy />
                    </motion.div>
                  </PublicLayout>
                }
              />
              <Route
                path="/terms"
                element={
                  <PublicLayout user={user} onLogout={requestLogout}>
                    <motion.div variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                      <Terms />
                    </motion.div>
                  </PublicLayout>
                }
              />
              <Route
                path="/faq"
                element={
                  <PublicLayout user={user} onLogout={requestLogout}>
                    <motion.div variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                      <FAQ />
                    </motion.div>
                  </PublicLayout>
                }
              />
              <Route
                path="/guide"
                element={
                  <PublicLayout user={user} onLogout={requestLogout}>
                    <motion.div variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                      <Guide />
                    </motion.div>
                  </PublicLayout>
                }
              />
              <Route
                path="/status"
                element={
                  <PublicLayout user={user} onLogout={requestLogout}>
                    <motion.div variants={pv} initial="initial" animate="animate" exit="exit" transition={transition.enter}>
                      <Status />
                    </motion.div>
                  </PublicLayout>
                }
              />

              <Route
                path="*"
                element={
                  !user ? (
                    <LoginPage onLogin={handleLogin} />
                  ) : (
                    <DashboardLayout
                      user={user}
                      guilds={guilds}
                      selectedGuild={selectedGuild}
                      onSelectGuild={(g) => {
                        localStorage.setItem('syncink_selected_guild', g.id);
                        setSelectedGuild(g);
                      }}
                      onLogout={requestLogout}
                      addToast={addToast}
                    />
                  )
                }
              />
            </Routes>
            <Modal
              open={logoutConfirmOpen}
              onClose={() => !loggingOut && setLogoutConfirmOpen(false)}
              title="Sign out of SyncInk Voice?"
              subtitle={user ? `Signed in as ${user.globalName ?? user.username}` : undefined}
              maxWidth={430}
              footer={
                <>
                  <LiquidButton
                    tone="ghost"
                    className="btn-sm"
                    disabled={loggingOut}
                    onClick={() => setLogoutConfirmOpen(false)}
                  >
                    Stay Signed In
                  </LiquidButton>
                  <LiquidButton
                    tone="danger"
                    className="btn-sm"
                    disabled={loggingOut}
                    onClick={confirmLogout}
                  >
                    <LogOut size={13} />
                    <span>{loggingOut ? 'Signing out...' : 'Yes, Log Out'}</span>
                  </LiquidButton>
                </>
              }
            >
              <p style={{ fontSize: 13.5, color: 'var(--text-sub)', lineHeight: 1.55 }}>
                Are you sure you want to sign out? You will need to authorize with Discord again to
                access your server consoles.
              </p>
            </Modal>
            <ToastContainer toasts={toasts} onRemove={removeToast} />
          </BrowserRouter>
        )}
      </LiquidProvider>
    </MotionConfig>
  );
}
