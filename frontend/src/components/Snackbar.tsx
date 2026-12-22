import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

interface SnackbarProps {
  message: string | null;
}

export function Snackbar({ message }: SnackbarProps) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-inverse-surface px-5 py-3 text-sm font-medium text-inverse-on-surface shadow-m3-fab"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-inverse-primary" aria-hidden="true" />
            <span>{message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
