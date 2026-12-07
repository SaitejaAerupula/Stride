import { useMemo, useState } from 'react';
import { Award, Heart, Send, Trash2, Users } from 'lucide-react';
import {
  SCHEMA_LIMITS,
  type PublicAthleteProfile,
  type SocialCategory,
  type SocialPost,
} from '../types/fitness';
import { SafeImage } from './SafeImage';

interface SocialCommunityViewProps {
  currentUid: string;
  posts: SocialPost[];
  leaderboard: PublicAthleteProfile[];
  likedPostIds: Set<string>;
  onCreatePost: (input: {
    caption: string;
    workoutSummary: string;
    category: SocialCategory;
    metricHighlight: string;
  }) => Promise<void>;
  onToggleKudo: (postId: string, currentlyLiked: boolean) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

const POST_CATEGORIES: SocialCategory[] = [
  'Running',
  'Strength',
  'Cycling',
  'HIIT',
  'Mobility',
  'Milestone',
];

export function SocialCommunityView({
  currentUid,
  posts,
  leaderboard,
  likedPostIds,
  onCreatePost,
  onToggleKudo,
  onDeletePost,
}: SocialCommunityViewProps) {
  const [caption, setCaption] = useState('');
  const [workoutSummary, setWorkoutSummary] = useState('');
  const [metricHighlight, setMetricHighlight] = useState('');
  const [category, setCategory] = useState<SocialCategory>('Running');
  const [posting, setPosting] = useState(false);
  const [kudoBusyId, setKudoBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rankedAthletes = useMemo(() => {
    return [...leaderboard].sort((a, b) => b.weeklyMinutes - a.weeklyMinutes);
  }, [leaderboard]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanCaption = caption.trim();
    const cleanSummary = workoutSummary.trim() || `${category} Training Session`;
    const cleanMetric = metricHighlight.trim() || 'Milestone Completed';

    if (!cleanCaption) {
      setError('Write a brief update about your session or milestone.');
      return;
    }

    setPosting(true);
    try {
      await onCreatePost({
        caption: cleanCaption.slice(0, SCHEMA_LIMITS.CAPTION_MAX),
        workoutSummary: cleanSummary.slice(0, SCHEMA_LIMITS.SUMMARY_MAX),
        category,
        metricHighlight: cleanMetric.slice(0, SCHEMA_LIMITS.METRIC_HIGHLIGHT_MAX),
      });
      setCaption('');
      setWorkoutSummary('');
      setMetricHighlight('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish update.');
    } finally {
      setPosting(false);
    }
  };

  const handleKudo = async (postId: string) => {
    if (kudoBusyId) return;
    setKudoBusyId(postId);
    try {
      await onToggleKudo(postId, likedPostIds.has(postId));
    } finally {
      setKudoBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Live Firestore Community · Atomic Kudos &amp; Leaderboard
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          Training Community
        </h1>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Feed + Composer (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Post Composer */}
          <form
            onSubmit={handlePublish}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold">Share a Milestone</h2>
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.CAPTION_MAX}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Share a PR, split breakdown, or consistency win with the community..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                aria-label="Milestone category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SocialCategory)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.SUMMARY_MAX}
                value={workoutSummary}
                onChange={(e) => setWorkoutSummary(e.target.value)}
                placeholder="Session title (e.g. 10km Tempo)"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.METRIC_HIGHLIGHT_MAX}
                value={metricHighlight}
                onChange={(e) => setMetricHighlight(e.target.value)}
                placeholder="Highlight (e.g. 44:12 · 590 kcal)"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={posting}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? 'Publishing...' : 'Publish to Feed'}
              </button>
            </div>
          </form>

          {/* Feed Stream */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
            {posts.length === 0 ? (
              <div className="p-10 text-center">
                <Users className="w-7 h-7 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Community feed is ready for your first post
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Share a workout above or click the share icon on any session in your ledger.
                </p>
              </div>
            ) : (
              posts.map((post) => {
                const liked = likedPostIds.has(post.id);
                const isOwn = post.authorId === currentUid;
                const timeLabel = post.createdAt
                  ? post.createdAt.toDate().toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now';

                return (
                  <article key={post.id} className="p-6 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={post.authorAvatar}
                          alt={post.authorName}
                          fallbackLabel={post.authorName}
                          className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{post.authorName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            @{post.authorHandle} · {post.category} · {timeLabel}
                          </p>
                        </div>
                      </div>

                      {isOwn && (
                        <button
                          type="button"
                          onClick={() => onDeletePost(post.id)}
                          aria-label="Delete post"
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {post.caption}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {post.workoutSummary}
                        </span>
                        <span className="mx-2 text-slate-300 dark:text-slate-700">/</span>
                        <span className="font-mono tabular-nums text-orange-600 dark:text-orange-400 font-medium">
                          {post.metricHighlight}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={kudoBusyId === post.id}
                        onClick={() => handleKudo(post.id)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          liked
                            ? 'border-orange-500/40 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                        <span className="font-mono tabular-nums">{post.kudosCount}</span>
                        <span>Kudos</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>

        {/* Weekly Leaderboard (4 cols) */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold">Weekly Leaderboard</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ranked by verified active minutes
              </p>
            </div>
            <Award className="w-5 h-5 text-orange-500 shrink-0" />
          </div>

          {rankedAthletes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Public athlete profiles appear here as users log workouts.
            </p>
          ) : (
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {rankedAthletes.map((athlete, idx) => {
                const isSelf = athlete.uid === currentUid;
                return (
                  <li key={athlete.uid} className="py-3.5 first:pt-0 last:pb-0 flex items-center gap-3">
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-400 w-5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <SafeImage
                      src={athlete.avatarUrl}
                      alt={athlete.displayName}
                      fallbackLabel={athlete.displayName}
                      className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">
                        {athlete.displayName}
                        {isSelf && (
                          <span className="text-xs font-normal text-orange-600 dark:text-orange-400 ml-1.5">
                            (You)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {athlete.totalWorkouts} workouts · {athlete.streakDays}d streak
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-bold">
                        {athlete.weeklyMinutes}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">min</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
