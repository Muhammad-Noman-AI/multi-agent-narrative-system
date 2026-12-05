import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ChevronDown, ChevronUp, Megaphone, ThumbsUp, Trash2, Zap } from "lucide-react";
import { liveApi, joinUrl } from "./liveApi";

/**
 * Host panel shown on the player during a live story: QR code for the audience, a box to send a shout or an
 * event yourself (goes to the front of the queue), and the queue with votes. The top idea enters the story at
 * the next Director turn.
 */
export default function CrowdPanel({ code, hostKey }) {
  const [room, setRoom] = useState(null);
  const [open, setOpen] = useState(true);
  const [kind, setKind] = useState("event");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => liveApi.room(code).then((r) => alive && setRoom(r)).catch(() => {});
    load();
    const timer = setInterval(load, 2500);
    return () => { alive = false; clearInterval(timer); };
  }, [code]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError("");
    try {
      await liveApi.suggest(code, kind, text, "Host", hostKey);
      setText("");
      setRoom(await liveApi.room(code));
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const remove = async (id) => {
    try {
      await liveApi.remove(code, id, hostKey);
      setRoom(await liveApi.room(code));
    } catch (err) {
      setError(err.message);
    }
  };

  if (room?.status === "ended") return null;
  const pending = room?.pending ?? [];

  return (
    <div className="absolute right-3 top-20 md:right-5 md:top-24 z-30 w-72 md:w-80 rounded-2xl bg-black/75 backdrop-blur-md border border-amber-500/30 shadow-2xl text-white overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-linear-to-r from-amber-600/80 to-orange-600/80">
        <span className="flex items-center gap-2 text-sm font-bold">
          <Megaphone className="w-4 h-4" /> Audience live
          <span className="font-mono tracking-widest bg-black/30 rounded px-1.5">{code}</span>
        </span>
        <span className="flex items-center gap-1 text-xs">
          {pending.length > 0 && <span className="bg-white text-black rounded-full px-1.5 font-bold">{pending.length}</span>}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="p-3 space-y-3 max-h-[65vh] overflow-y-auto">
          <div className="flex items-center gap-3">
            <div className="bg-white p-1.5 rounded-lg shrink-0">
              <QRCodeSVG value={joinUrl(code)} size={88} />
            </div>
            <p className="text-xs text-gray-300 leading-snug">
              Scan to join. Shout at the characters or make something happen. The top-voted idea enters the
              story at the next turn.
              <span className="block mt-1 text-amber-300 break-all">{joinUrl(code).replace(/^https?:\/\//, "")}</span>
            </p>
          </div>

          <form onSubmit={send} className="space-y-2">
            <div className="flex gap-1.5 text-xs">
              {[["event", "Make it happen", Zap], ["shout", "Shout", Megaphone]].map(([k, label, icon]) => { const Icon = icon; return (
                <button key={k} type="button" onClick={() => setKind(k)}
                  className={`flex-1 flex items-center justify-center gap-1 rounded-lg py-1.5 font-semibold border ${
                    kind === k ? "bg-amber-500 text-black border-amber-500" : "bg-white/10 border-white/15 text-gray-300"}`}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ); })}
            </div>
            <div className="flex gap-1.5">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={160}
                placeholder={kind === "event" ? "A TV reporter arrives…" : "I saw everything!"}
                className="flex-1 min-w-0 bg-white/10 border border-white/20 rounded-lg px-2.5 py-1.5 text-sm placeholder:text-gray-500" />
              <button type="submit" disabled={sending || !text.trim()}
                className="bg-amber-500 text-black font-bold text-sm rounded-lg px-3 disabled:opacity-50">
                Send
              </button>
            </div>
            <p className="text-[11px] text-gray-500">Yours goes to the front of the queue.</p>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </form>

          {pending.length > 0 && (
            <ul className="space-y-1.5">
              {pending.map((s, i) => (
                <li key={s.id} className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs ${i === 0 ? "bg-amber-500/20 border border-amber-500/40" : "bg-white/5"}`}>
                  {s.kind === "event" ? <Zap className="w-3.5 h-3.5 mt-0.5 text-amber-300 shrink-0" /> : <Megaphone className="w-3.5 h-3.5 mt-0.5 text-sky-300 shrink-0" />}
                  <span className="flex-1 min-w-0">
                    <span className="text-gray-100">{s.text}</span>
                    <span className="block text-gray-500">{s.author}{i === 0 ? " · next up" : ""}</span>
                  </span>
                  <span className="flex items-center gap-0.5 text-gray-300"><ThumbsUp className="w-3 h-3" />{s.votes}</span>
                  <button type="button" onClick={() => remove(s.id)} title="Remove" className="text-gray-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Banner on the scene when the current turn was triggered by the audience. */
export function AudienceBanner({ audience }) {
  if (!audience) return null;
  const isEvent = audience.kind === "event";
  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-20 md:top-24 z-20 max-w-xl w-[92%] pointer-events-none">
      <div className={`rounded-xl px-4 py-2 shadow-2xl border backdrop-blur-md text-sm flex items-start gap-2 ${
        isEvent ? "bg-amber-500/85 border-amber-300 text-black" : "bg-sky-600/85 border-sky-300 text-white"}`}>
        {isEvent ? <Zap className="w-4 h-4 mt-0.5 shrink-0" /> : <Megaphone className="w-4 h-4 mt-0.5 shrink-0" />}
        <span>
          <span className="font-bold uppercase text-[11px] tracking-wider block opacity-80">
            {isEvent ? "The audience made it happen" : `From the crowd · ${audience.author}`}
            {audience.votes > 1 ? ` · ${audience.votes} votes` : ""}
          </span>
          {isEvent ? audience.text : `“${audience.text}”`}
        </span>
      </div>
    </div>
  );
}
