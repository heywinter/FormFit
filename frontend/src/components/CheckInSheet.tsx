import { useState } from 'react';
import { motion } from 'framer-motion';
import { BottomSheet } from './BottomSheet';
import { FilterChip } from './FilterChip';
import type { CheckInFeedback, WorkoutRecord } from '../types/workout';

interface CheckInSheetProps {
  open: boolean;
  onClose: () => void;
  workout: WorkoutRecord;
  onSubmit: (feedback: CheckInFeedback) => void;
}

export function CheckInSheet({ open, onClose, workout, onSubmit }: CheckInSheetProps) {
  const [intensity, setIntensity] = useState<CheckInFeedback['intensity']>('spot_on');
  const [coaching, setCoaching] = useState<CheckInFeedback['coaching']>(
    workout.coaching_style === 'timer_minimal' ? 'minimal_talk' : 'great_cues',
  );
  const [constraintsAccurate, setConstraintsAccurate] =
    useState<CheckInFeedback['constraintsAccurate']>('yes');

  const handleSave = () => {
    onSubmit({
      workoutId: workout.id,
      channelId: workout.channel_id,
      intensity,
      coaching,
      constraintsAccurate,
      submittedAt: new Date().toISOString(),
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Quick post-workout check-in"
      subtitle="3 taps calibrate your local ranking instantly — stored only on this device."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-6 pb-2">
        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            1. Intensity vs. label ({workout.intensity_label})
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(
              [
                ['too_easy', 'Too Easy'],
                ['spot_on', 'Spot On'],
                ['brutal', 'Brutal'],
              ] as const
            ).map(([val, label]) => (
              <FilterChip
                key={val}
                label={label}
                selected={intensity === val}
                onClick={() => setIntensity(val)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            2. Coaching style
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(
              [
                ['minimal_talk', 'Minimal Talk'],
                ['great_cues', 'Great Form Cues'],
                ['too_much_chatter', 'Too Much Chatter'],
              ] as const
            ).map(([val, label]) => (
              <FilterChip
                key={val}
                label={label}
                selected={coaching === val}
                onClick={() => setCoaching(val)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            3. Constraints accurate?
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(
              [
                ['yes', 'Yes'],
                ['flag_issue', 'Flag Issue'],
              ] as const
            ).map(([val, label]) => (
              <FilterChip
                key={val}
                label={label}
                selected={constraintsAccurate === val}
                onClick={() => setConstraintsAccurate(val)}
              />
            ))}
          </div>
        </fieldset>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={handleSave}
          className="flex min-h-[48px] w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary transition-opacity hover:opacity-92"
        >
          Save feedback & update rankings
        </motion.button>
      </div>
    </BottomSheet>
  );
}
