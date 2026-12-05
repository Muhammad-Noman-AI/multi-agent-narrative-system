import { useEffect, useState } from 'react';
import { BookOpen, Globe2, Loader2, Play, Plus, Sparkles, Users } from 'lucide-react';
import { api, timeAgo } from './common';
import { StatusBadge } from './PeopleView';
import { useStudioText } from '../i18n/studio';
import { storyLanguageLabel } from '../lib/countries';

// The first screen of a user's Kirdaar Studio: their numbers, recent work and what to do next.

function Card({ icon: Icon, label, value, children }) {
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 p-4">
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-gray-400"><Icon className="w-3.5 h-3.5" /> {label}</p>
      <p className="text-3xl font-bold text-gray-100 mt-1 tabular-nums">{value ?? '—'}</p>
      {children && <div className="text-xs text-gray-500 mt-1">{children}</div>}
    </div>
  );
}

function Meter({ used, limit }) {
  const t = useStudioText().home;
  const left = Math.max(limit - used, 0);
  return (
    <div className="mt-2">
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-amber-500" style={{ width: `${limit > 0 ? Math.min(used / limit, 1) * 100 : 0}%` }} />
      </div>
      <p className="mt-1">{t.meter(left, used, limit)}</p>
    </div>
  );
}

export default function StudioHome({ token, me, onOpenScenario, onNew, onGenerate, onProfile, onError }) {
  const t = useStudioText().home;
  const [data, setData] = useState(null);
  useEffect(() => {
    api('/api/auth/summary', { token }).then(setData).catch((e) => onError(e.message));
  }, [token]);

  const user = me?.user;
  if (!data) return <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> …</div>;
  const { scenarios, usage } = data;
  const empty = scenarios.total === 0;

  return (
    <div className="space-y-8 max-w-6xl">
      {!user?.region && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 text-sm text-amber-100">
          <Globe2 className="w-5 h-5 text-amber-300 shrink-0" />
          <span className="flex-1">{t.regionBanner}</span>
          <button type="button" onClick={onProfile} className="px-3 py-1.5 rounded-lg bg-amber-500 text-gray-950 font-semibold">{t.pickCountry}</button>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-64">
          <h1 className="text-3xl! leading-tight! font-bold text-gray-100">{t.hello(user?.name ?? '')}</h1>
          <p className="text-gray-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1"><Globe2 className="w-4 h-4" /> {user?.region_name || '—'}</span>
            <span>{t.storyLanguage}: {storyLanguageLabel(user?.story_language)}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-linear-to-r from-amber-500 to-orange-500 text-gray-950 text-sm font-bold">
            <Sparkles className="w-4 h-4" /> {t.aiNew}
          </button>
          <button type="button" onClick={onNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm">
            <Plus className="w-4 h-4" /> {t.copyNew}
          </button>
          <a href="/play" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm text-gray-100!">
            <Play className="w-4 h-4" /> {t.play}
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card icon={BookOpen} label={t.myStories} value={scenarios.total}>
          {t.storiesSub(scenarios.draft, scenarios.pending, scenarios.published)}
        </Card>
        <Card icon={Users} label={t.myCharacters} value={data.characters}>{t.acrossStories}</Card>
        <Card icon={Play} label={t.runs} value={data.runs}>{t.runsSub}</Card>
        <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-xs text-gray-500">
          <p className="uppercase tracking-wide text-gray-400">{t.todayLimit}</p>
          <p className="text-gray-300 mt-2">{t.aiStories}</p>
          <Meter used={usage.generate.used} limit={usage.generate.limit} />
          <p className="text-gray-300 mt-3">{t.storyRuns}</p>
          <Meter used={usage.run.used} limit={usage.run.limit} />
        </div>
      </div>

      {empty ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center space-y-3">
          <img src="/brand/icon.png" alt="" className="h-14 w-auto mx-auto" />
          <h2 className="text-xl font-semibold text-gray-100">{t.firstTitle}</h2>
          <p className="text-sm text-gray-400 max-w-lg mx-auto">{t.firstBody(user?.region_name)}</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-2">{t.recentStories}</h2>
            <div className="rounded-xl border border-white/10 divide-y divide-white/5">
              {data.recent_scenarios.map((s) => (
                <button key={s.id} type="button" onClick={() => onOpenScenario(s.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5">
                  <span className="flex-1 font-medium text-gray-100 truncate">{s.title}</span>
                  <StatusBadge status={s.status} />
                  <span className="text-xs text-gray-500 w-24 text-right">{timeAgo(s.updated_at)}</span>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-2">{t.recentRuns}</h2>
            {data.recent_runs.length === 0 ? (
              <p className="text-sm text-gray-500">{t.noRuns} <a href="/play" className="text-amber-300!">{t.openPlayer}</a></p>
            ) : (
              <div className="rounded-xl border border-white/10 divide-y divide-white/5 text-sm">
                {data.recent_runs.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="text-gray-500 tabular-nums">#{r.id}</span>
                    <span className="flex-1 text-gray-200 truncate">{r.title}</span>
                    <span className="text-xs text-gray-400">{r.turn_count} {t.turns}</span>
                    <span className="text-xs text-gray-500 w-24 text-right">{timeAgo(r.started_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
