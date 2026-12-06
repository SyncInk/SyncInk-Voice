import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Save } from 'lucide-react';
import { LiquidButton } from '../liquid/LiquidSurface';
import { LiquidChromeLens } from '../liquid/LiquidChromeLens';
import { spring } from '../../lib/motion-tokens';

interface UnsavedBarProps {
  show: boolean;
  onSave: () => void;
  onReset: () => void;
  saving?: boolean;
}

export const UnsavedBar = ({ show, onSave, onReset, saving }: UnsavedBarProps) => {
  const barRef = useRef<HTMLDivElement>(null);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          ref={barRef}
          initial={{ opacity: 0, y: 20, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: 16, x: '-50%' }}
          transition={spring.liquid}
          className="unsaved-bar liquid-glass liquid-glass-dropdown"
        >
          <LiquidChromeLens containerRef={barRef} cornerRadius={24} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, position: 'relative', zIndex: 3 }}>
            <span
              className="status-dot"
              style={{
                color: '#fbbf24',
                boxShadow: '0 0 8px rgba(251, 191, 36, 0.75)',
              }}
            />
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-strong)' }}>
              Unsaved changes waiting
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, position: 'relative', zIndex: 3 }}>
            <LiquidButton
              tone="ghost"
              className="btn-sm"
              onClick={onReset}
              disabled={saving}
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </LiquidButton>
            <LiquidButton
              tone="emerald"
              className="btn-sm"
              onClick={onSave}
              disabled={saving}
            >
              <Save size={13} />
              <span>{saving ? 'Saving...' : 'Save changes'}</span>
            </LiquidButton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
