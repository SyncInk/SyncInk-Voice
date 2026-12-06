import { useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { spring } from '../../lib/motion-tokens';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}

export const Switch = ({ checked, onChange, disabled, label }: SwitchProps) => {
  const [morphing, setMorphing] = useState(false);

  const triggerMorph = () => {
    setMorphing(true);
    window.setTimeout(() => setMorphing(false), 210);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    triggerMorph();
    onChange(e.target.checked);
  };

  return (
    <label
      className={`lg-ios-switch ${checked ? 'is-checked' : ''} ${morphing ? 'is-morphing' : ''} ${
        disabled ? 'is-disabled' : ''
      }`}
      aria-label={label || 'Toggle option'}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={handleChange}
        disabled={disabled}
      />
      <span className="lg-ios-switch-track">
        <motion.span
          className="lg-ios-switch-thumb"
          animate={{
            x: checked ? 20 : 0,
            scaleX: morphing ? 1.32 : 1,
            scaleY: morphing ? 1.12 : 1,
          }}
          transition={spring.snappy}
        />
      </span>
    </label>
  );
};
