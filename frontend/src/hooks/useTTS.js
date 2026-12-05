import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE, authHeaders } from '../lib/api';

// Text-to-speech through the API's per-character voices. One clip at a time.
export function useTTS(scenarioId, speakerNameOf, language) {
  const audioRef = useRef(null);
  const tokenRef = useRef(0);
  const [status, setStatus] = useState('idle'); // idle | loading | speaking

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    window.speechSynthesis?.cancel();
    setStatus('idle');
  }, []);

  useEffect(() => stop, [stop]);

  // Browser speech (Web Speech API). Each character gets a stable pitch/rate so voices differ.
  const browserSpeak = useCallback((text, characterKey, token) => new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth) { setStatus('idle'); resolve(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const want = { urdu: /ur-PK|ur-IN|hi-IN/i, hindi: /hi-IN/i, spanish: /^es/i, indonesian: /^id/i, japanese: /^ja/i, english: /en-IN|en-GB|en-US/i }[language] ?? /en/i;
    u.voice = voices.find((v) => want.test(v.lang)) ?? voices.find((v) => /en-IN/i.test(v.lang)) ?? null;
    let h = 0;
    for (const ch of String(characterKey ?? '')) h = (h * 31 + ch.charCodeAt(0)) % 997;
    u.pitch = 0.8 + (h % 5) * 0.1;
    u.rate = 0.95 + (h % 3) * 0.05;
    u.onend = () => { if (token === tokenRef.current) setStatus('idle'); resolve(token === tokenRef.current); };
    u.onerror = () => { if (token === tokenRef.current) setStatus('idle'); resolve(false); };
    setStatus('speaking');
    synth.cancel();
    synth.speak(u);
  }), [language]);

  // Resolves true when the clip played to the end, false if stopped/failed.
  const speak = useCallback(async (text, characterKey) => {
    stop();
    if (!text?.trim()) return false;
    const token = tokenRef.current;
    const speaker = speakerNameOf?.(characterKey) ?? '';
    setStatus('loading');
    let blobUrl;
    try {
      const res = await fetch(`${API_BASE}/api/tts?text=${encodeURIComponent(text)}&speaker=${encodeURIComponent(speaker)}&scenario=${encodeURIComponent(scenarioId ?? '')}&lang=${language ?? ''}`, { headers: authHeaders() });
      if (!res.ok) throw new Error('tts');
      blobUrl = URL.createObjectURL(await res.blob());
    } catch {
      // Server voice unavailable: fall back to the browser's own speech engine.
      if (token !== tokenRef.current) return false;
      return browserSpeak(text, characterKey, token);
    }
    if (token !== tokenRef.current) { URL.revokeObjectURL(blobUrl); return false; }
    const audio = new Audio(blobUrl);
    audioRef.current = audio;
    return new Promise((resolve) => {
      const done = (ok) => {
        URL.revokeObjectURL(blobUrl);
        if (audioRef.current === audio) { audioRef.current = null; setStatus('idle'); }
        resolve(ok && token === tokenRef.current);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      setStatus('speaking');
      audio.play().catch(() => done(false));
    });
  }, [stop, scenarioId, speakerNameOf, browserSpeak, language]);

  return { status, speak, stop };
}
