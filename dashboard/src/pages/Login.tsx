import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Headphones, Layers, Shield, Sparkles } from 'lucide-react';
import { LOGO_URL } from '../api';
import { LiquidGlass, LiquidButton } from '../components/liquid/LiquidSurface';
import { transition } from '../lib/motion-tokens';

interface LoginProps {
  onLogin: () => void;
}

export default function LoginPage({ onLogin }: LoginProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 16px',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition.enter}
        style={{ width: '100%', maxWidth: 420 }}
      >
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <a
            href="https://syncink.site"
            className="liquid-glass liquid-glass-pill motion-btn-smooth"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 13px',
              borderRadius: 9999,
              fontSize: 12,
              color: 'var(--text-sub)',
            }}
          >
            <ArrowLeft size={13} />
            <span>Back to syncink.site</span>
          </a>

          <Link
            to="/status"
            className="status-pill status-pill-emerald"
          >
            <span className="status-dot status-dot-live" />
            <span>Status</span>
          </Link>
        </div>

        <LiquidGlass
          variant="surface"
          accent="blue"
          physics
          style={{ padding: '32px 26px', borderRadius: 20 }}
        >
          <div
            style={{
              position: 'relative',
              zIndex: 4,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <div
              className="brand-avatar-ring"
              style={{
                width: 56,
                height: 56,
                marginBottom: 16,
                boxShadow: '0 0 24px rgba(124, 58, 237, 0.34)',
              }}
            >
              <img src={LOGO_URL} alt="SyncInk Voice" />
            </div>

            <h1
              style={{
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: '-0.025em',
                color: 'var(--text-strong)',
              }}
            >
              SyncInk Voice
            </h1>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
              Join-to-Create Rooms &amp; Audio Permission Console
            </p>

            <div className="status-pill status-pill-emerald" style={{ marginTop: 12 }}>
              <span className="status-dot status-dot-live" />
              <span>Voice cluster online</span>
            </div>

            <div style={{ width: '100%', marginTop: 24 }}>
              <LiquidButton
                tone="primary"
                className="btn-lg btn-block"
                onClick={onLogin}
              >
                <svg width="17" height="17" viewBox="0 0 127.14 96.36" fill="currentColor" aria-hidden="true">
                  <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,45.91,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,45.91,96.12,53,91.08,65.69,84.69,65.69Z" />
                </svg>
                <span>Continue with Discord</span>
              </LiquidButton>
            </div>

            <div
              style={{
                width: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 8,
                marginTop: 16,
              }}
            >
              {[
                { icon: <Headphones size={13} style={{ color: '#818cf8' }} />, label: 'Auto Rooms' },
                { icon: <Layers size={13} style={{ color: '#22d3ee' }} />, label: 'Role Matrix' },
                { icon: <Shield size={13} style={{ color: '#34d399' }} />, label: 'OAuth2 Safe' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="liquid-glass liquid-glass-subtle rounded-lg"
                  style={{
                    padding: '9px 6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    fontSize: 11.5,
                    fontWeight: 500,
                    color: 'var(--text-sub)',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>

            <div
              style={{
                width: '100%',
                marginTop: 22,
                paddingTop: 16,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
                fontSize: 12,
                color: 'var(--text-muted)',
              }}
            >
              <Link to="/guide" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Sparkles size={12} style={{ color: '#818cf8' }} />
                <span>Setup Guide</span>
              </Link>
              <Link to="/faq">FAQ</Link>
              <Link to="/terms">Terms</Link>
              <Link to="/privacy">Privacy</Link>
            </div>
          </div>
        </LiquidGlass>
      </motion.div>
    </div>
  );
}
