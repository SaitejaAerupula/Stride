import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Flame, Plus, Target, Timer, Zap } from 'lucide-react';
import {
  formatShortDay,
  getDateKey,
  getPastDateKeys,
  type FitnessGoal,
  type PublicAthleteProfile,
  type UserPrivateProfile,
  type WorkoutSession,
} from '../types/fitness';

interface OverviewViewProps {
  privateProfile: UserPrivateProfile | null;
  publicProfile: PublicAthleteProfile | null;
  goals: FitnessGoal[];
  workouts: WorkoutSession[];
  loading: boolean;
  seeding: boolean;
  onOpenLogWorkout: () => void;
  onOpenCreateGoal: () => void;
  onLoadSampleWeek: () => void;
  onQuickIncrementGoal: (goal: FitnessGoal, delta: number) => void;
  onNavigateGoals: () => void;
}

function ProgressRing({
  percent,
  colorClass,
  size = 64,
  stroke = 6,
}: {
  percent: number;
  colorClass: string;
  size?: number;
  stroke?: number;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-slate-200 dark:text-slate-800"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className={`${colorClass} transition-all duration-300`}
      />
    </svg>
  );
}

export function OverviewView({
  privateProfile,
  publicProfile,
  goals,
  workouts,
  loading,
  seeding,
  onOpenLogWorkout,
  onOpenCreateGoal,
  onLoadSampleWeek,
  onQuickIncrementGoal,
  onNavigateGoals,
}: OverviewViewProps) {
  const pastSevenKeys = useMemo(() => getPastDateKeys(7), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(getDateKey());
  const [chartMetric, setChartMetric] = useState<'calories' | 'minutes' | 'heartRate'>('calories');

  const selectedDayWorkouts = useMemo(
    () => workouts.filter((w) => w.dateKey === selectedDateKey),
    [workouts, selectedDateKey]
  );

  const dayMinutes = useMemo(
    () => selectedDayWorkouts.reduce((acc, w) => acc + w.durationMinutes, 0),
    [selectedDayWorkouts]
  );
  const dayCalories = useMemo(
    () => selectedDayWorkouts.reduce((acc, w) => acc + w.caloriesBurned, 0),
    [selectedDayWorkouts]
  );
  const dayDistance = useMemo(
    () => selectedDayWorkouts.reduce((acc, w) => acc + w.distanceKm, 0),
    [selectedDayWorkouts]
  );

  const minuteTarget = privateProfile?.dailyMinutesTarget || 45;
  const calorieTarget = privateProfile?.dailyCalorieTarget || 600;
  const minutePct = Math.round((dayMinutes / minuteTarget) * 100);
  const caloriePct = Math.round((dayCalories / calorieTarget) * 100);

  const activeGoals = useMemo(() => goals.filter((g) => g.status === 'active'), [goals]);
  const completedGoalsCount = useMemo(
    () => goals.filter((g) => g.status === 'completed').length,
    [goals]
  );

  const chartData = useMemo(() => {
    return pastSevenKeys.map((dk) => {
      const items = workouts.filter((w) => w.dateKey === dk);
      const mins = items.reduce((s, w) => s + w.durationMinutes, 0);
      const cals = items.reduce((s, w) => s + w.caloriesBurned, 0);
      const avgHr =
        items.length > 0
          ? Math.round(items.reduce((s, w) => s + w.avgHeartRate, 0) / items.length)
          : 0;
      const { weekday, dayNum } = formatShortDay(dk);
      return {
        dateKey: dk,
        label: `${weekday} ${dayNum}`,
        minutes: mins,
        calories: cals,
        heartRate: avgHr,
      };
    });
  }, [pastSevenKeys, workouts]);

  const weeklyTotals = useMemo(() => {
    const keySet = new Set(pastSevenKeys);
    const inWeek = workouts.filter((w) => keySet.has(w.dateKey));
    return {
      sessions: inWeek.length,
      minutes: inWeek.reduce((s, w) => s + w.durationMinutes, 0),
      calories: inWeek.reduce((s, w) => s + w.caloriesBurned, 0),
      avgHr:
        inWeek.length > 0
          ? Math.round(inWeek.reduce((s, w) => s + w.avgHeartRate, 0) / inWeek.length)
          : 0,
    };
  }, [pastSevenKeys, workouts]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  const isFreshAccount = workouts.length === 0 && goals.length === 0;

  return (
    <div className="space-y-8">
      {/* Greeting & Horizontal 7-Day Date Scroller */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily Performance Telemetry · {selectedDateKey === getDateKey() ? 'Today' : selectedDateKey}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Welcome back, {privateProfile?.displayName?.split(' ')[0] || 'Athlete'}
          </h1>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Select training day"
        >
          {pastSevenKeys.map((dk) => {
            const { weekday, dayNum } = formatShortDay(dk);
            const active = dk === selectedDateKey;
            const hasSession = workouts.some((w) => w.dateKey === dk);
            return (
              <button
                key={dk}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDateKey(dk)}
                className={`min-h-[54px] min-w-[46px] px-3 py-2 rounded-xl flex flex-col items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-orange-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className="text-[11px] font-medium opacity-80">{weekday}</span>
                <span className="font-mono tabular-nums text-sm font-semibold mt-0.5">
                  {dayNum}
                </span>
                {hasSession && !active && (
                  <span className="w-1 h-1 rounded-full bg-orange-500 mt-0.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Starter Prompt for Empty Accounts */}
      {isFreshAccount && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-display text-lg font-bold">
              Your Firestore workspace is ready
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Log your first workout session to activate live trend charts and goal rings, or load a
              realistic 7-day sample training week to explore real-time charts, social kudos, and
              product telemetry right away.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={onLoadSampleWeek}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {seeding ? 'Loading Sample Week...' : 'Load Sample Week'}
            </button>
            <button
              type="button"
              onClick={onOpenLogWorkout}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Log First Workout
            </button>
          </div>
        </section>
      )}

      {/* 4-Column Daily KPI & Progress Ring Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Minutes</p>
            <div className="flex items-baseline gap-1.5 mt-1.5">
              <span className="font-mono tabular-nums text-2xl font-bold">{dayMinutes}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                / {minuteTarget} min
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {minutePct >= 100 ? 'Daily target reached' : `${minutePct}% of daily goal`}
            </p>
          </div>
          <ProgressRing percent={minutePct} colorClass="text-orange-600 dark:text-orange-500" />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Energy Burned</p>
            <div className="flex items-baseline gap-1.5 mt-1.5">
              <span className="font-mono tabular-nums text-2xl font-bold">{dayCalories}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                / {calorieTarget} kcal
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {dayDistance > 0 ? `${dayDistance.toFixed(1)} km covered` : `${caloriePct}% of daily target`}
            </p>
          </div>
          <ProgressRing percent={caloriePct} colorClass="text-emerald-600 dark:text-emerald-500" />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">7-Day Volume</p>
            <Timer className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2">
            <span className="font-mono tabular-nums text-2xl font-bold">{weeklyTotals.minutes}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">min</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono tabular-nums">
            {weeklyTotals.sessions} sessions · {weeklyTotals.avgHr || '—'} avg bpm
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Consistency Streak</p>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="mt-2">
            <span className="font-mono tabular-nums text-2xl font-bold">
              {publicProfile?.streakDays ?? 1}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">days</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {activeGoals.length} active · {completedGoalsCount} completed goals
          </p>
        </div>
      </section>

      {/* Main Split: Real-Time 7-Day Telemetry Chart + Active Goals */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Live Telemetry Chart (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-bold">7-Day Real-Time Telemetry</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Synchronized live with Firestore workout logs
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
              {(
                [
                  { id: 'calories', label: 'Calories' },
                  { id: 'minutes', label: 'Minutes' },
                  { id: 'heartRate', label: 'Avg HR' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMetric(tab.id)}
                  className={`min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    chartMetric === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full h-[270px] mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="strideAccentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ea580c" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#ea580c" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#ea580c"
                  strokeWidth={2.5}
                  fill="url(#strideAccentFill)"
                  activeDot={{ r: 5, fill: '#ea580c', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Active Goals Quick Panel (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg font-bold">Active Goals</h2>
            <button
              type="button"
              onClick={onOpenCreateGoal}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Goal
            </button>
          </div>

          {activeGoals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <Target className="w-7 h-7 text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No active targets yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[220px]">
                Set a weekly running distance or strength block goal to track real-time completion.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {activeGoals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
                const quickStep = goal.unit === 'sessions' ? 1 : goal.unit === 'km' ? 2 : 15;
                return (
                  <div key={goal.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{goal.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {goal.category} · <span className="capitalize">{goal.cadence}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickIncrementGoal(goal, quickStep)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums font-medium hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 transition-colors shrink-0 cursor-pointer"
                      >
                        +{quickStep} {goal.unit}
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-orange-600 rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                        {goal.currentValue}/{goal.targetValue} {goal.unit}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={onNavigateGoals}
            className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 w-full flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
          >
            <span>Manage all goals &amp; sessions</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Selected Day Workout Feed */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              Sessions on {selectedDateKey === getDateKey() ? 'Today' : selectedDateKey}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {selectedDayWorkouts.length} logged session{selectedDayWorkouts.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogWorkout}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Log Session
          </button>
        </div>

        {selectedDayWorkouts.length === 0 ? (
          <div className="py-8 text-center border-t border-slate-100 dark:border-slate-800">
            <Zap className="w-6 h-6 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No workouts logged on {selectedDateKey}. Select another day above or log a new session.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {selectedDayWorkouts.map((wo) => (
              <div
                key={wo.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {wo.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {wo.category} · RPE {wo.rpe}/10
                    {wo.notes ? ` · ${wo.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-5 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 shrink-0">
                  <span>{wo.durationMinutes} min</span>
                  <span>{wo.caloriesBurned} kcal</span>
                  {wo.distanceKm > 0 && <span>{wo.distanceKm} km</span>}
                  <span>{wo.avgHeartRate} bpm</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
