import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  FitnessGoal,
  GoalStatus,
  WorkoutCategory,
  WorkoutSession,
} from '../types/fitness';

interface GoalsWorkoutsViewProps {
  goals: FitnessGoal[];
  workouts: WorkoutSession[];
  onOpenCreateGoal: () => void;
  onOpenLogWorkout: () => void;
  onIncrementGoal: (goal: FitnessGoal, delta: number) => void;
  onArchiveGoal: (goalId: string) => void;
  onDeleteGoal: (goalId: string) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onShareWorkout: (workout: WorkoutSession) => void;
}

export function GoalsWorkoutsView({
  goals,
  workouts,
  onOpenCreateGoal,
  onOpenLogWorkout,
  onIncrementGoal,
  onArchiveGoal,
  onDeleteGoal,
  onDeleteWorkout,
  onShareWorkout,
}: GoalsWorkoutsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('active');
  const [categoryFilter, setCategoryFilter] = useState<'All' | WorkoutCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGoals = useMemo(() => {
    if (statusFilter === 'all') return goals;
    return goals.filter((g) => g.status === statusFilter);
  }, [goals, statusFilter]);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workouts.filter((w) => {
      if (categoryFilter !== 'All' && w.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        w.notes.toLowerCase().includes(q) ||
        w.dateKey.includes(q)
      );
    });
  }, [workouts, categoryFilter, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Personal Targets &amp; Session Ledger
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Goals &amp; Workouts
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateGoal}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Goal
          </button>
          <button
            type="button"
            onClick={onOpenLogWorkout}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Log Workout
          </button>
        </div>
      </section>

      {/* Goals Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-bold">Fitness Goals</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Completed goals are locked automatically to preserve verified achievement history
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
            {(['active', 'completed', 'archived', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredGoals.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100 dark:border-slate-800">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No {statusFilter === 'all' ? '' : statusFilter} goals found.
            </p>
            <button
              type="button"
              onClick={onOpenCreateGoal}
              className="mt-3 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
            >
              Create your next target
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {filteredGoals.map((goal) => {
              const pct = Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
              const step = goal.unit === 'sessions' ? 1 : goal.unit === 'km' ? 2 : 15;
              const isCompleted = goal.status === 'completed';
              const isArchived = goal.status === 'archived';

              return (
                <div
                  key={goal.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold truncate">{goal.title}</p>
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      )}
                      {isArchived && (
                        <span className="text-xs font-medium text-slate-400 shrink-0">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {goal.category} · <span className="capitalize">{goal.cadence}</span> ·{' '}
                      <span className="font-mono tabular-nums">
                        {goal.currentValue} / {goal.targetValue} {goal.unit} ({pct}%)
                      </span>
                    </p>
                    <div className="mt-2.5 h-1.5 max-w-md rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCompleted ? 'bg-emerald-600' : 'bg-orange-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {goal.status === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onIncrementGoal(goal, step)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums font-semibold hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
                        >
                          +{step} {goal.unit}
                        </button>
                        <button
                          type="button"
                          onClick={() => onArchiveGoal(goal.id)}
                          aria-label={`Archive ${goal.title}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label={`Delete ${goal.title}`}
                      className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Workout Telemetry Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-bold">Workout Session Ledger</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {filteredWorkouts.length} session{filteredWorkouts.length === 1 ? '' : 's'} shown
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sessions..."
                aria-label="Search workout sessions"
                className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto">
              {(['All', 'Running', 'Strength', 'Cycling', 'HIIT', 'Mobility'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {filteredWorkouts.length === 0 ? (
          <div className="py-10 text-center border-t border-slate-100 dark:border-slate-800">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No workouts match your current filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4 font-medium">Session</th>
                  <th className="py-3 px-3 font-medium">Date</th>
                  <th className="py-3 px-3 font-medium text-right">Duration</th>
                  <th className="py-3 px-3 font-medium text-right">Calories</th>
                  <th className="py-3 px-3 font-medium text-right">Distance</th>
                  <th className="py-3 px-3 font-medium text-right">Avg HR</th>
                  <th className="py-3 px-3 font-medium text-right">RPE</th>
                  <th className="py-3 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredWorkouts.map((wo) => (
                  <tr
                    key={wo.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {wo.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {wo.category}
                        {wo.notes ? ` · ${wo.notes}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {wo.dateKey}
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                      {wo.durationMinutes} min
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                      {wo.caloriesBurned} kcal
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                      {wo.distanceKm > 0 ? `${wo.distanceKm} km` : '—'}
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                      {wo.avgHeartRate} bpm
                    </td>
                    <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-right whitespace-nowrap">
                      {wo.rpe}/10
                    </td>
                    <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onShareWorkout(wo)}
                          title="Share to Community Feed"
                          aria-label={`Share ${wo.title} to community`}
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition-colors cursor-pointer"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wo.id)}
                          title="Delete session"
                          aria-label={`Delete ${wo.title}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
