import { useState } from 'react';
import { X } from 'lucide-react';
import {
  SCHEMA_LIMITS,
  type GoalCadence,
  type GoalCategory,
  type GoalUnit,
} from '../types/fitness';

interface CreateGoalModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    category: GoalCategory;
    unit: GoalUnit;
    targetValue: number;
    cadence: GoalCadence;
  }) => Promise<void>;
}

const CATEGORIES: GoalCategory[] = ['Running', 'Strength', 'Cycling', 'HIIT', 'Mobility', 'Steps'];
const UNITS: GoalUnit[] = ['km', 'min', 'kcal', 'sessions', 'steps'];
const CADENCES: GoalCadence[] = ['daily', 'weekly', 'monthly'];

export function CreateGoalModal({ open, onClose, onSubmit }: CreateGoalModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Running');
  const [unit, setUnit] = useState<GoalUnit>('km');
  const [targetValue, setTargetValue] = useState('25');
  const [cadence, setCadence] = useState<GoalCadence>('weekly');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = title.trim();
    const numericTarget = Number(targetValue);
    if (!trimmed) {
      setError('Enter a goal title.');
      return;
    }
    if (!Number.isFinite(numericTarget) || numericTarget < 1 || numericTarget > 1000000) {
      setError('Target must be between 1 and 1,000,000.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: trimmed.slice(0, SCHEMA_LIMITS.TITLE_MAX),
        category,
        unit,
        targetValue: numericTarget,
        cadence,
      });
      setTitle('');
      setTargetValue('25');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create goal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-goal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 id="create-goal-title" className="font-display text-lg font-bold">
            New Fitness Goal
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
            <label htmlFor="goal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Goal Title
            </label>
            <input
              id="goal-title"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Run 30km this week"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Discipline
              </label>
              <select
                id="goal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="goal-cadence" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Cadence
              </label>
              <select
                id="goal-cadence"
                value={cadence}
                onChange={(e) => setCadence(e.target.value as GoalCadence)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm capitalize focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                {CADENCES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-target" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Value
              </label>
              <input
                id="goal-target"
                type="number"
                min={1}
                max={1000000}
                required
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label htmlFor="goal-unit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Unit
              </label>
              <select
                id="goal-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as GoalUnit)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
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
              {submitting ? 'Creating...' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
