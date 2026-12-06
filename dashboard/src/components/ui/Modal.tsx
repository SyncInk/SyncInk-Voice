import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { transition } from '../../lib/motion-tokens';

interface ModalProps {
  open?: boolean;
  title: React.ReactNode;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: number;
  footer?: React.ReactNode;
}

export const Modal = ({
  open = true,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 600,
  footer,
}: ModalProps) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transition.enter}
        className="lg-modal-backdrop"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="lg-modal-dialog liquid-glass liquid-glass-modal rounded-2xl"
          style={{ maxWidth }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="lg-modal-header">
            <div style={{ minWidth: 0 }}>
              <div className="lg-modal-title">{title}</div>
              {subtitle && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="lg-modal-close motion-btn-smooth"
            >
              <X size={15} />
            </button>
          </div>
          <div className="lg-modal-body">{children}</div>
          {footer && <div className="lg-modal-footer">{footer}</div>}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
