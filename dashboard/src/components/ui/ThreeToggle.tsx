import { Check, Minus, X } from 'lucide-react';
import type { ToggleState } from '../../types';

interface ThreeToggleProps {
  value: ToggleState;
  onChange: (v: ToggleState) => void;
  disabled?: boolean;
}

export const ThreeToggle = ({ value, onChange, disabled }: ThreeToggleProps) => {
  return (
    <div className="three-toggle" role="group" aria-label="Feature permission state">
      <button
        type="button"
        disabled={disabled}
        title="Force Enable"
        aria-label="Enable"
        aria-pressed={value === 'enabled'}
        onClick={() => onChange('enabled')}
        className={`three-toggle-btn ${value === 'enabled' ? 'active-enabled' : ''}`}
      >
        <Check size={13} strokeWidth={2.5} />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Inherit Server Default"
        aria-label="Inherit"
        aria-pressed={value === 'inherit'}
        onClick={() => onChange('inherit')}
        className={`three-toggle-btn ${value === 'inherit' ? 'active-inherit' : ''}`}
      >
        <Minus size={13} strokeWidth={2.5} />
      </button>
      <button
        type="button"
        disabled={disabled}
        title="Force Disable"
        aria-label="Disable"
        aria-pressed={value === 'disabled'}
        onClick={() => onChange('disabled')}
        className={`three-toggle-btn ${value === 'disabled' ? 'active-disabled' : ''}`}
      >
        <X size={13} strokeWidth={2.5} />
      </button>
    </div>
  );
};
