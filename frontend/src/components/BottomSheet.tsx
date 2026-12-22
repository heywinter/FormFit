import { useEffect, useId, useRef, type ReactNode } from 'react';
import { motion, useDragControls, type PanInfo } from 'framer-motion';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Accessible M3 Modal Bottom Sheet built on native <dialog> (per Modern Web Guidance):
 * - Top-layer promotion, inert background, focus containment, Esc/back-gesture dismissal
 * - overscroll-behavior: contain on dialog:modal & ::backdrop (no root overflow lock)
 * - Framer Motion spring entrance + drag-to-dismiss handle
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-2xl',
}: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const dragControls = useDragControls();
  const pressedOutsideRef = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Ensure React state stays synced on native Esc, backdrop click, or back-gesture close
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      if (openRef.current) {
        onClose();
      }
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const isOutsideSheet = (clientX: number, clientY: number) => {
    const el = sheetRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    pressedOutsideRef.current = isOutsideSheet(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (pressedOutsideRef.current && isOutsideSheet(e.clientX, e.clientY)) {
      dialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 420) {
      dialogRef.current?.close();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="ff-sheet"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
    >
      {open && (
        <motion.div
          ref={sheetRef}
          initial={{ y: '100%', opacity: 0.9 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 32, stiffness: 320, mass: 0.9 }}
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.55 }}
          onDragEnd={handleDragEnd}
          className={`flex max-h-[88dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-[28px] border-t border-outline-variant/50 bg-surface-container-low sm:mb-6 sm:rounded-[28px] sm:border`}
        >
          {/* Drag handle area */}
          <div
            onPointerDown={(e) => dragControls.start(e)}
            className="flex cursor-grab touch-none flex-col items-center pt-3 pb-2 active:cursor-grabbing"
          >
            <div className="h-1 w-10 rounded-full bg-outline/40" aria-hidden="true" />
          </div>

          {/* Sheet Header */}
          <div className="flex items-start justify-between gap-4 border-b border-outline-variant/40 px-5 pb-4 pt-1 sm:px-6">
            <div className="min-w-0">
              <h1 id={titleId} className="font-display text-lg font-semibold tracking-tight text-on-surface">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-sm text-on-surface-variant">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="pb-safe flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            {children}
          </div>
        </motion.div>
      )}
    </dialog>
  );
}
