import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Circle, Loader2, Plus, RotateCcw, Shuffle, Sparkles,
  Trash2, Volume2, Wand2, X,
} from 'lucide-react';
import { API_BASE, CHARACTER_COLORS, uiLanguage } from '../lib/api';
import { api, inputCls } from './common';
import { postSSE } from './sse';
import { useWizardText } from '../i18n/studio';

/**
 * "New with AI" as a four-step wizard: Idea → Questions → Outline (approve) → Build → Result.
 * Steps 1-3 are cheap; only Build runs the expensive persona + prompt calls, on the approved outline.
 * The idea, answers and outline are kept in localStorage so closing or refreshing loses nothing.
 */

const EXAMPLES = [
  'Lahore ki shaadi mein khana waqt se pehle khatam ho gaya — dulhe ka baap, caterer, dulhan ki phuppo aur photographer aamne saamne.',
  'Karachi ke ek flat ki building mein lift phans gayi: landlord, ek naya kirayedar, chowkidar aur ek aunty jo sab jaanti hai.',
  'Islamabad ke petrol pump pe line torne pe jhagra: ek fauji retired colonel, ek food-delivery rider, pump manager aur ek TikToker.',
  'Peshawar ki ek bus mein conductor ne kiraya double maang liya: ek student, ek bazurg, conductor aur driver jo kuch nahi sunta.',
  'A wedding photographer deletes the only video of the nikkah by mistake. The groom’s mother, the photographer, the bride’s brother and the event manager are in the room.',
];
const STEP_KEYS = ['idea', 'questions', 'outline', 'build'];
const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1.5';
const btn = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';
const primary = `${btn} bg-linear-to-r from-amber-600 to-orange-600 text-white`;
const ghost = `${btn} text-gray-300 hover:bg-white/10`;
const chip = (on) => `px-3 py-1.5 rounded-full text-sm border focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
  on ? 'bg-amber-500 text-black border-amber-500 font-semibold' : 'bg-white/5 border-white/15 text-gray-200 hover:bg-white/10'}`;

function draftKey(token) {
  // One draft per signed-in user (or guest); the token's tail is enough to tell them apart.
  return `studio-wizard:${(token || '').slice(-16)}`;
}

/** Client-side, no LLM: what a good idea has (place, incident, people, why they can't leave). */
function briefHints(brief) {
  const b = brief.toLowerCase();
  const missing = [];
  if (!/\b(mein|me|par|pe|at|in|on|road|street|market|bazaar|building|flat|bus|shaadi|wedding|office|lift|pump|school|hospital|karachi|lahore|islamabad|peshawar|city|park|station)\b/.test(b)) missing.push('place');
  if (!/(gayi|gaya|hua|hui|khatam|toot|phans|crash|hit|broke|lost|stuck|deleted|fight|jhagra|maang|missing|late|spilled|wrong)/.test(b)) missing.push('incident');
  if ((b.match(/,|aur|and|:/g) || []).length < 2) missing.push('who');
  if (!/(phans|stuck|locked|band|crowd|log|blocked|can't|cannot|nahi ja|police|room|bus|lift|line|wedding|shaadi)/.test(b)) missing.push('stuck');
  return missing;
}

function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 640px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

export default function StudioWizard({ token, onClose, onCreated }) {
  const t = useWizardText();
  const isMobile = useIsMobile();
  const dialogRef = useRef(null);
  const abortRef = useRef(null);

  const saved = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(draftKey(token)) || 'null'); } catch { return null; }
  }, [token]);
  const [offerResume, setOfferResume] = useState(Boolean(saved?.brief));

  const [step, setStep] = useState('idea');               // idea | questions | outline | build | result
  const [brief, setBrief] = useState('');
  const [count, setCount] = useState(4);
  const [clarified, setClarified] = useState(null);       // {questions, assumptions, ready, forBrief}
  const [answers, setAnswers] = useState({});             // id -> string | string[] | null (null = let AI decide)
  const [qIndex, setQIndex] = useState(0);
  const [outline, setOutline] = useState(null);
  const [busy, setBusy] = useState('');                   // which action is waiting for the server
  const [error, setError] = useState('');
  const [rerollNote, setRerollNote] = useState('');
  const [replaceFor, setReplaceFor] = useState(null);     // character index being changed with AI
  const [replaceText, setReplaceText] = useState('');
  const [addText, setAddText] = useState('');
  const [progress, setProgress] = useState([]);           // build steps the server reported
  const [readyCast, setReadyCast] = useState([]);         // names whose persona finished
  const [result, setResult] = useState(null);             // {id, title, warnings}
  const [scenario, setScenario] = useState(null);         // the saved draft, for the summary
  const [submitted, setSubmitted] = useState(false);
  const [playing, setPlaying] = useState('');

  // ── persistence ──
  useEffect(() => {
    if (offerResume || step === 'result') return;
    const draft = { brief, count, clarified, answers, outline, step: step === 'build' ? 'outline' : step };
    try { localStorage.setItem(draftKey(token), JSON.stringify(draft)); } catch { /* storage full or private */ }
  }, [token, offerResume, step, brief, count, clarified, answers, outline]);

  const resume = () => {
    setBrief(saved.brief || ''); setCount(saved.count || 4); setClarified(saved.clarified || null);
    setAnswers(saved.answers || {}); setOutline(saved.outline || null);
    setStep(saved.step && saved.step !== 'build' ? saved.step : 'idea');
    setOfferResume(false);
  };
  const startOver = () => {
    try { localStorage.removeItem(draftKey(token)); } catch { /* ignore */ }
    setOfferResume(false);
  };

  // ── dialog behaviour: focus, Escape, focus trap, warn before leaving mid-build ──
  const building = step === 'build' && busy === 'build';
  const requestClose = () => {
    if (building) { if (!window.confirm(t.confirmStop)) return; abortRef.current?.abort(); }
    onClose();
  };
  useEffect(() => {
    dialogRef.current?.querySelector('textarea, input, button')?.focus();
  }, [step, offerResume]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); requestClose(); }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll('button, input, textarea, select, a[href]')].filter((el) => !el.disabled);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    const beforeUnload = (e) => { if (building) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', beforeUnload); };
  });
  useEffect(() => () => abortRef.current?.abort(), []);

  // ── server calls ──
  const call = async (key, fn) => {
    setBusy(key); setError('');
    try { return await fn(); } catch (e) { setError(e.message || t.errors.generic); return null; } finally { setBusy(''); }
  };

  const answerList = () => (clarified?.questions ?? []).map((q) => ({
    id: q.id, question: q.text, answer: answers[q.id] ?? '',
  })).filter((a) => (Array.isArray(a.answer) ? a.answer.length : String(a.answer).trim()));

  const goQuestions = async () => {
    if (clarified && clarified.forBrief === brief) { setStep('questions'); return; }
    const res = await call('clarify', () => api('/api/admin/scenarios/clarify', { token, method: 'POST', body: { brief, ui_language: uiLanguage() } }));
    if (!res) return;
    setClarified({ ...res, forBrief: brief });
    setAnswers({}); setQIndex(0); setOutline(null);
    setStep('questions');
  };

  const makeOutline = async (note = '') => {
    const res = await call(note ? 'reroll' : 'outline', () => api('/api/admin/scenarios/outline', {
      token, method: 'POST', body: { brief, answers: answerList(), num_characters: count, note },
    }));
    if (!res) return;
    setOutline(res); setRerollNote(''); setStep('outline');
  };

  const replaceCharacter = async (index, instruction, adding = false) => {
    const res = await call(adding ? 'add' : `replace-${index}`, () => api('/api/admin/scenarios/outline/character', {
      token, method: 'POST', body: { blueprint: outline, character_name: outline.characters[index].name, instruction },
    }));
    if (!res) {
      if (adding) setOutline((o) => ({ ...o, characters: o.characters.filter((_, i) => i !== index) }));
      return;
    }
    setOutline((o) => ({ ...o, characters: o.characters.map((c, i) => (i === index ? res.character : c)) }));
    setReplaceFor(null); setReplaceText(''); setAddText('');
  };

  const addCharacter = () => {
    const used = new Set(outline.characters.map((c) => c.color));
    const color = Object.keys(CHARACTER_COLORS).find((c) => !used.has(c)) || 'slate';
    const placeholder = { name: `New character ${outline.characters.length + 1}`, label: 'New character', role: addText,
      gender: '', description: addText, goals: ['to be decided', 'to be decided too', 'still to be decided'],
      inventory: ['phone'], leverage: '', vulnerability: '', fear: '', voice: {}, color };
    const index = outline.characters.length;
    setOutline((o) => ({ ...o, characters: [...o.characters, placeholder] }));
    // the state update above is not visible yet inside this call: send the new outline explicitly
    const next = { ...outline, characters: [...outline.characters, placeholder] };
    setBusy('add'); setError('');
    api('/api/admin/scenarios/outline/character', { token, method: 'POST',
      body: { blueprint: next, character_name: placeholder.name, instruction: `A new character: ${addText}` } })
      .then((res) => { setOutline((o) => ({ ...o, characters: o.characters.map((c, i) => (i === index ? res.character : c)) })); setAddText(''); })
      .catch((e) => { setError(e.message); setOutline((o) => ({ ...o, characters: o.characters.filter((_, i) => i !== index) })); })
      .finally(() => setBusy(''));
  };

  const editCharacter = (index, patch) => setOutline((o) => ({
    ...o, characters: o.characters.map((c, i) => (i === index ? { ...c, ...patch } : c)),
  }));

  const build = async () => {
    setStep('build'); setProgress([]); setReadyCast([]); setError(''); setBusy('build');
    const controller = new AbortController();
    abortRef.current = controller;
    let finished = null;
    try {
      await postSSE('/api/admin/scenarios/generate', {
        token, signal: controller.signal,
        body: { brief, num_characters: outline.characters.length, blueprint: outline, answers: answerList() },
        onEvent: (event) => {
          if (event.type === 'progress') {
            if (event.step === 'character_done') setReadyCast((r) => (r.includes(event.name) ? r : [...r, event.name]));
            else setProgress((p) => (p.includes(event.step) ? p : [...p, event.step]));
          } else if (event.type === 'error') {
            throw new Error(event.message);
          } else if (event.type === 'done') {
            finished = event;
          }
        },
      });
      if (!finished) throw new Error(t.failed);
      setResult(finished);
      try { localStorage.removeItem(draftKey(token)); } catch { /* ignore */ }
      setStep('result');
      api(`/api/admin/scenarios/${finished.id}`, { token }).then(setScenario).catch(() => {});
    } catch (e) {
      setError(e.name === 'AbortError' ? t.stopped : `${e.message} ${t.failed}`);
    } finally {
      setBusy('');
    }
  };

  const stopBuild = () => { if (window.confirm(t.confirmStop)) abortRef.current?.abort(); };

  const audition = async (c) => {
    setPlaying(c.name);
    try {
      const url = `${API_BASE}/api/tts?text=${encodeURIComponent(t.auditionLine(c.name))}&speaker=${encodeURIComponent(c.name)}&scenario=${encodeURIComponent(result.id)}&lang=urdu`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error();
      const audio = new Audio(URL.createObjectURL(await res.blob()));
      audio.onended = () => setPlaying('');
      await audio.play();
    } catch { setPlaying(''); }
  };

  const submitForReview = async () => {
    const ok = await call('submit', () => api(`/api/admin/scenarios/${result.id}/submit`, { token, method: 'POST' }));
    if (ok !== null) setSubmitted(true);
  };

  // ── render ──
  const stepIndex = STEP_KEYS.indexOf(step === 'result' ? 'build' : step);
  const missing = briefHints(brief);
  const questions = clarified?.questions ?? [];
  const shownQuestions = isMobile ? questions.slice(qIndex, qIndex + 1) : questions;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="wizard-title"
        className="w-full max-w-3xl bg-gray-900 border border-white/10 rounded-2xl p-4 sm:p-6 space-y-5 max-h-[95vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <h2 id="wizard-title" className="text-xl font-bold text-amber-300 flex items-center gap-2"><Sparkles className="w-5 h-5" /> {t.title}</h2>
          <button type="button" aria-label={t.close} onClick={requestClose} className="p-1 text-gray-400 hover:text-gray-200 rounded focus-visible:ring-2 focus-visible:ring-amber-400"><X className="w-5 h-5" /></button>
        </div>

        {/* step indicator */}
        <ol className="flex gap-1.5" aria-label={t.stepLabel(stepIndex + 1, STEP_KEYS.length, t.steps[stepIndex])}>
          {t.steps.map((name, i) => (
            <li key={name} aria-current={i === stepIndex ? 'step' : undefined}
              className={`flex-1 text-center text-[11px] sm:text-xs font-semibold rounded-full py-1 ${
                i < stepIndex ? 'bg-amber-500/30 text-amber-200' : i === stepIndex ? 'bg-amber-500 text-black' : 'bg-white/5 text-gray-500'}`}>
              {i + 1}. {name}
            </li>
          ))}
        </ol>

        {offerResume ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
            <p className="font-semibold text-amber-200">{t.resumeTitle}</p>
            <p className="text-sm text-gray-300 line-clamp-2">“{saved.brief}”</p>
            <div className="flex gap-2">
              <button type="button" className={primary} onClick={resume}>{t.resume}</button>
              <button type="button" className={ghost} onClick={startOver}>{t.startOver}</button>
            </div>
          </div>
        ) : step === 'idea' ? (
          <section className="space-y-4">
            <div>
              <label htmlFor="wiz-brief" className={labelCls}>{t.idea}</label>
              <textarea id="wiz-brief" rows={4} value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={2000}
                placeholder={t.placeholder} className={`${inputCls} leading-relaxed resize-y`} aria-describedby="wiz-hint" />
              <p id="wiz-hint" className="text-xs mt-1.5" aria-live="polite">
                {brief.trim().length < 10 ? <span className="text-gray-500">{t.ideaHelp}</span>
                  : missing.length ? <span className="text-amber-300/90">{missing.map((m) => t.hints[m]).join(' · ')}</span>
                    : <span className="text-emerald-400">{t.hintGood}</span>}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${btn} bg-white/5 border border-white/10 text-gray-200`}
                onClick={() => setBrief(EXAMPLES.filter((e) => e !== brief)[Math.floor(Math.random() * (EXAMPLES.length - 1))])}>
                <Shuffle className="w-4 h-4" /> {t.surprise}
              </button>
            </div>
            <div>
              <span className={labelCls} id="wiz-count">{t.characters}</span>
              <div className="flex gap-2" role="radiogroup" aria-labelledby="wiz-count">
                {[2, 3, 4, 5, 6].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={count === n} className={chip(count === n)} onClick={() => setCount(n)}>{n}</button>
                ))}
              </div>
            </div>
            <Footer>
              <button type="button" className={ghost} onClick={requestClose}>{t.close}</button>
              <button type="button" className={primary} disabled={brief.trim().length < 10 || busy} onClick={goQuestions}>
                {busy === 'clarify' ? <><Loader2 className="w-4 h-4 animate-spin" /> {t.thinking}</> : <>{t.next} <ArrowRight className="w-4 h-4" /></>}
              </button>
            </Footer>
          </section>
        ) : step === 'questions' ? (
          <section className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-100">{t.questionsTitle}</h3>
              <p className="text-sm text-gray-400">{clarified?.ready && !questions.length ? t.readyMsg : t.questionsSub}</p>
            </div>
            {isMobile && questions.length > 1 && <p className="text-xs text-gray-500">{t.question(qIndex + 1, questions.length)}</p>}
            {shownQuestions.map((q) => (
              <fieldset key={q.id} className="rounded-xl bg-white/[0.03] border border-white/10 p-4 space-y-2.5">
                <legend className="sr-only">{q.text}</legend>
                <p className="font-semibold text-gray-100" aria-hidden="true">{q.text}</p>
                <p className="text-xs text-gray-500">{q.why}</p>
                <div className="flex flex-wrap gap-2" role={q.type === 'multi' ? 'group' : 'radiogroup'} aria-label={q.text}>
                  {q.options.map((opt) => {
                    const value = answers[q.id];
                    const on = q.type === 'multi' ? (value || []).includes(opt) : value === opt;
                    return (
                      <button key={opt} type="button" role={q.type === 'multi' ? 'checkbox' : 'radio'} aria-checked={on} className={chip(on)}
                        onClick={() => setAnswers((a) => ({ ...a, [q.id]: q.type === 'multi'
                          ? (on ? (a[q.id] || []).filter((x) => x !== opt) : [...(a[q.id] || []), opt]) : opt }))}>
                        {opt}
                      </button>
                    );
                  })}
                  <button type="button" role={q.type === 'multi' ? 'checkbox' : 'radio'} aria-checked={answers[q.id] == null}
                    className={chip(answers[q.id] == null)} onClick={() => setAnswers((a) => ({ ...a, [q.id]: null }))}>
                    {t.letAiDecide}
                  </button>
                </div>
                {q.type === 'text' && (
                  <input className={inputCls} placeholder={t.yourAnswer} aria-label={q.text} maxLength={300}
                    value={typeof answers[q.id] === 'string' ? answers[q.id] : ''}
                    onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value || null }))} />
                )}
              </fieldset>
            ))}
            {clarified?.assumptions?.length > 0 && (
              <div className="text-sm text-gray-400">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">{t.assumptions}</p>
                <ul className="list-disc pl-5 space-y-0.5">{clarified.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
              </div>
            )}
            <Footer>
              <button type="button" className={ghost} onClick={() => (isMobile && qIndex > 0 ? setQIndex(qIndex - 1) : setStep('idea'))}>
                <ArrowLeft className="w-4 h-4" /> {t.back}
              </button>
              {isMobile && qIndex < questions.length - 1 ? (
                <button type="button" className={primary} onClick={() => setQIndex(qIndex + 1)}>{t.next} <ArrowRight className="w-4 h-4" /></button>
              ) : (
                <button type="button" className={primary} disabled={Boolean(busy)} onClick={() => (outline ? setStep('outline') : makeOutline())}>
                  {busy === 'outline' ? <><Loader2 className="w-4 h-4 animate-spin" /> {t.outlining}</> : <>{t.makeOutline} <ArrowRight className="w-4 h-4" /></>}
                </button>
              )}
            </Footer>
          </section>
        ) : step === 'outline' && outline ? (
          <section className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-100">{t.outlineTitle}</h3>
              <p className="text-sm text-gray-400">{t.outlineSub}</p>
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4">
              <input className={`${inputCls} text-lg font-bold`} aria-label="Title" value={outline.title} maxLength={80}
                onChange={(e) => setOutline((o) => ({ ...o, title: e.target.value }))} />
              <p className="text-xs text-amber-300/80 mt-2">{outline.subtitle}</p>
              {outline.logline && <p className="text-sm text-gray-300 mt-1.5 italic">{outline.logline}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {outline.characters.map((c, i) => (
                <div key={`${i}-${c.name}`} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2 relative">
                  {busy === `replace-${i}` || (busy === 'add' && i === outline.characters.length - 1 && c.name.startsWith('New character'))
                    ? <div className="absolute inset-0 rounded-xl bg-black/60 flex items-center justify-center text-sm text-amber-300 gap-2"><Loader2 className="w-4 h-4 animate-spin" /> {t.replacing}</div> : null}
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full shrink-0 ${(CHARACTER_COLORS[c.color] ?? CHARACTER_COLORS.slate).swatch}`} />
                    <input className={`${inputCls} font-semibold`} aria-label={`${t.name} ${i + 1}`} value={c.name} maxLength={60}
                      onChange={(e) => editCharacter(i, { name: e.target.value, label: `${e.target.value} (${c.role})` })} />
                  </div>
                  <input className={inputCls} aria-label={`${t.role}: ${c.name}`} placeholder={t.role} value={c.role} maxLength={120}
                    onChange={(e) => editCharacter(i, { role: e.target.value, label: `${c.name} (${e.target.value})` })} />
                  <label className="block text-[11px] text-gray-500">{t.goal}
                    <input className={`${inputCls} mt-0.5`} value={c.goals?.[0] ?? ''} maxLength={200}
                      onChange={(e) => editCharacter(i, { goals: [e.target.value, ...(c.goals || []).slice(1)] })} />
                  </label>
                  {(c.fear || c.vulnerability) && <p className="text-xs text-gray-400"><span className="text-gray-500">{t.fear}:</span> {c.fear || c.vulnerability}</p>}
                  {replaceFor === i ? (
                    <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); replaceCharacter(i, replaceText); }}>
                      <input autoFocus className={inputCls} placeholder={t.replacePlaceholder} value={replaceText} maxLength={300}
                        aria-label={t.replace} onChange={(e) => setReplaceText(e.target.value)} />
                      <button type="submit" className={primary} disabled={replaceText.trim().length < 3 || Boolean(busy)}>{t.replaceGo}</button>
                    </form>
                  ) : (
                    <div className="flex gap-1">
                      <button type="button" className={`${ghost} px-2 py-1 text-xs`} onClick={() => { setReplaceFor(i); setReplaceText(''); }}>
                        <Wand2 className="w-3.5 h-3.5" /> {t.replace}
                      </button>
                      <button type="button" className={`${ghost} px-2 py-1 text-xs`} disabled={outline.characters.length <= 2}
                        onClick={() => setOutline((o) => ({ ...o, characters: o.characters.filter((_, j) => j !== i) }))}>
                        <Trash2 className="w-3.5 h-3.5" /> {t.remove}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {outline.characters.length < 6 && (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addCharacter(); }}>
                <input className={inputCls} placeholder={t.addPlaceholder} aria-label={t.addCharacter} value={addText} maxLength={300}
                  onChange={(e) => setAddText(e.target.value)} />
                <button type="submit" className={`${btn} bg-white/10 text-gray-100 shrink-0`} disabled={addText.trim().length < 3 || Boolean(busy)}>
                  <Plus className="w-4 h-4" /> {t.add}
                </button>
              </form>
            )}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); makeOutline(rerollNote || 'something different'); }}>
              <input className={inputCls} placeholder={t.rerollPlaceholder} aria-label={t.reroll} value={rerollNote} maxLength={300}
                onChange={(e) => setRerollNote(e.target.value)} />
              <button type="submit" className={`${btn} bg-white/10 text-gray-100 shrink-0`} disabled={Boolean(busy)}>
                {busy === 'reroll' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />} {t.rerollGo}
              </button>
            </form>
            <p className="text-xs text-gray-500">{t.buildCost}</p>
            <Footer>
              <button type="button" className={ghost} onClick={() => setStep('questions')}><ArrowLeft className="w-4 h-4" /> {t.back}</button>
              <button type="button" className={primary} disabled={Boolean(busy) || outline.characters.some((c) => !c.name.trim())} onClick={build}>
                <Sparkles className="w-4 h-4" /> {t.build}
              </button>
            </Footer>
          </section>
        ) : step === 'build' ? (
          <section className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-100">{t.building}: {outline?.title}</h3>
            <ul className="space-y-1.5 text-sm" aria-live="polite">
              {['blueprint_done', 'characters', 'prompts'].map((s) => {
                const done = s === 'characters' ? readyCast.length === outline?.characters.length : progress.indexOf(s) >= 0 && (s !== 'prompts' || !busy);
                const active = !done && busy && (s === 'characters' ? progress.includes('characters') : progress.includes(s));
                return (
                  <li key={s} className={`flex items-center gap-2 ${done ? 'text-gray-200' : active ? 'text-amber-300' : 'text-gray-500'}`}>
                    {done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : active ? <Loader2 className="w-4 h-4 animate-spin" /> : <Circle className="w-4 h-4" />}
                    {t.stepNames[s]}
                  </li>
                );
              })}
            </ul>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" aria-live="polite">
              {outline?.characters.map((c) => {
                const ready = readyCast.includes(c.name);
                return (
                  <div key={c.name} className={`rounded-xl border p-3 transition-all duration-500 ${ready ? 'border-emerald-500/50 bg-emerald-500/10 opacity-100 scale-100' : 'border-white/10 bg-white/[0.02] opacity-50 scale-95'}`}>
                    <p className="font-semibold text-sm text-gray-100 flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${(CHARACTER_COLORS[c.color] ?? CHARACTER_COLORS.slate).swatch}`} /> {c.name}
                    </p>
                    <p className="text-xs text-gray-400">{c.role}</p>
                    <p className="text-xs mt-1">{ready ? <span className="text-emerald-400">{t.isReady(c.name)}</span> : busy ? <Loader2 className="w-3 h-3 animate-spin text-gray-500" /> : null}</p>
                  </div>
                );
              })}
            </div>
            <Footer>
              {busy === 'build' ? (
                <button type="button" className={ghost} onClick={stopBuild}>{t.stop}</button>
              ) : (
                <>
                  <button type="button" className={ghost} onClick={() => setStep('outline')}><ArrowLeft className="w-4 h-4" /> {t.back}</button>
                  <button type="button" className={primary} onClick={build}><RotateCcw className="w-4 h-4" /> {t.tryAgain}</button>
                </>
              )}
            </Footer>
          </section>
        ) : step === 'result' && result ? (
          <ResultView t={t} result={result} outline={outline} scenario={scenario} submitted={submitted} busy={busy}
            playing={playing} onAudition={audition} onSubmit={submitForReview}
            onOpen={() => onCreated(result)} />
        ) : null}

        {error && (
          <p role="alert" className="text-sm text-red-400 flex items-start gap-1.5"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {error}</p>
        )}
      </div>
    </div>
  );
}

function Footer({ children }) {
  return <div className="flex justify-end gap-2 pt-2 border-t border-white/5">{children}</div>;
}

function ResultView({ t, result, outline, scenario, submitted, busy, playing, onAudition, onSubmit, onOpen }) {
  const cast = scenario?.characters ?? outline?.characters ?? [];
  const checks = [
    ['goals', cast.length > 0 && cast.every((c) => (c.goals || []).length >= 3)],
    ['inventory', cast.length > 0 && cast.every((c) => (c.inventory || []).length > 0)],
    ['noWarnings', !(result.warnings || []).length],
    ['images', cast.length > 0 && cast.every((c) => c.image)],
    ['background', Boolean(scenario?.background_image)],
    ['review', submitted || ['pending', 'published'].includes(scenario?.status)],
  ];
  const doneCount = checks.filter(([, ok]) => ok).length;
  const pct = Math.round((doneCount / checks.length) * 100);

  return (
    <section className="space-y-5">
      <div>
        <h3 className="text-2xl font-bold text-gray-100">{result.title}</h3>
        {outline?.logline && <p className="text-sm text-gray-300 italic mt-1">{outline.logline}</p>}
        <p className="text-sm text-gray-400 mt-2">{t.resultSub}</p>
      </div>

      <div>
        <p className={labelCls}>{t.cast}</p>
        <div className="grid sm:grid-cols-2 gap-2">
          {cast.map((c) => (
            <div key={c.name} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 flex items-start gap-3">
              <span className={`w-9 h-9 rounded-full shrink-0 bg-linear-to-br ${(CHARACTER_COLORS[c.color] ?? CHARACTER_COLORS.slate).bg} text-white font-bold flex items-center justify-center text-sm`}>
                {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-100 text-sm">{c.name}</p>
                <p className="text-xs text-gray-400 line-clamp-2">{c.label || c.role}</p>
              </div>
              <button type="button" className={`${ghost} px-2 py-1 text-xs shrink-0`} onClick={() => onAudition(c)} disabled={Boolean(playing)}>
                {playing === c.name ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />} {t.audition}
              </button>
            </div>
          ))}
        </div>
      </div>

      {(result.warnings || []).length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p className="font-semibold text-amber-200 mb-1">{t.warnings}</p>
          <ul className="list-disc pl-5 text-amber-100/90 space-y-0.5">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}

      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-4 flex gap-4 items-start">
        <div className="relative w-16 h-16 shrink-0" role="img" aria-label={t.healthDone(doneCount, checks.length)}>
          <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray={`${pct} 100`} strokeLinecap="round" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-gray-100">{pct}%</span>
        </div>
        <div className="flex-1">
          <p className="font-semibold text-gray-100 text-sm mb-1.5">{t.health} · {t.healthDone(doneCount, checks.length)}</p>
          <ul className="space-y-1 text-sm">
            {checks.map(([key, ok]) => (
              <li key={key} className={`flex items-center gap-2 ${ok ? 'text-gray-300' : 'text-gray-400'}`}>
                {ok ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Circle className="w-4 h-4 text-gray-600" />} {t.checks[key]}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/5">
        <a href="/play" className={`${btn} bg-white/10 text-gray-100`}>{t.playPreview}</a>
        <button type="button" className={`${btn} bg-white/10 text-gray-100`} onClick={onSubmit} disabled={submitted || busy === 'submit'}>
          {submitted ? t.submitted : t.submit}
        </button>
        <button type="button" className={`${btn} bg-white/10 text-gray-100`} onClick={onOpen}>{t.addImages}</button>
        <button type="button" className={primary} onClick={onOpen}>{t.openEditor}</button>
      </div>
    </section>
  );
}
