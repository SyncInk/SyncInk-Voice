import { useMemo, useState } from 'react';
import { ChevronDown, HelpCircle, LifeBuoy, Search, Shield, Sparkles } from 'lucide-react';
import { LiquidButton, LiquidCluster, LiquidGlass } from '../components/liquid/LiquidSurface';

interface FaqItem {
  id: string;
  category: 'setup' | 'cleanup' | 'oauth';
  topic: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'vc-not-creating',
    category: 'setup',
    topic: 'Setup & Permissions',
    question: 'Why did joining my generator voice channel not spawn a temporary room?',
    answer:
      'Verify that SyncInk Voice holds Manage Channels, Move Members, and View Channel permissions inside the generator category, and confirm a setup linking both Generator Voice Channel and Target Category is saved in Voice Setups.',
  },
  {
    id: 'bot-last-cleanup',
    category: 'cleanup',
    topic: 'Auto-Purge Logic',
    question: 'Do channels delete automatically if a music bot is left inside after everyone leaves?',
    answer:
      'Yes. SyncInk Voice counts active non-bot human members when processing voice state updates. As soon as the final human participant leaves a temporary room, the channel and companion text thread are deleted cleanly.',
  },
  {
    id: 'dashboard-security-oauth2',
    category: 'oauth',
    topic: 'OAuth2 Authentication',
    question: 'How does logging into the web dashboard work and why does it stay on syncink.site?',
    answer:
      "Dashboard logins use Discord's official OAuth2 Authorization Code flow routed directly through https://syncink.site/dashboard/voice. Discord delivers an encrypted session token to verify server ownership, Administrator roles, or whitelisted staff access—never requesting your password.",
  },
  {
    id: 'role-whitelist',
    category: 'oauth',
    topic: 'Team Delegation',
    question: 'Can Moderators or Staff configure setups without full Discord Administrator access?',
    answer:
      'Yes! Server Owners and Administrators can open Dashboard Access in the console to whitelist specific Discord roles (Moderator, Staff, etc.) to tiered access levels.',
  },
  {
    id: 'role-toggles-inherit',
    category: 'setup',
    topic: 'Role Overrides',
    question: 'How does the 3-state toggle work in Server Toggles and Role Toggles?',
    answer:
      'Checkmark forces a control enabled, Minus inherits the base setup policy untouched, and Cross explicitly blocks that action for the targeted role or across server setups.',
  },
  {
    id: 'bitrate-limits',
    category: 'cleanup',
    topic: 'Audio Quality',
    question: 'Why does Discord cap my temporary channel bitrate below 384 kbps?',
    answer:
      'Discord enforces server-level boost caps (96 kbps Tier 0, 128 kbps Tier 1, 256 kbps Tier 2, 384 kbps Tier 3). SyncInk automatically clamps configured bitrates to the highest value supported by your guild.',
  },
];

export default function FAQ() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'setup' | 'cleanup' | 'oauth'>('all');
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({ 'vc-not-creating': true });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      const catOk = category === 'all' || item.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const toggle = (id: string) => {
    setOpenMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Hero Banner */}
      <LiquidGlass variant="elevated" accent="cyan" style={{ padding: '28px 26px' }}>
        <div style={{ position: 'relative', zIndex: 4, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="status-pill status-pill-cyan">
              <HelpCircle size={12} />
              <span>Knowledge Base · FAQ</span>
            </span>
            <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="glass" className="btn-sm">
              <LifeBuoy size={13} />
              <span>Discord Support</span>
            </LiquidButton>
          </div>

          <h1 className="page-title" style={{ fontSize: 28 }}>
            Frequently Asked Questions
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 660 }}>
            Fast answers for setting up Join-to-Create generators, auto-cleanup safeguards, OAuth2
            security, and tiered role overrides.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
            <div style={{ position: 'relative', maxWidth: 520 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }}
              />
              <input
                className="liquid-glass-input"
                style={{ paddingLeft: 38 }}
                placeholder="Search questions (e.g., oauth2, empty channel, permissions)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <LiquidCluster
              scrollable
              persistKey="voice-faq-filter"
              activeId={category}
              onSelect={(id) => setCategory(id as typeof category)}
              items={[
                { id: 'all', label: 'All Topics' },
                { id: 'setup', label: <><Sparkles size={13} /> Setup &amp; Roles</> },
                { id: 'cleanup', label: 'Rooms & Cleanup' },
                { id: 'oauth', label: <><Shield size={13} /> Security &amp; OAuth2</> },
              ]}
            />
          </div>
        </div>
      </LiquidGlass>

      {/* CSS Grid Smooth Accordions */}
      {filtered.length === 0 ? (
        <div className="card liquid-glass liquid-glass-surface" style={{ textAlign: 'center', padding: 36 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)' }}>No matching questions found</div>
          <p className="section-desc" style={{ marginTop: 6 }}>
            Try another keyword or ask directly inside our support server.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map((item) => {
            const isOpen = Boolean(openMap[item.id]);
            return (
              <div
                key={item.id}
                className="liquid-glass liquid-glass-surface rounded-2xl"
                style={{ overflow: 'hidden' }}
              >
                <button
                  type="button"
                  onClick={() => toggle(item.id)}
                  aria-expanded={isOpen}
                  style={{
                    width: '100%',
                    padding: '16px 20px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    textAlign: 'left',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        color: '#67e8f9',
                        marginBottom: 4,
                      }}
                    >
                      {item.topic}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)', lineHeight: 1.4 }}>
                      {item.question}
                    </div>
                  </div>
                  <ChevronDown
                    size={17}
                    style={{
                      color: 'var(--text-muted)',
                      flexShrink: 0,
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s var(--ease-glass)',
                    }}
                  />
                </button>

                <div className={`lg-accordion-content ${isOpen ? 'is-open' : ''}`}>
                  <div className="lg-accordion-inner">
                    <div
                      style={{
                        padding: '0 20px 18px',
                        fontSize: 13.5,
                        color: 'var(--text-muted)',
                        lineHeight: 1.65,
                        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                        paddingTop: 14,
                      }}
                    >
                      {item.answer}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CTA */}
      <LiquidGlass variant="surface" accent="blue" className="doc-cta" style={{ padding: '22px 24px' }}>
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 15.5, fontWeight: 600, color: 'var(--text-strong)' }}>Still stuck on something?</div>
            <div className="section-desc">Direct engineering support is available inside Discord.</div>
          </div>
          <LiquidButton href="https://discord.gg/rB6gNZaK9u" external tone="primary" className="btn-sm">
            Join SyncInk Discord
          </LiquidButton>
        </div>
      </LiquidGlass>
    </div>
  );
}
