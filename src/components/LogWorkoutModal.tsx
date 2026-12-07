import { useState } from 'react';
import { X } from 'lucide-react';
import {
  getDateKey,
  SCHEMA_LIMITS,
  type FitnessGoal,
  type WorkoutCategory,
} from '../types/fitness';

interface LogWorkoutModalProps {
  open: boolean;
  onClose: () => void;
  activeGoals: FitnessGoal[];
  onSubmit: (payload: {
    title: string;
    category: WorkoutCategory;
    durationMinutes: number;
    caloriesBurned: number;
    distanceKm: number;
    avgHeartRate: number;
    rpe: number;
    notes: string;
    goal: FitnessGoal | null;
    dateKey: string;
  }) => Promise<void>;
}

const CATEGORIES: WorkoutCategory[] = ['Running', 'Strength', 'Cycling', 'HIIT', 'Mobility'];

export function LogWorkoutModal({
  open,
  onClose,
  activeGoals,
  onSubmit,
}: LogWorkoutModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('Running');
  const [durationMinutes, setDurationMinutes] = useState('40');
  const [caloriesBurned, setCaloriesBurned] = useState('420');
  const [distanceKm, setDistanceKm] = useState('6.5');
  const [avgHeartRate, setAvgHeartRate] = useState('154');
  const [rpe, setRpe] = useState('7');
  const [goalId, setGoalId] = useState('');
  const [dateKey, setDateKey] = useState(getDateKey());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Enter a workout title.');
      return;
    }

    const dur = Number(durationMinutes);
    const cal = Number(caloriesBurned);
    const dist = Number(distanceKm || 0);
    const hr = Number(avgHeartRate);
    const rpeNum = Number(rpe);

    if (!Number.isFinite(dur) || dur < 1 || dur > 600) {
      setError('Duration must be between 1 and 600 minutes.');
      return;
    }
    if (!Number.isFinite(cal) || cal < 1 || cal > 10000) {
      setError('Calories must be between 1 and 10,000 kcal.');
      return;
    }
    if (!Number.isFinite(hr) || hr < 40 || hr > 230) {
      setError('Average heart rate must be between 40 and 230 bpm.');
      return;
    }

    const selectedGoal = activeGoals.find((g) => g.id === goalId) || null;
    setSubmitting(true);
    try {
      await onSubmit({
        title: trimmedTitle.slice(0, SCHEMA_LIMITS.TITLE_MAX),
        category,
        durationMinutes: dur,
        caloriesBurned: cal,
        distanceKm: Number.isFinite(dist) ? Math.max(0, Math.min(500, dist)) : 0,
        avgHeartRate: hr,
        rpe: Math.max(1, Math.min(10, Math.round(rpeNum))),
        notes: notes.trim().slice(0, SCHEMA_LIMITS.NOTES_MAX),
        goal: selectedGoal,
        dateKey,
      });
      setTitle('');
      setNotes('');
      setGoalId('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workout.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-workout-title"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col">
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="log-workout-title" className="font-display text-lg font-bold">
            Log Workout Session
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label htmlFor="wo-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Session Title
            </label>
            <input
              id="wo-title"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning Tempo Run"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Category segmented row */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Category
            </span>
            <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[36px] px-1.5 py-1.5 text-xs font-medium rounded-lg transition-colors truncate ${
                    category === cat
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="wo-min" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Minutes
              </label>
              <input
                id="wo-min"
                type="number"
                min={1}
                max={600}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label htmlFor="wo-cal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Calories
              </label>
              <input
                id="wo-cal"
                type="number"
                min={1}
                max={10000}
                required
                value={caloriesBurned}
                onChange={(e) => setCaloriesBurned(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label htmlFor="wo-km" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Distance (km)
              </label>
              <input
                id="wo-km"
                type="number"
                step="0.1"
                min={0}
                max={500}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label htmlFor="wo-hr" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Avg HR (bpm)
              </label>
              <input
                id="wo-hr"
                type="number"
                min={40}
                max={230}
                required
                value={avgHeartRate}
                onChange={(e) => setAvgHeartRate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="wo-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Session Date
              </label>
              <input
                id="wo-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label htmlFor="wo-rpe" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Perceived Effort (RPE: {rpe}/10)
              </label>
              <input
                id="wo-rpe"
                type="range"
                min={1}
                max={10}
                value={rpe}
                onChange={(e) => setRpe(e.target.value)}
                className="w-full accent-orange-600 h-11 cursor-pointer"
              />
            </div>
          </div>

          {activeGoals.length > 0 && (
            <div>
              <label htmlFor="wo-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Apply Progress Toward Active Goal (Optional)
              </label>
              <select
                id="wo-goal"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="">No linked goal</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.currentValue}/{g.targetValue} {g.unit})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="wo-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Training Notes (Optional)
            </label>
            <textarea
              id="wo-notes"
              rows={2}
              maxLength={SCHEMA_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Splits, recovery feel, or route conditions..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Workout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
