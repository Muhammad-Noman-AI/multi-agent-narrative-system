import { useEffect, useState } from "react";
import { Megaphone, ThumbsUp, Zap } from "lucide-react";
import { liveApi, SHOUT_IDEAS, EVENT_IDEAS } from "./liveApi";

const NAME_KEY = "unscripted-live-name";

/**
 * /live/<code>: the audience's phone page. No account needed. Send a shout or an event, vote on others' ideas,
 * and watch the latest line of the story.
 */
export default function LiveJoin({ code: initialCode }) {
  const [code, setCode] = useState((initialCode || "").toUpperCase());
  const [codeInput, setCodeInput] = useState("");
  const [room, setRoom] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; } });
  const [kind, setKind] = useState("shout");
  const [text, setText] = useState("");
  const [notice, setNotice] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    const load = () => liveApi.room(code)
      .then((r) => { if (alive) { setRoom(r); setLoadError(""); } })
      .catch((e) => alive && setLoadError(e.message));
    load();
    const timer = setInterval(load, 2500);
    return () => { alive = false; clearInterval(timer); };
  }, [code]);

  useEffect(() => { try { localStorage.setItem(NAME_KEY, name); } catch { /* private mode */ } }, [name]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await liveApi.suggest(code, kind, text, name);
      setText("");
      setNotice({ ok: true, text: "Sent! Get others to vote for it." });
      setRoom(await liveApi.room(code));
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    } finally {
      setSending(false);
    }
  };

  const vote = async (id) => {
    try {
      await liveApi.vote(code, id);
      setRoom(await liveApi.room(code));
    } catch (err) {
      setNotice({ ok: false, text: err.message });
    }
  };

  if (!code) {
    return (
      <Shell>
        <form onSubmit={(e) => { e.preventDefault(); setCode(codeInput.trim().toUpperCase()); }} className="space-y-3">
          <h1 className="text-2xl font-bold text-amber-300">Join a live story</h1>
          <input value={codeInput} onChange={(e) => setCodeInput(e.target.value)} placeholder="Room code"
            className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-xl font-mono tracking-widest uppercase" />
          <button className="w-full bg-amber-500 text-black font-bold rounded-xl py-3">Join</button>
        </form>
      </Shell>
    );
  }

  if (!room) {
    return <Shell><p className="text-gray-300">{loadError || "Joining…"}</p></Shell>;
  }

  const ended = room.status === "ended";
  const ideas = kind === "shout" ? SHOUT_IDEAS : EVENT_IDEAS;

  return (
    <Shell>
      <header className="mb-4">
        <p className="text-xs uppercase tracking-[0.2em] text-amber-400 font-bold">
          {ended ? "Story ended" : "● Live"} · {room.code}
        </p>
        <h1 className="text-2xl font-bold">{room.title}</h1>
        <p className="text-sm text-gray-400">Turn {room.turn}</p>
      </header>

      {room.lastLine && (
        <div className="mb-4 rounded-xl bg-white/5 border border-white/10 p-3">
          <p className="text-xs font-bold text-amber-300 uppercase">{room.lastLine.speaker}</p>
          <p className="text-sm text-gray-200 mt-1">{room.lastLine.dialogue}</p>
        </div>
      )}

      {!ended && (
        <form onSubmit={send} className="space-y-3 mb-6 rounded-2xl bg-white/5 border border-amber-500/30 p-4">
          <div className="grid grid-cols-2 gap-2">
            {[["shout", "Shout at them", Megaphone], ["event", "Make it happen", Zap]].map(([k, label, icon]) => { const Icon = icon; return (
              <button key={k} type="button" onClick={() => setKind(k)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-semibold border ${
                  kind === k ? "bg-amber-500 text-black border-amber-500" : "bg-white/10 border-white/15 text-gray-300"}`}>
                <Icon className="w-4 h-4" /> {label}
              </button>
            ); })}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={160} rows={2}
            placeholder={kind === "shout" ? "What do you yell from the crowd?" : "What suddenly happens?"}
            className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 placeholder:text-gray-500" />
          <div className="flex flex-wrap gap-1.5">
            {ideas.map((idea) => (
              <button key={idea} type="button" onClick={() => setText(idea)}
                className="text-xs rounded-full bg-white/10 px-2.5 py-1 text-gray-300">{idea}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Your name (optional)"
              className="flex-1 min-w-0 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm placeholder:text-gray-500" />
            <button type="submit" disabled={sending || !text.trim()}
              className="bg-amber-500 text-black font-bold rounded-xl px-5 disabled:opacity-50">Send</button>
          </div>
          {notice && <p className={`text-sm ${notice.ok ? "text-emerald-400" : "text-red-400"}`}>{notice.text}</p>}
        </form>
      )}

      {!ended && (
        <section className="mb-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-2">Vote: the top one happens next</h2>
          {room.pending.length === 0 && <p className="text-sm text-gray-500">No ideas yet. Be the first!</p>}
          <ul className="space-y-2">
            {room.pending.map((s, i) => (
              <li key={s.id} className={`flex items-center gap-3 rounded-xl p-3 ${i === 0 ? "bg-amber-500/15 border border-amber-500/40" : "bg-white/5"}`}>
                {s.kind === "event" ? <Zap className="w-4 h-4 text-amber-300 shrink-0" /> : <Megaphone className="w-4 h-4 text-sky-300 shrink-0" />}
                <span className="flex-1 min-w-0">
                  <span className="block text-sm">{s.text}</span>
                  <span className="block text-xs text-gray-500">{s.author}{i === 0 ? " · next up" : ""}</span>
                </span>
                <button type="button" onClick={() => vote(s.id)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold border ${
                    s.voted ? "bg-amber-500 text-black border-amber-500" : "border-white/20 text-gray-200"}`}>
                  <ThumbsUp className="w-4 h-4" /> {s.votes}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {room.applied.length > 0 && (
        <section>
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-2">Already in the story</h2>
          <ul className="space-y-1.5">
            {room.applied.map((s) => (
              <li key={s.id} className="text-sm text-gray-300">
                <span className="text-gray-500">Turn {s.appliedTurn}:</span> {s.text}
                <span className="text-gray-500"> ({s.author})</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-md mx-auto px-4 py-6">
        <a href="/" className="block text-sm font-bold text-amber-400 mb-4">Unscripted</a>
        {children}
      </div>
    </div>
  );
}
