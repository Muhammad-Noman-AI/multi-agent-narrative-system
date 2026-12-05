import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, Users, MessageSquareCode, SlidersHorizontal, Save, Plus, Trash2, LogOut,
  Upload, Play, AlertTriangle, CheckCircle2, Loader2, X, Sparkles, History, Download, FileUp, Library, Database,
  Send, Undo2, ShieldCheck, ClipboardCheck, LayoutDashboard, UserRound,
} from 'lucide-react';
import { API_BASE, assetUrl, CHARACTER_COLORS, renewSession, TOKEN_KEY, uiLanguage } from '../lib/api';
import { api, inputCls, downloadJson, formatDate, timeAgo } from './common';
import RunsView from './RunsView';
import { ReviewsView, StatusBadge, UsersView } from './PeopleView';
import StudioHome from './StudioHome';
import ProfileView from './ProfileView';
import { useStudioText } from '../i18n/studio';
import { tr } from '../i18n/editor';
import { countryList } from '../lib/countries';
import { LANGUAGES, setLanguage as setWebsiteLanguage, useLanguage as useWebsiteLanguage } from '../i18n/i18n';

function readToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
}
function writeToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (_) {}
}

const PROMPT_INFO = {
  character: { label: 'Character — main prompt', help: 'Wraps every character turn. {persona} is the character\'s persona, {context} is goals/memory/recent dialogue built by the engine.' },
  character_language_urdu: { label: 'Character — Roman Urdu rule', help: 'Inserted as {language_rule} when the story runs in Roman Urdu.' },
  character_language_english: { label: 'Character — English rule', help: 'Inserted as {english_final} when the story runs in English. {english_style} is the character\'s English style.' },
  director_select_speaker: { label: 'Director — pick next speaker', help: 'Runs before every turn: chooses who speaks and writes the scene narration. Story phases live here.' },
  director_twist: { label: 'Director — twist', help: 'Runs once at the twist turn (Settings) to create a dramatic complication.' },
  director_conclusion: { label: 'Director — conclusion check', help: 'Decides whether the story should end and writes the ending.' },
  reviewer_urdu: { label: 'Reviewer — Roman Urdu', help: 'Quality gate after each turn. {character_review_notes} comes from each character\'s review notes.' },
  reviewer_english: { label: 'Reviewer — English', help: 'Same as above, for English mode.' },
  fallback_conclusion: { label: 'Fallback ending text', help: 'Plain text shown if the Director fails to write an ending at max turns. Not a template.' },
};

const SETTINGS_INFO = [
  ['max_turns', 'Max turns', 'Story is forced to end at this turn.'],
  ['min_turns', 'Min turns', 'Story cannot end before this turn.'],
  ['twist_turn', 'Twist turn', 'Turn at which the Director injects a twist.'],
  ['post_twist_turns', 'Turns after twist', 'Minimum turns after the twist before the story may end.'],
  ['min_actions', 'Min physical actions', 'Actions needed before the story may end.'],
  ['max_dialogue_length', 'Max dialogue length', 'Token limit hint for each line of dialogue.'],
  ['temperature', 'Temperature', 'LLM creativity, 0 (strict) to 2 (wild). Default 0.85.'],
];

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
}

function placeholdersIn(template) {
  const names = new Set();
  const cleaned = template.replace(/\{\{|\}\}/g, '');
  for (const m of cleaned.matchAll(/\{([^{}]*)\}/g)) names.add(m[1]);
  return [...names];
}

// Trim list items and keywords right before saving (inputs keep raw text while typing).
function normalizeForSave(data) {
  const clean = (list) => (list ?? []).map((x) => String(x).trim()).filter(Boolean);
  return {
    ...data,
    characters: data.characters.map((c) => ({
      ...c,
      goals: clean(c.goals),
      inventory: clean(c.inventory),
      appeals: Object.fromEntries(
        Object.entries(c.appeals ?? {})
          .map(([name, kws]) => [name.trim(), clean(kws)])
          .filter(([name]) => name),
      ),
    })),
  };
}

// ───────────────────────────── small UI pieces ─────────────────────────────

const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1.5';

function Field({ label, help, children }) {
  return (
    <div>
      {label && <label className={labelCls}>{label}</label>}
      {children}
      {help && <p className="text-xs text-gray-500 mt-1">{help}</p>}
    </div>
  );
}

function TextArea({ value, onChange, rows = 4, mono = false, ...rest }) {
  return (
    <textarea
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      rows={rows}
      spellCheck={!mono}
      className={`${inputCls} ${mono ? 'font-mono text-[13px] leading-relaxed' : 'leading-relaxed'} resize-y`}
      {...rest}
    />
  );
}

function ImagePicker({ value, onChange, scenarioId, token, onError, tall = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const upload = (file) => {
    if (!file) return;
    setBusy(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api(`/api/admin/scenarios/${scenarioId}/images`, {
          token, method: 'POST', body: { filename: file.name, data: reader.result },
        });
        onChange(res.url);
      } catch (e) {
        onError(e.message);
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex gap-3 items-start">
      <div className={`${tall ? 'w-24 h-32' : 'w-40 h-24'} shrink-0 rounded-lg bg-gray-800 border border-white/10 overflow-hidden flex items-center justify-center`}>
        {value ? <img src={assetUrl(value)} alt="" className="w-full h-full object-contain" /> : <span className="text-xs text-gray-500">{tr("No image")}</span>}
      </div>
      <div className="flex-1 space-y-2">
        <input className={inputCls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={tr("/img4.png or uploaded URL")} />
        <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-gray-200 disabled:opacity-50">
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          {tr('Upload image')}
        </button>
      </div>
    </div>
  );
}

// ───────────────────────────── tabs ─────────────────────────────

function StoryTab({ data, update, imageProps, onJsonError, statusSlot }) {
  const [settingText, setSettingText] = useState(() => JSON.stringify(data.setting ?? {}, null, 2));
  const [settingError, setSettingError] = useState('');

  // Text is re-created from saved data on mount, so it is valid again.
  useEffect(() => { onJsonError(false); }, []);

  const changeSetting = (text) => {
    setSettingText(text);
    try {
      const parsed = JSON.parse(text || '{}');
      if (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null) throw new Error(tr('Must be a JSON object'));
      setSettingError('');
      onJsonError(false);
      update((d) => ({ ...d, setting: parsed }));
    } catch (e) {
      setSettingError(e.message);
      onJsonError(true);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-5">
        {statusSlot}
        <Field label={tr("Title")}><input className={inputCls} value={data.title ?? ''} onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} /></Field>
        <Field label={tr("Subtitle")} help={tr("Shown under the title in the player, e.g. the location.")}>
          <input className={inputCls} value={data.subtitle ?? ''} onChange={(e) => update((d) => ({ ...d, subtitle: e.target.value }))} />
        </Field>
        <Field label={tr("Story seed / scenario")} help={tr("The opening situation. Every agent sees this.")}>
          <TextArea rows={12} value={data.description} onChange={(v) => update((d) => ({ ...d, description: v }))} />
        </Field>
        <Field label={tr('Region')} help={tr('Players from this country see the story first. Leave it global if it fits anywhere.')}>
          <select className={`${inputCls} w-72`} value={data.region ?? ''} onChange={(e) => update((d) => ({ ...d, region: e.target.value }))}>
            <option value="">{tr('Global (every country)')}</option>
            {countryList().map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </Field>
        <Field label={tr("Background image")}>
          <ImagePicker {...imageProps} value={data.background_image} onChange={(v) => update((d) => ({ ...d, background_image: v }))} />
        </Field>
      </div>
      <Field label={tr("Setting details (JSON)")} help={tr("Location, time, weather, crowd, vehicles… any keys you like.")}>
        <TextArea rows={22} mono value={settingText} onChange={changeSetting} />
        {settingError && <p className="text-xs text-red-400 mt-1">{tr('Invalid JSON')}: {settingError}</p>}
      </Field>
    </div>
  );
}

function AppealsEditor({ appeals, onChange }) {
  const entries = Object.entries(appeals ?? {});
  const setEntry = (idx, name, keywords) => {
    const next = entries.map((e, i) => (i === idx ? [name, keywords] : e));
    onChange(Object.fromEntries(next));
  };
  return (
    <div className="space-y-2">
      {entries.map(([name, keywords], idx) => (
        <div key={idx} className="grid grid-cols-1 sm:grid-cols-[14rem_1fr_auto] gap-2 items-start">
          <input className={inputCls} value={name} placeholder={tr("Appeal name")} aria-label={tr("Appeal name")}
            onChange={(e) => setEntry(idx, e.target.value, keywords)} />
          <input className={inputCls} value={keywords.join(',')} placeholder={tr("keyword, another keyword")} aria-label={tr("Keywords")}
            onChange={(e) => setEntry(idx, name, e.target.value.split(','))} />
          <button type="button" aria-label={tr("Remove appeal")} onClick={() => onChange(Object.fromEntries(entries.filter((_, i) => i !== idx)))}
            className="p-2 rounded-lg text-gray-500 hover:text-red-400 hover:bg-white/5"><X className="w-4 h-4" /></button>
        </div>
      ))}
      <button type="button" onClick={() => onChange({ ...appeals, [`New appeal ${entries.length + 1}`]: [] })}
        className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200"><Plus className="w-3.5 h-3.5" /> {tr("Add appeal")}</button>
    </div>
  );
}

function CharactersTab({ data, update, meta, imageProps }) {
  const [selected, setSelected] = useState(0);
  const chars = data.characters;
  const idx = Math.min(selected, chars.length - 1);
  const c = chars[idx];

  const setChar = (patch) => update((d) => ({
    ...d, characters: d.characters.map((ch, i) => (i === idx ? { ...ch, ...patch } : ch)),
  }));

  const addCharacter = () => {
    const n = chars.length + 1;
    update((d) => ({
      ...d,
      characters: [...d.characters, {
        key: `character_${n}`, name: `New Character ${n}`, label: `New Character ${n}`,
        description: '', goals: [], inventory: [], persona: '', english_style: '', appeals: {},
        review_notes_urdu: '', review_notes_english: '',
        voice: { voice: 'hi-IN-MadhurNeural', rate: '+0%', pitch: '+0Hz' }, image: '', color: 'rose',
      }],
    }));
    setSelected(chars.length);
  };

  const removeCharacter = () => {
    if (chars.length <= 2) return;
    if (!window.confirm(tr('Remove {name}? This takes effect when you save.', { name: c.name }))) return;
    update((d) => ({ ...d, characters: d.characters.filter((_, i) => i !== idx) }));
    setSelected(Math.max(0, idx - 1));
  };

  return (
    <div className="grid lg:grid-cols-[240px_1fr] gap-6">
      <div className="space-y-2">
        {chars.map((ch, i) => (
          <button key={i} type="button" onClick={() => setSelected(i)}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors ${i === idx ? 'bg-amber-500/10 border-amber-500/50' : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>
            <div className="w-10 h-10 rounded-lg bg-gray-800 overflow-hidden shrink-0">
              {ch.image && <img src={assetUrl(ch.image)} alt="" className="w-full h-full object-contain" />}
            </div>
            <div className="min-w-0">
              <div className={`text-sm font-medium truncate ${i === idx ? 'text-amber-300' : 'text-gray-200'}`}>{ch.name || 'Unnamed'}</div>
              <div className="text-xs text-gray-500 truncate">{ch.label}</div>
            </div>
          </button>
        ))}
        <button type="button" onClick={addCharacter}
          className="w-full inline-flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-dashed border-white/20 text-sm text-gray-300 hover:bg-white/5">
          <Plus className="w-4 h-4" /> {tr("Add character")}
        </button>
      </div>

      {c && (
        <div className="space-y-6">
          <section className="grid md:grid-cols-3 gap-4">
            <Field label={tr("Name")} help={tr("Used in prompts and by the Director.")}>
              <input className={inputCls} value={c.name} onChange={(e) => setChar({ name: e.target.value })} />
            </Field>
            <Field label={tr("Display label")} help={tr("Shown on the character card.")}>
              <input className={inputCls} value={c.label} onChange={(e) => setChar({ label: e.target.value })} />
            </Field>
            <Field label={tr("Key")} help={tr("Internal id (letters, numbers, _).")}>
              <input className={inputCls} value={c.key} onChange={(e) => setChar({ key: slugify(e.target.value) })} />
            </Field>
          </section>

          <section className="grid md:grid-cols-2 gap-6">
            <Field label={tr("Image")}>
              <ImagePicker {...imageProps} tall value={c.image} onChange={(v) => setChar({ image: v })} />
            </Field>
            <Field label={tr("Colour")}>
              <div className="flex flex-wrap gap-2">
                {(meta?.colors ?? Object.keys(CHARACTER_COLORS)).map((col) => (
                  <button key={col} type="button" aria-label={col} title={col} onClick={() => setChar({ color: col })}
                    className={`w-8 h-8 rounded-full ${CHARACTER_COLORS[col]?.swatch ?? 'bg-slate-500'} ${c.color === col ? 'ring-2 ring-offset-2 ring-offset-gray-950 ring-white' : ''}`} />
                ))}
              </div>
            </Field>
          </section>

          <Field label={tr("Short description")} help={tr("Seen by the Director and Reviewer (with goals).")}>
            <TextArea rows={4} value={c.description} onChange={(v) => setChar({ description: v })} />
          </Field>

          <section className="grid md:grid-cols-2 gap-4">
            <Field label={tr("Goals")} help={tr("One per line.")}>
              <TextArea rows={5} value={(c.goals ?? []).join('\n')} onChange={(v) => setChar({ goals: v.split('\n') })} />
            </Field>
            <Field label={tr("Inventory")} help={tr("One item per line.")}>
              <TextArea rows={5} value={(c.inventory ?? []).join('\n')} onChange={(v) => setChar({ inventory: v.split('\n') })} />
            </Field>
          </section>

          <Field label={tr("Persona (deep instructions)")} help={tr('The heart of the character: psychology, language, tactics per turn, flaws, how they address others. Goes into {persona}.')}>
            <TextArea rows={18} mono value={c.persona} onChange={(v) => setChar({ persona: v })} />
          </Field>

          <Field label={tr("English-mode style")} help={tr('How this character speaks when the story runs in English. Goes into {english_style}.')}>
            <TextArea rows={5} mono value={c.english_style} onChange={(v) => setChar({ english_style: v })} />
          </Field>

          <section className="grid md:grid-cols-2 gap-4">
            <Field label={tr("Reviewer notes — Roman Urdu")} help={tr("What the Reviewer checks for this character.")}>
              <TextArea rows={4} value={c.review_notes_urdu} onChange={(v) => setChar({ review_notes_urdu: v })} />
            </Field>
            <Field label={tr("Reviewer notes — English")}>
              <TextArea rows={4} value={c.review_notes_english} onChange={(v) => setChar({ review_notes_english: v })} />
            </Field>
          </section>

          <Field label={tr("Repeated appeals")} help={tr("Keywords that detect a repeated tactic. The more it's used, the more the character is told the crowd is tired of it.")}>
            <AppealsEditor appeals={c.appeals} onChange={(appeals) => setChar({ appeals })} />
          </Field>

          <section className="grid md:grid-cols-3 gap-4">
            <Field label={tr("TTS voice")}>
              <select className={inputCls} value={c.voice?.voice ?? ''} onChange={(e) => setChar({ voice: { ...c.voice, voice: e.target.value } })}>
                {[...new Set([c.voice?.voice, ...(meta?.voices ?? [])].filter(Boolean))].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
            <Field label={tr("Speed")} help={tr("e.g. +15% or -10%")}>
              <input className={inputCls} value={c.voice?.rate ?? ''} onChange={(e) => setChar({ voice: { ...c.voice, rate: e.target.value } })} />
            </Field>
            <Field label={tr("Pitch")} help={tr("e.g. +6Hz or -4Hz")}>
              <input className={inputCls} value={c.voice?.pitch ?? ''} onChange={(e) => setChar({ voice: { ...c.voice, pitch: e.target.value } })} />
            </Field>
          </section>

          <div className="pt-2 border-t border-white/10">
            <button type="button" onClick={removeCharacter} disabled={chars.length <= 2}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed">
              <Trash2 className="w-4 h-4" /> {tr("Remove character")}
            </button>
            {chars.length <= 2 && <span className="text-xs text-gray-500 ml-2">{tr("A story needs at least 2 characters.")}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function PromptsTab({ data, update, meta }) {
  const names = Object.keys(meta?.prompts ?? PROMPT_INFO);
  const [selected, setSelected] = useState(names[0]);
  const textRef = useRef(null);
  const spec = meta?.prompts?.[selected] ?? { allowed: [], required: [] };
  const value = data.prompts?.[selected] ?? '';
  const isTemplate = selected !== 'fallback_conclusion';

  const used = isTemplate ? placeholdersIn(value) : [];
  const unknown = used.filter((p) => !spec.allowed.includes(p));
  const missing = spec.required.filter((p) => !used.includes(p));

  const setValue = (v) => update((d) => ({ ...d, prompts: { ...d.prompts, [selected]: v } }));

  const insert = (name) => {
    const el = textRef.current;
    const token = `{${name}}`;
    if (!el) return setValue(value + token);
    const { selectionStart: a, selectionEnd: b } = el;
    setValue(value.slice(0, a) + token + value.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
  };

  return (
    <div className="grid lg:grid-cols-[260px_1fr] gap-6">
      <div className="space-y-1">
        {names.map((n) => (
          <button key={n} type="button" onClick={() => setSelected(n)}
            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${n === selected ? 'bg-amber-500/15 text-amber-300' : 'text-gray-300 hover:bg-white/5'}`}>
            {PROMPT_INFO[n] ? tr(PROMPT_INFO[n].label) : n}
          </button>
        ))}
      </div>
      <div className="space-y-3 min-w-0">
        <div>
          <h3 className="text-lg font-semibold text-gray-100">{PROMPT_INFO[selected] ? tr(PROMPT_INFO[selected].label) : selected}</h3>
          <p className="text-sm text-gray-400">{PROMPT_INFO[selected] ? tr(PROMPT_INFO[selected].help) : ''}</p>
        </div>
        {isTemplate && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-gray-400 mr-1">{tr("Placeholders (click to insert):")}</span>
              {spec.allowed.map((p) => (
                <button key={p} type="button" onClick={() => insert(p)}
                  className={`font-mono text-xs px-2 py-0.5 rounded-md border ${spec.required.includes(p) ? 'border-amber-500/50 text-amber-300' : 'border-white/15 text-gray-300'} hover:bg-white/10`}>
                  {`{${p}}`}{spec.required.includes(p) && ' *'}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">{tr('* required. For literal braces in JSON examples write')} <code className="text-gray-300">{'{{'}</code> and <code className="text-gray-300">{'}}'}</code>.</p>
          </div>
        )}
        {(unknown.length > 0 || missing.length > 0) && (
          <div className="flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              {unknown.length > 0 && <div>{tr('Unknown placeholder(s)')}: {unknown.map((u) => `{${u}}`).join(', ')}</div>}
              {missing.length > 0 && <div>{tr('Missing required')}: {missing.map((u) => `{${u}}`).join(', ')}</div>}
            </div>
          </div>
        )}
        <textarea ref={textRef} value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false}
          rows={isTemplate ? 32 : 6} className={`${inputCls} font-mono text-[13px] leading-relaxed resize-y`} />
      </div>
    </div>
  );
}

function SettingsTab({ data, update, meta }) {
  const settings = data.settings ?? {};
  const set = (key, v) => update((d) => ({ ...d, settings: { ...d.settings, [key]: v === '' ? '' : Number(v) } }));
  return (
    <div className="max-w-3xl space-y-6">
      <div className="grid sm:grid-cols-2 gap-5">
        {SETTINGS_INFO.map(([key, label, help]) => (
          <Field key={key} label={tr(label)} help={`${tr(help)}${meta?.default_settings?.[key] !== undefined ? ` ${tr('Default')}: ${meta.default_settings[key]}.` : ''}`}>
            <input type="number" step={key === 'temperature' ? 0.05 : 1} min={0} max={key === 'temperature' ? 2 : undefined}
              className={inputCls} value={settings[key] ?? ''} onChange={(e) => set(key, e.target.value)} />
          </Field>
        ))}
      </div>
      <p className="text-xs text-gray-500">The LLM models and API keys stay in the server's <code className="text-gray-300">.env</code> (GEMINI_MODEL, GEMINI_FALLBACK_MODELS, OPENAI_MODEL).</p>
    </div>
  );
}

// ───────────────────────────── login / sign up ─────────────────────────────

function AdminLogin({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api('/api/admin/login', { method: 'POST', body: { password } });
      onLogin(res.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white/5 border border-white/10 rounded-2xl p-8 space-y-5">
        <div>
          <h1 className="text-2xl leading-tight font-bold text-amber-300 flex items-center gap-2"><img src="/brand/icon.png" alt="" className="h-8 w-auto" /> Super-admin</h1>
          <p className="text-sm text-gray-400 mt-1">Users, reviews aur saari kahaniyan.</p>
        </div>
        <Field label="Admin password">
          <input type="password" autoFocus autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !password}
          className="w-full py-2.5 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white font-semibold disabled:opacity-50">
          {busy ? 'Checking…' : 'Log in'}
        </button>
      </form>
    </div>
  );
}

function NotAdmin({ onLogout }) {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center p-4">
      <div className="max-w-sm text-center space-y-4">
        <h1 className="text-2xl font-bold text-amber-300">Ye page sirf super-admin ke liye hai</h1>
        <p className="text-sm text-gray-400">Aapka apna Kirdaar Studio yahan hai:</p>
        <div className="flex justify-center gap-3">
          <a href="/studio" className="px-4 py-2 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white font-semibold">Mera Studio</a>
          <button type="button" onClick={onLogout} className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15">Log out</button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── New with AI ─────────────────────────────

const EXAMPLE_BRIEFS = [
  'Lahore ki shaadi mein khana waqt se pehle khatam ho gaya — dulhe ka baap, caterer, dulhan ki phuppo aur photographer aamne saamne.',
  'Karachi ke ek flat ki building mein lift phans gayi: landlord, ek naya kirayedar, chowkidar aur ek aunty jo sab jaanti hai.',
  'Islamabad ke petrol pump pe line torne pe jhagra: ek fauji retired colonel, ek food-delivery rider, pump manager aur ek TikToker.',
];

function GenerateDialog({ token, onClose, onCreated }) {
  const t = useStudioText().generate;
  const [brief, setBrief] = useState('');
  const [count, setCount] = useState(4);
  const [log, setLog] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = async () => {
    setRunning(true);
    setError('');
    setLog([]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(`${API_BASE}/api/admin/scenarios/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-UI-Lang': uiLanguage() },
        body: JSON.stringify({ brief, num_characters: count }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        let detail = `Request failed (${res.status})`;
        try { detail = (await res.json()).detail || detail; } catch (_) {}
        throw new Error(detail);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop();
        for (const part of parts) {
          if (!part.startsWith('data: ')) continue;
          const event = JSON.parse(part.slice(6));
          if (event.type === 'progress') setLog((l) => [...l, event.message]);
          else if (event.type === 'error') throw new Error(event.message);
          else if (event.type === 'done') { onCreated(event); return; }
        }
      }
      throw new Error(t.closedEarly);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="gen-title">
      <div className="w-full max-w-2xl bg-gray-900 border border-white/10 rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="gen-title" className="text-xl font-bold text-amber-300 flex items-center gap-2"><Sparkles className="w-5 h-5" /> {t.title}</h2>
            <p className="text-sm text-gray-400 mt-1">{t.body}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} disabled={running} className="p-1 text-gray-400 hover:text-gray-200 disabled:opacity-30"><X className="w-5 h-5" /></button>
        </div>

        <Field label={t.idea} help={t.ideaHelp}>
          <TextArea rows={4} value={brief} onChange={setBrief} disabled={running}
            placeholder={t.placeholder} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_BRIEFS.map((b) => (
            <button key={b} type="button" disabled={running} onClick={() => setBrief(b)}
              className="text-left text-xs px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 disabled:opacity-40">
              {b.length > 70 ? `${b.slice(0, 70)}…` : b}
            </button>
          ))}
        </div>
        <Field label={t.characters}>
          <select className={`${inputCls} w-32`} value={count} disabled={running} onChange={(e) => setCount(Number(e.target.value))}>
            {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>

        {(log.length > 0 || running) && (
          <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1.5 text-sm" aria-live="polite">
            {log.map((line, i) => (
              <div key={i} className="flex items-start gap-2 text-gray-300">
                <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-400 shrink-0" /> {line}
              </div>
            ))}
            {running && <div className="flex items-center gap-2 text-amber-300"><Loader2 className="w-4 h-4 animate-spin" /> {t.working}</div>}
          </div>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => (running ? abortRef.current?.abort() : onClose())}
            className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-white/10">{running ? t.stop : t.cancel}</button>
          <button type="button" onClick={run} disabled={running || brief.trim().length < 10}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white text-sm font-semibold disabled:opacity-40">
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {t.generate}
          </button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── history ─────────────────────────────

function HistoryTab({ token, scenarioId, currentVersion, dirty, onRestored, onError }) {
  const [versions, setVersions] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setVersions(null);
    setPreview(null);
    api(`/api/admin/scenarios/${scenarioId}/versions`, { token }).then((r) => setVersions(r.versions)).catch((e) => onError(e.message));
  }, [token, scenarioId, currentVersion]);

  const show = async (v) => {
    try { setPreview(await api(`/api/admin/scenarios/${scenarioId}/versions/${v}`, { token }).then((d) => ({ ...d, _v: v }))); }
    catch (e) { onError(e.message); }
  };
  const restore = async (v) => {
    if (dirty && !window.confirm(tr('You have unsaved changes. Restoring will discard them. Continue?'))) return;
    if (!window.confirm(tr('Restore version {v}? It becomes a new version, so nothing is lost.', { v }))) return;
    setBusy(true);
    try { onRestored(await api(`/api/admin/scenarios/${scenarioId}/versions/${v}/restore`, { token, method: 'POST' }), v); }
    catch (e) { onError(e.message); } finally { setBusy(false); }
  };

  if (!versions) return <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> {tr("Loading history…")}</div>;
  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      <div className="space-y-1.5">
        <p className="text-xs text-gray-500 mb-2">{tr("Every save stores a full copy of the scenario. Restore any version at any time.")}</p>
        {versions.map((v) => (
          <div key={v.version} className={`rounded-xl border p-3 ${preview?._v === v.version ? 'bg-amber-500/10 border-amber-500/50' : 'bg-white/5 border-white/10'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-gray-100">v{v.version} {v.version === currentVersion && <span className="text-xs font-normal text-emerald-300">({tr('current')})</span>}</span>
              <span className="text-xs text-gray-500" title={formatDate(v.created_at)}>{timeAgo(v.created_at)}</span>
            </div>
            <div className="text-xs text-gray-400 mt-0.5">{v.note}</div>
            <div className="flex gap-2 mt-2">
              <button type="button" onClick={() => show(v.version)} className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs">{tr("View")}</button>
              {v.version !== currentVersion && (
                <button type="button" disabled={busy} onClick={() => restore(v.version)} className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs disabled:opacity-40">{tr("Restore")}</button>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="min-w-0">
        {preview ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-gray-100">Version {preview._v}: {preview.title}</h3>
            <p className="text-sm text-gray-400">{preview.status} · {preview.characters?.length} characters: {preview.characters?.map((c) => c.name).join(', ')}</p>
            <pre className="text-xs bg-black/40 border border-white/10 rounded-lg p-3 max-h-[70vh] overflow-auto whitespace-pre-wrap text-gray-300">{JSON.stringify(preview, (k, v) => (k === '_v' ? undefined : v), 2)}</pre>
          </div>
        ) : <p className="text-sm text-gray-500">{tr("Select “View” to see a saved version.")}</p>}
      </div>
    </div>
  );
}

// ───────────────────────────── main ─────────────────────────────

// ───────────────────────────── publishing status ─────────────────────────────

// Users see where their scenario stands and ask to publish; the super-admin picks any status directly.
function StatusControl({ data, isAdmin, update, onSubmit, onWithdraw, busy, dirty }) {
  const t = useStudioText().status;
  if (isAdmin) {
    return (
      <Field label="Status" help={data.owner_id ? 'Ye ek user ki kahani hai. Publish requests "Reviews" mein bhi milti hain.' : 'Drafts are hidden from the player until published.'}>
        <select className={`${inputCls} w-48`} value={data.status ?? 'published'} onChange={(e) => update((d) => ({ ...d, status: e.target.value }))}>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          {data.owner_id && <option value="pending">Pending review</option>}
          {data.owner_id && <option value="rejected">Rejected</option>}
        </select>
      </Field>
    );
  }
  const status = data.status ?? 'draft';
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">{t.label}</span>
        <StatusBadge status={status} />
      </div>
      <p className="text-sm text-gray-400">{t.help[status]}</p>
      {status === 'rejected' && data.review_note && (
        <p className="text-sm rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 p-2.5"><b>{t.admin}:</b> {data.review_note}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {(status === 'draft' || status === 'rejected') && (
          <button type="button" onClick={onSubmit} disabled={busy || dirty} title={dirty ? t.saveFirst : ''}
            className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 disabled:opacity-40">
            <Send className="w-4 h-4" /> {t.submit}
          </button>
        )}
        {(status === 'pending' || status === 'published') && (
          <button type="button" onClick={onWithdraw} disabled={busy}
            className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg bg-white/10 text-gray-200 hover:bg-white/15 disabled:opacity-40">
            <Undo2 className="w-4 h-4" /> {status === 'pending' ? t.withdraw : t.makePrivate}
          </button>
        )}
      </div>
    </div>
  );
}

// ───────────────────────────── new scenario / empty state ─────────────────────────────

function NewScenarioDialog({ sources, defaultSource, onClose, onCreate }) {
  const t = useStudioText().newDialog;
  const [title, setTitle] = useState('');
  const [source, setSource] = useState(defaultSource ?? sources[0]?.id ?? '');
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="new-title">
      <form className="w-full max-w-md bg-gray-900 border border-white/10 rounded-2xl p-6 space-y-5"
        onSubmit={(e) => { e.preventDefault(); onCreate(title.trim(), source); }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="new-title" className="text-xl font-bold text-amber-300">{t.title}</h2>
            <p className="text-sm text-gray-400 mt-1">{t.body}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 text-gray-400 hover:text-gray-200"><X className="w-5 h-5" /></button>
        </div>
        <Field label={t.titleLabel}><input autoFocus className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.placeholder} /></Field>
        <Field label={t.startFrom}>
          <select className={inputCls} value={source} onChange={(e) => setSource(e.target.value)}>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.title}{s.mine ? ` (${t.mine})` : ''}</option>)}
          </select>
        </Field>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-white/10">{t.cancel}</button>
          <button type="submit" disabled={!slugify(title) || !source}
            className="px-4 py-2 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white text-sm font-semibold disabled:opacity-40">{t.create}</button>
        </div>
      </form>
    </div>
  );
}

function Welcome({ name, usage, onNew, onGenerate, disabled }) {
  const t = useStudioText().welcome;
  return (
    <div className="max-w-2xl mx-auto text-center py-12 space-y-6">
      <img src="/brand/icon.png" alt="" className="h-16 w-auto mx-auto" />
      <div>
        <h2 className="text-3xl font-bold text-gray-100">{t.hello(name)}</h2>
        <p className="text-gray-400 mt-2">{t.body}</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3 text-left">
        <button type="button" onClick={onGenerate} disabled={disabled}
          className="rounded-xl p-5 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 disabled:opacity-40">
          <Sparkles className="w-6 h-6 text-amber-300" />
          <p className="font-semibold text-gray-100 mt-2">{t.aiTitle}</p>
          <p className="text-sm text-gray-400 mt-1">{t.aiBody}
            {usage && t.left(Math.max(usage.generate.limit - usage.generate.used, 0))}</p>
        </button>
        <button type="button" onClick={onNew} disabled={disabled}
          className="rounded-xl p-5 bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-40">
          <Plus className="w-6 h-6 text-gray-200" />
          <p className="font-semibold text-gray-100 mt-2">{t.copyTitle}</p>
          <p className="text-sm text-gray-400 mt-1">{t.copyBody}</p>
        </button>
      </div>
      <p className="text-xs text-gray-500">{t.note}</p>
    </div>
  );
}

const TABS = [
  ['story', 'Story', BookOpen],
  ['characters', 'Characters', Users],
  ['prompts', 'Prompts', MessageSquareCode],
  ['settings', 'Settings', SlidersHorizontal],
  ['history', 'History', History],
];

export default function AdminApp({ mode = 'studio' }) {
  const tx = useStudioText();
  const websiteLanguage = useWebsiteLanguage();
  const [token, setToken] = useState(readToken);
  const [me, setMe] = useState(null); // { user: {id, email, name, is_admin}, usage }
  const [meta, setMeta] = useState(null);
  const [view, setView] = useState(mode === 'admin' ? 'users' : 'home'); // home | scenarios | stories | users | reviews
  const [scenarios, setScenarios] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [listLoaded, setListLoaded] = useState(false);
  const [scenarioId, setScenarioId] = useState(null);
  const [data, setData] = useState(null);
  const [savedJson, setSavedJson] = useState('');
  const [tab, setTab] = useState('story');
  const [status, setStatus] = useState(null); // {type: 'ok'|'error', text}
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [jsonError, setJsonError] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const importRef = useRef(null);
  const [noSession, setNoSession] = useState(false); // studio: the guest session could not be (re)started

  const isAdmin = !!me?.user?.is_admin;
  const dirty = data !== null && JSON.stringify(data) !== savedJson;
  const dbOnline = meta?.database !== false;

  const logout = () => {
    if (mode === 'studio') {
      // No login: a rejected session just becomes a fresh guest session.
      renewSession().then((t) => (t ? window.location.reload() : setNoSession(true)));
      return;
    }
    writeToken('');
    setToken('');
    setMe(null);
    setData(null);
    setScenarioId(null);
    setScenarios([]);
    setListLoaded(false);
    setView('users');
  };
  const handleError = (e) => {
    if (e.status === 401) logout();
    setStatus({ type: 'error', text: e.message });
  };

  const loadList = async () => {
    const res = await api('/api/admin/scenarios', { token });
    setScenarios(res.scenarios ?? []);
    setTemplates(res.templates ?? []);
    setListLoaded(true);
    return res;
  };
  const refreshMe = async () => {
    try { setMe(await api('/api/auth/me', { token })); } catch (e) { handleError(e); }
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const [who, info] = await Promise.all([api('/api/auth/me', { token }), api('/api/admin/meta', { token })]);
        setMe(who);
        setMeta(info);
        const res = await loadList();
        const list = res.scenarios ?? [];
        setScenarioId((cur) => cur ?? list.find((s) => s.id === res.default)?.id ?? list[0]?.id ?? null);
      } catch (e) { handleError(e); }
    })();
  }, [token]);

  useEffect(() => {
    if (!token || !scenarioId) return;
    (async () => {
      try {
        const res = await api(`/api/admin/scenarios/${scenarioId}`, { token });
        setData(res);
        setSavedJson(JSON.stringify(res));
        setJsonError(false);
      } catch (e) { handleError(e); }
    })();
  }, [token, scenarioId]);

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const imageProps = useMemo(() => ({
    scenarioId, token, onError: (msg) => setStatus({ type: 'error', text: msg }),
  }), [scenarioId, token]);

  if (!token || noSession) {
    if (mode === 'studio') {
      return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
          <div className="max-w-sm text-center space-y-4">
            <p className="text-gray-300" role="alert">{tx.noSession}</p>
            <button type="button" onClick={() => renewSession().then((t) => t && window.location.reload())}
              className="px-4 py-2 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white font-semibold">{tx.retry}</button>
          </div>
        </div>
      );
    }
    return <AdminLogin onLogin={(t) => { writeToken(t); setToken(t); setStatus(null); }} />;
  }
  if (me && mode === 'admin' && !me.user.is_admin) return <NotAdmin onLogout={logout} />;
  if (me && mode === 'studio' && me.user.id === null) { window.location.replace('/admin'); return null; }

  const confirmDiscard = () => !dirty || window.confirm(tx.msg.unsaved);

  const switchScenario = (id) => {
    if (id === scenarioId || !confirmDiscard()) return;
    setData(null);
    setStatus(null);
    setScenarioId(id);
  };

  const applySaved = (res) => {
    setData(res);
    setSavedJson(JSON.stringify(res));
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    const wasPublished = data.status === 'published';
    try {
      const res = await api(`/api/admin/scenarios/${scenarioId}`, { token, method: 'PUT', body: normalizeForSave(data) });
      applySaved(res);
      await loadList();
      setStatus({ type: 'ok', text: !isAdmin && wasPublished && res.status === 'pending' ? tx.msg.backToReview : tx.msg.saved });
    } catch (e) { handleError(e); } finally { setSaving(false); }
  };

  // Submit for review / take back: only the status changes, so keep any unsaved edits.
  const changeStatus = async (action) => {
    setStatusBusy(true);
    try {
      const res = await api(`/api/admin/scenarios/${scenarioId}/${action}`, { token, method: 'POST' });
      const patch = { status: res.status, review_note: res.review_note };
      setData((d) => ({ ...d, ...patch }));
      setSavedJson((j) => JSON.stringify({ ...JSON.parse(j), ...patch }));
      await loadList();
      setStatus({ type: 'ok', text: action === 'submit' ? tx.msg.submitted : tx.msg.private });
    } catch (e) { handleError(e); } finally { setStatusBusy(false); }
  };

  const openScenario = async (id, message) => {
    if (!confirmDiscard()) return;
    await loadList();
    setData(null);
    setScenarioId(id);
    setTab('story');
    setView('scenarios');
    setStatus(message ? { type: 'ok', text: message } : null);
  };

  const createScenario = async (title, source) => {
    const id = slugify(title);
    if (!id) return setStatus({ type: 'error', text: tx.msg.titleNeeded });
    try {
      const res = await api('/api/admin/scenarios', { token, method: 'POST', body: { id, title, copy_from: source } });
      setShowNew(false);
      setSavedJson(JSON.stringify(data));  // nothing to discard: the user already confirmed
      await openScenario(res.id, tx.msg.created(title));
    } catch (e) { handleError(e); }
  };

  const onGenerated = async (event) => {
    setShowGenerate(false);
    refreshMe();
    await openScenario(event.id);
    const extra = event.warnings?.length ? ` Note: ${event.warnings.join(' ')}` : '';
    setStatus({ type: event.warnings?.length ? 'error' : 'ok',
      text: (isAdmin ? `Draft “${event.title}” created. Review it, add images, set Status to Published and Save.` : tx.msg.generated(event.title)) + extra });
  };

  const deleteScenario = async () => {
    if (!window.confirm(tx.msg.confirmDelete(data?.title))) return;
    try {
      await api(`/api/admin/scenarios/${scenarioId}`, { token, method: 'DELETE' });
      const res = await loadList();
      const list = res.scenarios ?? [];
      setData(null);
      setSavedJson('');
      setScenarioId(list.find((s) => s.id === res.default)?.id ?? list[0]?.id ?? null);
      setStatus({ type: 'ok', text: tx.msg.deleted });
    } catch (e) { handleError(e); }
  };

  const exportScenario = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/scenarios/${scenarioId}/export`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || `Export failed (${res.status})`);
      downloadJson(`${scenarioId}.scenario.json`, await res.text());
    } catch (e) { handleError(e); }
  };

  const importScenario = async (file) => {
    if (!file || !confirmDiscard()) return;
    try {
      const payload = JSON.parse(await file.text());
      const res = await api('/api/admin/scenarios/import', { token, method: 'POST', body: payload });
      await openScenario(res.id, tx.msg.imported(res.title));
    } catch (e) { handleError(e instanceof SyntaxError ? new Error(tx.msg.invalidJson) : e); }
  };

  const update = (fn) => setData((d) => fn(d));
  const isDefault = scenarioId === 'rickshaw_accident';
  const hasScenarios = scenarios.length > 0;
  const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm';
  const sources = [...scenarios.map((s) => ({ ...s, mine: !isAdmin })), ...templates];
  const usage = me?.usage;
  const sections = mode === 'admin'
    ? [['users', 'Dashboard', LayoutDashboard], ['reviews', 'Reviews', ClipboardCheck], ['scenarios', 'Scenarios', BookOpen], ['stories', 'Stories', Library]]
    : [['home', tx.tabs.home, LayoutDashboard], ['scenarios', tx.tabs.scenarios, BookOpen], ['stories', tx.tabs.stories, Library], ['profile', tx.tabs.profile, UserRound]];
  const leaveTo = (key) => { if (key === view) return; if (view !== 'scenarios' || confirmDiscard()) { setView(key); setStatus(null); } };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {showGenerate && <GenerateDialog token={token} onClose={() => setShowGenerate(false)} onCreated={onGenerated} />}
      {showNew && <NewScenarioDialog sources={sources} defaultSource={scenarioId ?? templates[0]?.id}
        onClose={() => setShowNew(false)} onCreate={createScenario} />}
      <input ref={importRef} type="file" accept=".json,application/json" className="hidden"
        onChange={(e) => { importScenario(e.target.files?.[0]); e.target.value = ''; }} />
      <header className="sticky top-0 z-20 bg-gray-950/95 backdrop-blur border-b border-white/10">
        <div className="px-4 md:px-6 py-3 flex flex-wrap items-center gap-3">
          <a href="/" className="text-lg font-bold text-amber-300 mr-1 flex items-center gap-2"><img src="/brand/icon.png" alt="" className="h-6 w-auto" /> Kirdaar Studio{mode === 'admin' && <span className="text-xs font-semibold text-gray-400 ml-1">ADMIN</span>}</a>
          <div className="flex rounded-lg bg-white/5 p-0.5" role="tablist" aria-label="Section">
            {sections.map(([key, label, Icon]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => leaveTo(key)}
                className={`${btn} ${view === key ? 'bg-amber-500/20 text-amber-300' : 'text-gray-400 hover:text-gray-200'}`}>
                <Icon className="w-4 h-4" /> {tr(label)}
              </button>
            ))}
          </div>

          {view === 'scenarios' && (
            <>
              {hasScenarios && (
                <>
                  <label htmlFor="admin-scenario" className="sr-only">Scenario</label>
                  <select id="admin-scenario" value={scenarioId ?? ''} onChange={(e) => switchScenario(e.target.value)}
                    className="bg-gray-900 border border-white/15 rounded-lg px-3 py-1.5 text-sm min-w-48 max-w-72">
                    {scenarios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}{isAdmin && !s.owner_id && s.status === 'draft' ? ' (draft)' : tx.suffix[s.status] ?? ''}{isAdmin && s.owner_email ? ` — ${s.owner_email}` : ''}
                      </option>
                    ))}
                  </select>
                  {data?.version && <span className="text-xs text-gray-500" title={data.updated_at ? `Last saved ${formatDate(data.updated_at)}` : ''}>v{data.version}</span>}
                </>
              )}
              <button type="button" onClick={() => confirmDiscard() && setShowNew(true)} disabled={!dbOnline} className={`${btn} bg-white/10 hover:bg-white/15 disabled:opacity-30`}>
                <Plus className="w-4 h-4" /> {tx.new}
              </button>
              <button type="button" onClick={() => confirmDiscard() && setShowGenerate(true)} disabled={!dbOnline}
                className={`${btn} bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 disabled:opacity-30`}>
                <Sparkles className="w-4 h-4" /> {tx.newWithAI}
              </button>
              {hasScenarios && (
                <>
                  <button type="button" onClick={exportScenario} disabled={!data || !dbOnline} title="Export: download this scenario with its images" aria-label="Export scenario"
                    className={`${btn} text-gray-300 hover:bg-white/10 disabled:opacity-30`}><Download className="w-4 h-4" /> <span className="hidden 2xl:inline">{tx.export}</span></button>
                </>
              )}
              <button type="button" onClick={() => importRef.current?.click()} disabled={!dbOnline} title="Import a scenario file as a new scenario" aria-label="Import scenario"
                className={`${btn} text-gray-300 hover:bg-white/10 disabled:opacity-30`}><FileUp className="w-4 h-4" /> <span className="hidden 2xl:inline">{tx.import}</span></button>
              {hasScenarios && (
                <button type="button" onClick={deleteScenario} disabled={isDefault || !data || !dbOnline} title={isDefault ? 'The default scenario cannot be deleted' : 'Delete scenario'} aria-label="Delete scenario"
                  className={`${btn} text-red-300 hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed`}>
                  <Trash2 className="w-4 h-4" /> <span className="hidden 2xl:inline">{tx.delete}</span>
                </button>
              )}
            </>
          )}
          <div className="flex-1" />
          {usage && (
            <span className="hidden md:inline text-xs text-gray-400" title={tx.last24h}>
              AI {usage.generate.used}/{usage.generate.limit} · Runs {usage.run.used}/{usage.run.limit}
            </span>
          )}
          <a href="/play" onClick={(e) => { if (!confirmDiscard()) e.preventDefault(); }}
            className={`${btn} text-gray-300 hover:bg-white/10`}>
            <Play className="w-4 h-4" /> {tx.player}
          </a>
          {view === 'scenarios' && data && (
            <button type="button" onClick={save} disabled={!dirty || saving || jsonError || !dbOnline}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-linear-to-r from-amber-600 to-orange-600 text-white text-sm font-semibold disabled:opacity-40">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {dirty ? tx.saveChanges : tx.saved}
            </button>
          )}
          <select value={websiteLanguage} onChange={(e) => setWebsiteLanguage(e.target.value)} aria-label="Website language"
            className="bg-transparent border border-white/15 rounded-full px-2.5 py-1 text-xs text-gray-300">
            {LANGUAGES.map(([code, name]) => <option key={code} value={code} className="bg-gray-900">{name}</option>)}
          </select>
          <button type="button" onClick={() => mode === 'studio' && leaveTo('profile')} disabled={mode !== 'studio'}
            className="text-sm text-gray-300 flex items-center gap-1.5 enabled:hover:text-amber-300" title={mode === 'admin' ? me?.user?.email || 'Super-admin' : ''}>
            {isAdmin && <ShieldCheck className="w-4 h-4 text-amber-400" aria-label="Super-admin" />}
            <span className="max-w-32 truncate">{me?.user?.name || ''}</span>
          </button>
          {mode === 'admin' && (
            <button type="button" onClick={() => confirmDiscard() && logout()} aria-label={tx.logout} title={tx.logout}
              className="p-2 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-white/10"><LogOut className="w-4 h-4" /></button>
          )}
        </div>
        {view === 'scenarios' && data && (
          <nav className="px-4 md:px-6 flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {TABS.map(([key, label, Icon]) => (
              <button key={key} type="button" onClick={() => setTab(key)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm border-b-2 -mb-px whitespace-nowrap ${tab === key ? 'border-amber-500 text-amber-300' : 'border-transparent text-gray-400 hover:text-gray-200'}`}>
                <Icon className="w-4 h-4" /> {tr(label)}
              </button>
            ))}
          </nav>
        )}
      </header>

      {!dbOnline && (
        <div className="mx-4 md:mx-6 mt-4 flex items-start gap-2 rounded-lg p-3 text-sm bg-amber-500/10 border border-amber-500/30 text-amber-200">
          <Database className="w-4 h-4 mt-0.5 shrink-0" />
          <span>The database is not connected, so the panel is <b>read-only</b>: scenarios come from the backup files and nothing can be saved. Story runs aren't recorded. Check <code>DATABASE_URL</code> and restart the API.</span>
        </div>
      )}

      {status && (
        <div className={`mx-4 md:mx-6 mt-4 flex items-start gap-2 rounded-lg p-3 text-sm ${status.type === 'ok' ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' : 'bg-red-500/10 border border-red-500/30 text-red-300'}`} role="status">
          {status.type === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
          <span className="flex-1">{status.text}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setStatus(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      <main className="px-4 md:px-6 py-6">
        {view === 'home' ? (
          <StudioHome token={token} me={me} onOpenScenario={openScenario} onError={(msg) => setStatus({ type: 'error', text: msg })}
            onNew={() => setShowNew(true)} onGenerate={() => setShowGenerate(true)} onProfile={() => leaveTo('profile')} />
        ) : view === 'profile' ? (
          <ProfileView token={token} me={me} onError={(msg) => setStatus({ type: 'error', text: msg })}
            onSaved={(user) => { setMe((m) => ({ ...m, user })); setStatus({ type: 'ok', text: tx.profile.saved }); }} />
        ) : view === 'users' ? (
          <UsersView token={token} me={me?.user} onOpenScenario={openScenario} onError={(msg) => setStatus({ type: 'error', text: msg })} />
        ) : view === 'reviews' ? (
          <ReviewsView token={token} onOpenScenario={openScenario} onChanged={loadList} onError={(msg) => setStatus({ type: 'error', text: msg })} />
        ) : view === 'stories' ? (
          dbOnline
            ? <RunsView token={token} scenarios={scenarios} isAdmin={isAdmin} onError={(msg) => setStatus({ type: 'error', text: msg })} />
            : <p className="text-sm text-gray-500">Story runs are stored in the database, which is not connected.</p>
        ) : listLoaded && !hasScenarios ? (
          <Welcome name={me?.user?.name} usage={usage} disabled={!dbOnline}
            onNew={() => setShowNew(true)} onGenerate={() => setShowGenerate(true)} />
        ) : !data ? (
          <div className="flex items-center gap-2 text-gray-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading…</div>
        ) : (
          <div key={scenarioId}>
            {tab === 'story' && (
              <StoryTab data={data} update={update} imageProps={imageProps} onJsonError={setJsonError}
                statusSlot={<StatusControl data={data} isAdmin={isAdmin} update={update} busy={statusBusy} dirty={dirty}
                  onSubmit={() => changeStatus('submit')} onWithdraw={() => changeStatus('withdraw')} />} />
            )}
            {tab === 'characters' && <CharactersTab data={data} update={update} meta={meta} imageProps={imageProps} />}
            {tab === 'prompts' && <PromptsTab data={data} update={update} meta={meta} />}
            {tab === 'settings' && <SettingsTab data={data} update={update} meta={meta} />}
            {tab === 'history' && (dbOnline
              ? <HistoryTab token={token} scenarioId={scenarioId} currentVersion={data.version} dirty={dirty}
                  onError={(msg) => setStatus({ type: 'error', text: msg })}
                  onRestored={(res, v) => { applySaved(res); loadList(); setStatus({ type: 'ok', text: tr('Restored version {v} (saved as v{saved}).', { v, saved: res.version }) }); }} />
              : <p className="text-sm text-gray-500">History is stored in the database, which is not connected.</p>)}
          </div>
        )}
      </main>
    </div>
  );
}
