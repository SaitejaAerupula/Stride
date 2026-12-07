import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Lightbulb, TrendingUp } from 'lucide-react';
import {
  getPastDateKeys,
  type AnalyticsEventRecord,
  type FitnessGoal,
  type SocialPost,
  type UserPrivateProfile,
  type WorkoutSession,
} from '../types/fitness';

interface ProductAnalyticsViewProps {
  events: AnalyticsEventRecord[];
  workouts: WorkoutSession[];
  goals: FitnessGoal[];
  posts: SocialPost[];
  privateProfile: UserPrivateProfile | null;
  onExportCsv: () => void;
}

export function ProductAnalyticsView({
  events,
  workouts,
  goals,
  posts,
  privateProfile,
  onExportCsv,
}: ProductAnalyticsViewProps) {
  const featureAdoptionData = useMemo(() => {
    const counts: Record<string, number> = {
      overview: 0,
      goals: 0,
      workouts: 0,
      social: 0,
      milestones: 0,
      analytics: 0,
    };
    for (const ev of events) {
      if (ev.featureArea in counts) {
        counts[ev.featureArea] += 1;
      }
    }
    return Object.entries(counts).map(([area, count]) => ({
      feature: area.charAt(0).toUpperCase() + area.slice(1),
      events: count,
    }));
  }, [events]);

  const dailyVelocityData = useMemo(() => {
    const days = getPastDateKeys(7);
    return days.map((dk) => ({
      day: dk.slice(5),
      actions: events.filter((e) => e.dateKey === dk).length,
      workouts: workouts.filter((w) => w.dateKey === dk).length,
    }));
  }, [events, workouts]);

  const eventTypeBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of events) {
      map.set(ev.eventName, (map.get(ev.eventName) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [events]);

  const uniqueActiveDays = useMemo(() => {
    const s = new Set<string>();
    for (const e of events) s.add(e.dateKey);
    for (const w of workouts) s.add(w.dateKey);
    return s.size;
  }, [events, workouts]);

  const goalConversionPct = useMemo(() => {
    if (goals.length === 0) return 0;
    const completed = goals.filter((g) => g.status === 'completed').length;
    return Math.round((completed / goals.length) * 100);
  }, [goals]);

  const roadmapInsights = useMemo(() => {
    const sorted = [...featureAdoptionData].sort((a, b) => b.events - a.events);
    const topFeature = sorted[0];
    const leastUsed = sorted[sorted.length - 1];
    const insights: Array<{ title: string; detail: string; priority: string }> = [];

    insights.push({
      title: `Primary Engagement Surface: ${topFeature?.feature || 'Overview'}`,
      detail: `${topFeature?.events || 0} tracked interactions concentrated here. Prioritize shortcut actions and one-tap logging inside this surface to reduce friction.`,
      priority: 'High Retention Impact',
    });

    if (privateProfile?.pushPermission !== 'granted') {
      insights.push({
        title: 'Push Notification Opt-In Opportunity',
        detail:
          'Browser push alerts are currently inactive. Prompting opt-in immediately after the first completed workout typically lifts Day-7 retention.',
        priority: 'Activation Priority',
      });
    } else {
      insights.push({
        title: 'Push Channel Active',
        detail: `Daily reminders scheduled for ${privateProfile.reminderTime}. Track post-reminder workout completion within 90 minutes to tune send times.`,
        priority: 'Retention Lever',
      });
    }

    insights.push({
      title: `Underutilized Module: ${leastUsed?.feature || 'Social'}`,
      detail: `Only ${leastUsed?.events || 0} events recorded in ${leastUsed?.feature || 'Social'}. Add contextual cross-links after workout completion (e.g. instant share card) to improve discovery.`,
      priority: 'Roadmap Opportunity',
    });

    if (posts.length === 0) {
      insights.push({
        title: 'Social Loop Cold-Start',
        detail:
          'No community posts published yet. Surfacing an automatic "Share PR to Community" prompt after logging a personal record increases peer kudos engagement.',
        priority: 'Growth Loop',
      });
    }

    return insights;
  }, [featureAdoptionData, privateProfile, posts.length]);

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Data-Driven Product Telemetry · Live Firestore Event Stream
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Product &amp; Behavior Analytics
          </h1>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Download CSV
        </button>
      </section>

      {/* 4-Col Telemetry KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tracked User Events
          </p>
          <p className="font-mono tabular-nums text-2xl font-bold mt-2">{events.length}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Append-only Firestore telemetry
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Retention Days
          </p>
          <p className="font-mono tabular-nums text-2xl font-bold mt-2">{uniqueActiveDays}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Distinct dates with activity
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Goal Completion Rate
          </p>
          <p className="font-mono tabular-nums text-2xl font-bold mt-2">{goalConversionPct}%</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            {goals.filter((g) => g.status === 'completed').length} of {goals.length} goals finished
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Top Action Trigger
          </p>
          <p className="font-mono text-lg font-bold mt-2 truncate">
            {eventTypeBreakdown[0]?.name.replace('_', ' ') || 'view tab'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-mono tabular-nums">
            {eventTypeBreakdown[0]?.count || 0} occurrences logged
          </p>
        </div>
      </section>

      {/* Feature Usage & Daily Velocity Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-lg font-bold">Feature Usage Distribution</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Interaction volume by product surface
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-orange-500" />
          </div>
          <div className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={featureAdoptionData}
                margin={{ top: 4, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                />
                <XAxis
                  dataKey="feature"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <YAxis
                  allowDecimals={false}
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
                <Bar dataKey="events" fill="#ea580c" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="mb-6">
            <h2 className="font-display text-lg font-bold">7-Day Engagement Velocity</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daily tracked events vs. logged workouts
            </p>
          </div>
          <div className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyVelocityData}
                margin={{ top: 4, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <YAxis
                  allowDecimals={false}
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
                <Bar dataKey="actions" name="Tracked Events" fill="#0f172a" radius={[5, 5, 0, 0]} />
                <Bar dataKey="workouts" name="Workouts" fill="#ea580c" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Actionable Product Roadmap Insights */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-5">
          <Lightbulb className="w-5 h-5 text-orange-500" />
          <h2 className="font-display text-lg font-bold">
            Actionable Roadmap Insights
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-100 dark:border-slate-800 pt-5">
          {roadmapInsights.map((ins) => (
            <div key={ins.title} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {ins.title}
                </h3>
                <span className="text-xs font-medium text-orange-600 dark:text-orange-400 shrink-0">
                  {ins.priority}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {ins.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Telemetry Event Stream */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="mb-4">
          <h2 className="font-display text-lg font-bold">Recent Behavior Event Stream</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Latest 15 discrete interactions captured in Firestore
          </p>
        </div>

        {events.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border-t border-slate-100 dark:border-slate-800">
            Navigate tabs, log a workout, or share a milestone to populate real-time behavioral telemetry.
          </p>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Event</th>
                  <th className="py-2.5 px-3 font-medium">Feature Area</th>
                  <th className="py-2.5 px-3 font-medium">Context Label</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {events.slice(0, 15).map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-3 pr-4 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {ev.eventName}
                    </td>
                    <td className="py-3 px-3 capitalize text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {ev.featureArea}
                    </td>
                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 truncate max-w-xs">
                      {ev.label || '—'}
                    </td>
                    <td className="py-3 pl-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 text-right whitespace-nowrap">
                      {ev.dateKey}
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
