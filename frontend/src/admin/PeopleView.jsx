import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, ShieldCheck, UserX, UserCheck, XCircle, Inbox } from 'lucide-react';
import { api, inputCls, formatDate, timeAgo } from './common';
import { useStudioText } from '../i18n/studio';

// Super-admin screens: who uses Kirdaar Studio, what they made, and publish requests to review.

const STATUS_STYLE = {
  published: 'bg-emerald-500/15 text-emerald-300',
  pending: 'bg-amber-500/15 text-amber-300',
  rejected: 'bg-red-500/15 text-red-300',
  draft: 'bg-white/10 text-gray-300',
};
export function StatusBadge({ status }) {
  const labels = useStudioText().status.badge;
  return (
    <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${STATUS_STYLE[status] ?? STATUS_STYLE.draft}`}>
      {labels[status] ?? status}
    </span>
  );
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 p-4">
      <p className="text-xs uppercase tracking-wide text-gray-400">{label}</p>
      <p className="text-3xl font-bold text-gray-100 mt-1 tabular-nums">{value ?? '—'}</p>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}

function UserDetail({ token, userId, onBack, onOpenScenario, onError }) {
  const [detail, setDetail] = useState(null);
  useEffect(() => {
    api(`/api/admin/users/${userId}`, { token }).then(setDetail).catch((e) => onError(e.message));
  }, [token, userId]);
  if (!detail) return <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>;
  const { user, usage, scenarios, runs } = detail;
  return (
    <div className="space-y-6 max-w-5xl">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-200">
        <ArrowLeft className="w-4 h-4" /> All users
      </button>
      <div>
        <h2 className="text-2xl font-bold text-gray-100">{user.name}</h2>
        <p className="text-sm text-gray-400">{user.email} · {user.region_name || 'mulk nahi bataya'} · kahani: {user.story_language} · joined {formatDate(user.created_at)} · last active {user.last_seen_at ? timeAgo(user.last_seen_at) : 'never'}</p>
        <p className="text-sm text-gray-400 mt-1">
          Last 24 hours: {usage.generate.used}/{usage.generate.limit} AI scenarios · {usage.run.used}/{usage.run.limit} story runs
        </p>
      </div>
      <section>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-2">Kahaniyan ({scenarios.length})</h3>
        {scenarios.length === 0 ? <p className="text-sm text-gray-500">Abhi koi kahani nahi banayi.</p> : (
          <div className="rounded-xl border border-white/10 divide-y divide-white/5">
            {scenarios.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="font-medium text-gray-100 flex-1 min-w-48">{s.title}</span>
                <StatusBadge status={s.status} />
                <span className="text-xs text-gray-400">{s.characters} kirdaar</span>
                <span className="text-xs text-gray-500">{timeAgo(s.updated_at)}</span>
                <button type="button" onClick={() => onOpenScenario(s.id)} className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15">Open</button>
              </div>
            ))}
          </div>
        )}
      </section>
      <section>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-400 mb-2">Story runs ({runs.length})</h3>
        {runs.length === 0 ? <p className="text-sm text-gray-500">Abhi koi story nahi chalayi.</p> : (
          <div className="rounded-xl border border-white/10 divide-y divide-white/5 text-sm">
            {runs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="text-gray-500 tabular-nums">#{r.id}</span>
                <span className="text-gray-200 flex-1 min-w-48">{r.title}</span>
                <span className="text-xs text-gray-400">{r.status} · {r.turn_count} turns · {r.language}</span>
                <span className="text-xs text-gray-500">{timeAgo(r.started_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function UsersView({ token, me, onOpenScenario, onError }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState(null);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');

  const load = async () => {
    try {
      const [d, u] = await Promise.all([api('/api/admin/dashboard', { token }), api('/api/admin/users', { token })]);
      setStats(d);
      setUsers(u.users);
    } catch (e) { onError(e.message); }
  };
  useEffect(() => { load(); }, [token]);

  const toggle = async (user, field) => {
    const verb = field === 'is_active' ? (user.is_active ? 'band' : 'chalu') : (user.is_admin ? 'admin se hataana' : 'super-admin banana');
    if (!window.confirm(`${user.email} ka account ${verb}?`)) return;
    try {
      await api(`/api/admin/users/${user.id}`, { token, method: 'PATCH', body: { [field]: !user[field] } });
      load();
    } catch (e) { onError(e.message); }
  };

  if (selected) {
    return <UserDetail token={token} userId={selected} onBack={() => setSelected(null)} onOpenScenario={onOpenScenario} onError={onError} />;
  }
  const shown = (users ?? []).filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Total users" value={stats?.users.total} hint={stats && `${stats.users.new_7d} naye is hafte`} />
        <StatCard label="Active (7 din)" value={stats?.users.active_7d} hint={stats && `${stats.users.active_24h} pichle 24 ghante mein`} />
        <StatCard label="User kahaniyan" value={stats?.content.user_scenarios} hint={stats && `${stats.content.published_user_scenarios} published`} />
        <StatCard label="User kirdaar" value={stats?.content.user_characters} hint="Users ki kahaniyon ke characters" />
        <StatCard label="Review mein" value={stats?.content.pending_reviews} hint="Publish requests" />
        <StatCard label="Runs (24 ghante)" value={stats?.activity.runs_24h} hint={stats && `${stats.activity.user_runs_7d} users ke, is hafte`} />
        <StatCard label="AI scenarios (24 ghante)" value={stats?.activity.generations_24h}
          hint={stats && `Limit: ${stats.limits.generate}/user/din`} />
        <StatCard label="Band accounts" value={stats?.users.disabled} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-gray-100 flex-1">Users</h2>
        <input className={`${inputCls} max-w-xs`} placeholder="Naam ya email se dhoondein" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search users" />
      </div>
      {users === null ? <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
        : shown.length === 0 ? <p className="text-sm text-gray-500">Koi user nahi mila.</p> : (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-xs uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="text-left font-semibold px-4 py-2.5">User</th>
                  <th className="text-left font-semibold px-3 py-2.5">Mulk</th>
                  <th className="text-right font-semibold px-3 py-2.5">Kahaniyan</th>
                  <th className="text-right font-semibold px-3 py-2.5">Kirdaar</th>
                  <th className="text-right font-semibold px-3 py-2.5">Runs</th>
                  <th className="text-left font-semibold px-3 py-2.5">Last active</th>
                  <th className="text-left font-semibold px-3 py-2.5">Joined</th>
                  <th className="px-3 py-2.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {shown.map((u) => (
                  <tr key={u.id} className={u.is_active ? '' : 'opacity-50'}>
                    <td className="px-4 py-2.5">
                      <button type="button" onClick={() => setSelected(u.id)} className="text-left hover:text-amber-300">
                        <span className="font-medium text-gray-100">{u.name}</span>
                        {u.is_admin && <ShieldCheck className="inline w-3.5 h-3.5 ml-1 text-amber-400" aria-label="Super-admin" />}
                        <span className="block text-xs text-gray-400">{u.email}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-gray-300">{u.region_name || '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{u.scenarios}{u.published ? <span className="text-xs text-emerald-400"> ({u.published} pub)</span> : null}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{u.characters}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{u.runs}</td>
                    <td className="px-3 py-2.5 text-gray-400">{u.last_seen_at ? timeAgo(u.last_seen_at) : 'never'}</td>
                    <td className="px-3 py-2.5 text-gray-400">{timeAgo(u.created_at)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-right">
                      {u.id !== me?.id && (
                        <button type="button" onClick={() => toggle(u, 'is_active')}
                          title={u.is_active ? 'Account band karein' : 'Account chalu karein'} aria-label={u.is_active ? 'Disable account' : 'Enable account'}
                          className={`p-1.5 rounded-lg hover:bg-white/10 ${u.is_active ? 'text-red-300' : 'text-emerald-300'}`}>
                          {u.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
}

export function ReviewsView({ token, onOpenScenario, onChanged, onError }) {
  const [items, setItems] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(null);

  const load = () => api('/api/admin/reviews', { token }).then((r) => setItems(r.reviews)).catch((e) => onError(e.message));
  useEffect(() => { load(); }, [token]);

  const decide = async (id, approve) => {
    setBusy(id);
    try {
      await api(`/api/admin/scenarios/${id}/review`, { token, method: 'POST', body: { approve, note: notes[id] ?? '' } });
      await load();
      onChanged?.();
    } catch (e) { onError(e.message); } finally { setBusy(null); }
  };

  if (items === null) return <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>;
  if (items.length === 0) {
    return <p className="flex items-center gap-2 text-gray-400"><Inbox className="w-5 h-5" /> Koi publish request nahi. Sab saaf hai.</p>;
  }
  return (
    <div className="space-y-4 max-w-4xl">
      <p className="text-sm text-gray-400">Approve karne pe kahani player mein sab ko dikhne lagegi. Reject karne pe wajah user ko Kirdaar Studio mein dikhegi.</p>
      {items.map((s) => (
        <article key={s.id} className="rounded-xl bg-white/5 border border-white/10 p-5 space-y-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h3 className="text-lg font-semibold text-gray-100 flex-1">{s.title}</h3>
            <span className="text-xs text-gray-400">{s.owner_email} · {s.characters} kirdaar · {timeAgo(s.updated_at)}</span>
          </div>
          <p className="text-sm text-gray-300 line-clamp-3 whitespace-pre-line">{s.description}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onOpenScenario(s.id)} className="text-sm px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15">Poori kahani dekhein</button>
            <input className={`${inputCls} flex-1 min-w-48`} placeholder="Reject ki wajah (user ko dikhegi)" aria-label={`Reason to reject ${s.title}`}
              value={notes[s.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [s.id]: e.target.value }))} />
            <button type="button" disabled={busy === s.id || !(notes[s.id] ?? '').trim()} onClick={() => decide(s.id, false)}
              className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg text-red-300 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40">
              <XCircle className="w-4 h-4" /> Reject
            </button>
            <button type="button" disabled={busy === s.id} onClick={() => decide(s.id, true)}
              className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg text-emerald-200 bg-emerald-600/30 hover:bg-emerald-600/40 disabled:opacity-40">
              {busy === s.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} Approve
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
