import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';

interface FilterChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  id?: string;
}

const M3_EMPHASIZED = [0.2, 0, 0, 1] as const;

export function FilterChip({ label, selected, onClick, id }: FilterChipProps) {
  return (
    <motion.button
      id={id}
      type="button"
      layout
      onClick={onClick}
      aria-pressed={selected}
      whileTap={{ scale: 0.96 }}
      transition={{ layout: { duration: 0.22, ease: M3_EMPHASIZED } }}
      className={[
        'inline-flex min-h-[40px] select-none items-center justify-center rounded-full border px-4 py-2 text-sm font-medium transition-colors',
        selected
          ? 'ff-chip-selected border-primary/25 bg-primary-container text-on-primary-container'
          : 'border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:border-outline/70 hover:bg-surface-container-low hover:text-on-surface',
      ].join(' ')}
    >
      <AnimatePresence initial={false}>
        {selected && (
          <motion.span
            initial={{ width: 0, opacity: 0, marginRight: 0, scale: 0.6 }}
            animate={{ width: 16, opacity: 1, marginRight: 6, scale: 1 }}
            exit={{ width: 0, opacity: 0, marginRight: 0, scale: 0.6 }}
            transition={{ duration: 0.18, ease: M3_EMPHASIZED }}
            className="inline-flex shrink-0 items-center justify-center overflow-hidden"
            aria-hidden="true"
          >
            <Check className="h-4 w-4 stroke-[2.5]" />
          </motion.span>
        )}
      </AnimatePresence>
      <span className="whitespace-nowrap">{label}</span>
    </motion.button>
  );
}
