import { useMemo, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { api, inputCls } from './common';
import { countryList, defaultLanguage, STORY_LANGUAGES } from '../lib/countries';
import { useStudioText } from '../i18n/studio';

// The user's own details. Country and story language are their "persona": the default language of their
// stories and the setting of scenarios the AI writes for them.

const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1.5';

export default function ProfileView({ token, me, onSaved, onError }) {
  const t = useStudioText().profile;
  const user = me?.user ?? {};
  const countries = useMemo(countryList, []);
  const [form, setForm] = useState({
    name: user.name ?? '', region: user.region ?? '', story_language: user.story_language || defaultLanguage(user.region),
  });
  const [busy, setBusy] = useState(false);
  const changed = form.name !== user.name || form.region !== user.region || form.story_language !== user.story_language;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const regionName = countries.find(([c]) => c === form.region)?.[1] ?? form.region;
      const res = await api('/api/auth/me', { token, method: 'PATCH', body: { ...form, region_name: regionName } });
      onSaved(res.user);
    } catch (err) { onError(err.message); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl! leading-tight! font-bold text-gray-100">{t.title}</h1>
        <p className="text-sm text-gray-400 mt-1">
          {t.sub}
        </p>
      </div>
      <div>
        <label className={labelCls} htmlFor="profile-email">{t.email}</label>
        <input id="profile-email" className={`${inputCls} opacity-60`} value={user.email ?? ''} disabled />
      </div>
      <div>
        <label className={labelCls} htmlFor="profile-name">{t.name}</label>
        <input id="profile-name" className={inputCls} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
      </div>
      <div className="grid sm:grid-cols-[1fr_11rem] gap-3">
        <div>
          <label className={labelCls} htmlFor="profile-region">{t.country}</label>
          <select id="profile-region" className={inputCls} value={form.region}
            onChange={(e) => setForm((f) => ({ ...f, region: e.target.value, story_language: defaultLanguage(e.target.value) }))}>
            <option value="" disabled>{t.pickCountry}</option>
            {countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="profile-language">{t.storyLanguage}</label>
          <select id="profile-language" className={inputCls} value={form.story_language}
            onChange={(e) => setForm((f) => ({ ...f, story_language: e.target.value }))}>
            {STORY_LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>
      <p className="text-xs text-gray-500">{t.note}</p>
      <button type="submit" disabled={busy || !changed || !form.name.trim() || !form.region}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-linear-to-r from-amber-500 to-orange-500 text-gray-950 text-sm font-bold disabled:opacity-40">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {t.save}
      </button>
    </form>
  );
}
