import { accentFor } from '../lib/api';

export default function ShareBars({ stats, total }) {
  return (
    <ul className="space-y-2">
      {stats.map((s) => (
        <li key={s.key}>
          <div className="flex justify-between text-xs"><span>{s.name}</span><span className="text-mute">{s.count} turns, {s.words} words</span></div>
          <div className="mt-1 h-2 rounded-full bg-white/8 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${(s.count / Math.max(total, 1)) * 100}%`, background: accentFor(s.color) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

