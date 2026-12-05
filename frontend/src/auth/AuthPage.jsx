import { useEffect, useMemo, useState } from 'react';
import { API_BASE, readSession, TOKEN_KEY, uiLanguage } from '../lib/api';
import { countryList, defaultLanguage, STORY_LANGUAGES } from '../lib/countries';
import { LANGUAGES, setLanguage, useLanguage } from '../i18n/i18n';

const TEXT = {
  en: {
    signupTitle: 'Create your free account', loginTitle: 'Welcome back',
    signupSub: 'Run live stories with AI characters, and create your own in Kirdaar Studio.', loginSub: 'Log in to your account.',
    signup: 'Sign up', login: 'Log in', name: 'Name', email: 'Email', password: 'Password', passwordHelp: 'At least 8 characters.',
    region: 'Where are you from?', pickCountry: 'Choose your country…', storyLanguage: 'Story language',
    persona: 'Stories and AI-made characters will feel like home for your country. You can change this later.',
    wait: 'Please wait…', createAccount: 'Create account', back: '← Unscripted',
    errors: { email: 'Enter a valid email address.', password: 'Use at least 8 characters for your password.', 401: 'Wrong email or password.', 403: 'This account has been disabled.', 409: 'An account with this email already exists. Log in instead.', 429: 'Too many attempts. Please try again in a little while.' },
  },
  ur: {
    signupTitle: 'Apna free account banaiye', loginTitle: 'Wapas khush aamdeed',
    signupSub: 'AI kirdaaron ki live kahaniyan chalaiye, aur Kirdaar Studio mein apni kahaniyan banaiye.', loginSub: 'Apne account mein login karein.',
    signup: 'Sign up', login: 'Log in', name: 'Naam', email: 'Email', password: 'Password', passwordHelp: 'Kam az kam 8 characters.',
    region: 'Aap kahan se hain?', pickCountry: 'Mulk chunein…', storyLanguage: 'Kahani ki zubaan',
    persona: 'Aapke mulk ke hisaab se kahaniyan aur AI ke banaye kirdaar aapke apne mahol ke honge. Baad mein badal sakte hain.',
    wait: 'Ruk jaiye…', createAccount: 'Account banayein', back: '← Unscripted',
    errors: { email: 'Sahi email address likhein.', password: 'Password kam az kam 8 characters ka ho.', 401: 'Email ya password ghalat hai.', 403: 'Ye account band kar diya gaya hai.', 409: 'Is email se account pehle se bana hua hai. Login karein.', 429: 'Bahut zyada koshishein. Thodi der baad try karein.' },
  },
  hi: {
    signupTitle: 'अपना मुफ़्त अकाउंट बनाइए', loginTitle: 'फिर से स्वागत है',
    signupSub: 'AI किरदारों की लाइव कहानियाँ चलाइए, और Kirdaar Studio में अपनी कहानियाँ बनाइए।', loginSub: 'अपने अकाउंट में लॉग इन कीजिए।',
    signup: 'साइन अप', login: 'लॉग इन', name: 'नाम', email: 'ईमेल', password: 'पासवर्ड', passwordHelp: 'कम से कम 8 अक्षर।',
    region: 'आप कहाँ से हैं?', pickCountry: 'देश चुनिए…', storyLanguage: 'कहानी की ज़ुबान',
    persona: 'आपके देश के हिसाब से कहानियाँ और AI के बनाए किरदार आपके अपने माहौल के होंगे। बाद में बदल सकते हैं।',
    wait: 'रुकिए…', createAccount: 'अकाउंट बनाइए', back: '← Unscripted',
    errors: { email: 'सही ईमेल पता लिखिए।', password: 'पासवर्ड कम से कम 8 अक्षरों का हो।', 401: 'ईमेल या पासवर्ड ग़लत है।', 403: 'यह अकाउंट बंद कर दिया गया है।', 409: 'इस ईमेल से अकाउंट पहले से बना है। लॉग इन कीजिए।', 429: 'बहुत ज़्यादा कोशिशें। थोड़ी देर बाद कोशिश कीजिए।' },
  },
};
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// /signup and /login for everyone (the super-admin signs in at /admin).
// Sign-up asks where the user is from: it sets their default story language and the setting of AI-made stories.

function nextUrl() {
  const next = new URLSearchParams(window.location.search).get('next') || '';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/studio';
}

const inputCls = 'w-full bg-gray-900 border border-white/15 rounded-lg px-3 py-2.5 text-sm text-gray-100 placeholder:text-gray-500 focus:outline-none focus:border-amber-500/70';
const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1.5';

export default function AuthPage({ initialMode = 'login' }) {
  const lang = useLanguage();
  const t = TEXT[lang] ?? TEXT.en;
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '', region: '', story_language: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const countries = useMemo(countryList, []);
  const regionName = (code) => countries.find(([c]) => c === code)?.[1] || code;

  useEffect(() => {
    if (readSession()) { window.location.replace(nextUrl()); return; }
    document.title = (initialMode === 'signup' ? 'Sign up' : 'Log in') + ' — Unscripted';
    fetch(`${API_BASE}/api/auth/region-hint`).then((r) => (r.ok ? r.json() : {})).then(({ region }) => {
      if (region) setForm((f) => (f.region ? f : { ...f, region, story_language: f.story_language || defaultLanguage(region) }));
    }).catch(() => {});
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setRegion = (e) => {
    const region = e.target.value;
    setForm((f) => ({ ...f, region, story_language: defaultLanguage(region) }));
  };
  const switchMode = (m) => {
    setMode(m);
    setError('');
    window.history.replaceState(null, '', `/${m}${window.location.search}`);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!EMAIL_RE.test(form.email.trim())) return setError(t.errors.email);
    if (mode === 'signup' && form.password.length < 8) return setError(t.errors.password);
    setBusy(true);
    try {
      const body = mode === 'signup'
        ? { ...form, region_name: regionName(form.region), story_language: form.story_language || defaultLanguage(form.region) }
        : { email: form.email, password: form.password };
      const res = await fetch(`${API_BASE}/api/auth/${mode}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-UI-Lang': uiLanguage() }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || t.errors[res.status] || `Request failed (${res.status})`);
      try { localStorage.setItem(TOKEN_KEY, data.token); } catch { /* private mode: the next page asks again */ }
      window.location.replace(nextUrl());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const ready = form.email && form.password && (mode === 'login' || (form.name && form.region));
  const tab = (m, label) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
      className={`flex-1 py-2 text-sm rounded-md ${mode === m ? 'bg-amber-500/20 text-amber-300 font-semibold' : 'text-gray-400 hover:text-gray-200'}`}>
      {label}
    </button>
  );

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col items-center justify-center p-4 gap-6">
      <div className="w-full max-w-md flex items-center justify-between">
        <a href="/" aria-label="Unscripted home"><img src="/brand/logo.webp" alt="Unscripted" className="h-10 w-auto" /></a>
        <label className="text-xs text-gray-400">
          <span className="sr-only">Website language</span>
          <select value={lang} onChange={(e) => setLanguage(e.target.value)}
            className="bg-transparent border border-white/15 rounded-full px-3 py-1.5 text-gray-200">
            {LANGUAGES.map(([code, name]) => <option key={code} value={code} className="bg-gray-900">{name}</option>)}
          </select>
        </label>
      </div>
      <form onSubmit={submit} className="w-full max-w-md bg-white/5 border border-white/10 rounded-2xl p-7 space-y-5">
        <div>
          <h1 className="text-2xl! leading-tight! font-bold text-gray-100">
            {mode === 'signup' ? t.signupTitle : t.loginTitle}
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            {mode === 'signup' ? t.signupSub : t.loginSub}
          </p>
        </div>
        <div className="flex rounded-lg bg-white/5 p-0.5" role="tablist" aria-label="Sign up or log in">
          {tab('signup', t.signup)}
          {tab('login', t.login)}
        </div>

        {mode === 'signup' && (
          <div>
            <label htmlFor="auth-name" className={labelCls}>{t.name}</label>
            <input id="auth-name" autoComplete="name" className={inputCls} value={form.name} onChange={set('name')} />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" className={labelCls}>{t.email}</label>
          <input id="auth-email" type="email" autoComplete="email" className={inputCls} value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label htmlFor="auth-password" className={labelCls}>{t.password}</label>
          <input id="auth-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            className={inputCls} value={form.password} onChange={set('password')} />
          {mode === 'signup' && <p className="text-xs text-gray-500 mt-1">{t.passwordHelp}</p>}
        </div>

        {mode === 'signup' && (
          <div className="grid sm:grid-cols-[1fr_10rem] gap-3">
            <div>
              <label htmlFor="auth-region" className={labelCls}>{t.region}</label>
              <select id="auth-region" className={inputCls} value={form.region} onChange={setRegion}>
                <option value="">{t.pickCountry}</option>
                {countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="auth-language" className={labelCls}>{t.storyLanguage}</label>
              <select id="auth-language" className={inputCls} value={form.story_language || defaultLanguage(form.region)} onChange={set('story_language')}>
                {STORY_LANGUAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <p className="sm:col-span-2 text-xs text-gray-500 -mt-1">
              {t.persona}
            </p>
          </div>
        )}

        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        <button type="submit" disabled={busy || !ready}
          className="w-full py-2.5 rounded-lg bg-linear-to-r from-amber-500 to-orange-500 text-gray-950 font-bold disabled:opacity-50">
          {busy ? t.wait : mode === 'signup' ? t.createAccount : t.login}
        </button>
      </form>
      <a href="/" className="text-xs text-gray-500! hover:text-gray-300!">{t.back}</a>
    </div>
  );
}
