import { useState } from 'react';
import { ExternalLink, Sparkles, X } from 'lucide-react';

interface InfoBannerProps {
  message: string;
  linkLabel?: string;
  linkHref?: string;
}

export const InfoBanner = ({
  message,
  linkLabel = 'Official Support Server',
  linkHref = 'https://discord.gg/rB6gNZaK9u',
}: InfoBannerProps) => {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <div className="info-banner liquid-glass liquid-glass-subtle">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flexWrap: 'wrap' }}>
        <Sparkles size={15} style={{ color: '#818cf8', flexShrink: 0 }} />
        <span style={{ lineHeight: 1.45 }}>
          {message}{' '}
          <a
            href={linkHref}
            target="_blank"
            rel="noopener noreferrer"
            className="info-banner-link"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <span>{linkLabel}</span>
            <ExternalLink size={12} />
          </a>
          .
        </span>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Dismiss notice"
        className="motion-btn-smooth"
        style={{
          background: 'rgba(255, 255, 255, 0.06)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          color: 'var(--text-muted)',
          width: 26,
          height: 26,
          borderRadius: 9999,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <X size={13} />
      </button>
    </div>
  );
};
