import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import type { Toast as ToastType } from '../../types';
import { spring } from '../../lib/motion-tokens';

const ICONS = {
  success: <CheckCircle2 size={17} style={{ color: '#34d399', flexShrink: 0 }} />,
  error: <AlertCircle size={17} style={{ color: '#f87171', flexShrink: 0 }} />,
  warning: <AlertTriangle size={17} style={{ color: '#fbbf24', flexShrink: 0 }} />,
  info: <Info size={17} style={{ color: '#60a5fa', flexShrink: 0 }} />,
};

const BORDER_TINT = {
  success: 'rgba(52, 211, 153, 0.3)',
  error: 'rgba(248, 113, 113, 0.3)',
  warning: 'rgba(251, 191, 36, 0.3)',
  info: 'rgba(96, 165, 250, 0.3)',
};

export const ToastContainer = ({
  toasts,
  onRemove,
}: {
  toasts: ToastType[];
  onRemove: (id: string) => void;
}) => (
  <div className="toast-container" aria-live="polite">
    <AnimatePresence initial={false}>
      {toasts.map((t) => (
        <motion.div
          key={t.id}
          initial={{ opacity: 0, y: 14, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.94 }}
          transition={spring.liquid}
          className="toast liquid-glass liquid-glass-dropdown"
          style={{ borderColor: BORDER_TINT[t.type] }}
        >
          {ICONS[t.type]}
          <span style={{ flex: 1, lineHeight: 1.4 }}>{t.message}</span>
          <button
            type="button"
            onClick={() => onRemove(t.id)}
            aria-label="Dismiss notification"
            className="motion-btn-smooth"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              padding: 4,
              borderRadius: 9999,
            }}
          >
            <X size={14} />
          </button>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);
