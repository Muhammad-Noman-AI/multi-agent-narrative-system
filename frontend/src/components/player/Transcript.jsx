import { useEffect, useRef } from 'react';
import { accentFor } from '../../lib/api';

export default function Transcript({ story, index, charByKey, characters, filter, setFilter, onSeek }) {
  const activeRef = useRef(null);
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest' }); }, [index]);
  const turns = story?.turns ?? [];
  const mine = filter ? turns.filter((t) => t.character === filter) : turns;
  const words = mine.reduce((n, t) => n + (t.dialogue || '').split(/\s+/).filter(Boolean).length, 0);
  return (
    <>
    <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Filter by character">
      {[{ key: null, name: 'Everyone' }, ...(characters ?? [])].map((c) => {
        const on = (filter ?? null) === c.key;
        return <button key={c.key ?? 'all'} onClick={() => setFilter(c.key)} aria-pressed={on} className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${on ? 'bg-bone text-ink border-bone' : 'border-white/15 text-bone/80 hover:bg-white/10'}`}>{c.name}</button>;
      })}
    </div>
    {filter && <p className="mb-3 text-xs text-mute">{charByKey[filter]?.name}: {mine.length} {mine.length === 1 ? 'turn' : 'turns'}, {words} words</p>}
    <ol className="space-y-1">
      {turns.map((t, i) => {
        if (filter && t.character !== filter) return null;
        const on = i === index;
        const c = accentFor(charByKey[t.character]?.color);
        return (
          <li key={i} ref={on ? activeRef : null}>
            <button onClick={() => onSeek(i)} aria-current={on ? 'step' : undefined}
              className={`w-full text-left rounded-lg p-3 border-l-4 transition-colors ${on ? 'bg-white/10' : 'hover:bg-white/6'}`} style={{ borderLeftColor: c }}>
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold" style={{ color: c }}>{t.speaker}</span>
                <span className="text-xs text-mute">Turn {i + 1}</span>
              </span>
              <span className="mt-1 block text-sm text-bone/85 leading-relaxed">{t.dialogue}</span>
              {t.actionText && <span className="mt-1 block text-xs italic text-mute">{t.actionText}</span>}
            </button>
          </li>
        );
      })}
      {story?.conclusion && !filter && (
        <li className="rounded-lg p-3 bg-white/6">
          <span className="text-sm font-semibold text-bone">Ending</span>
          <span className="mt-1 block text-sm text-bone/85 leading-relaxed font-voice italic">{story.conclusion}</span>
        </li>
      )}
    </ol>
    </>
  );
}
