import { assetUrl, accentFor, initialsOf } from '../lib/api';
import { useState } from 'react';

// Portrait, or an initial on the character's colour when no image exists (e.g. AI-generated scenarios).
export function Avatar({ character, size = 40, ring = false, className = '' }) {
  const [failed, setFailed] = useState(null);
  const color = accentFor(character?.color);
  const src = character?.image ? assetUrl(character.image) : '';
  const style = { width: size, height: size, boxShadow: ring ? `0 0 0 2px var(--color-ink), 0 0 0 4px ${color}` : undefined };
  if (src && failed !== src) {
    return (
      <img src={src} alt={character?.name ?? ''} onError={() => setFailed(src)} style={{ ...style, background: `${color}22` }}
        className={`rounded-full object-cover object-top shrink-0 ${className}`} />
    );
  }
  return (
    <span role="img" aria-label={character?.name ?? ''} style={{ ...style, background: '#2a2638', fontSize: size * 0.38 }}
      className={`rounded-full shrink-0 inline-flex items-center justify-center font-display font-bold text-bone ${className}`}>
      {initialsOf(character?.name)}
    </span>
  );
}

// Overlapping stack of portraits.
export function CastStack({ characters = [], size = 32, max = 5 }) {
  const shown = characters.slice(0, max);
  const extra = characters.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((c, i) => (
        <span key={c.key ?? i} style={{ marginLeft: i === 0 ? 0 : -size * 0.28 }} className="rounded-full ring-2 ring-ink">
          <Avatar character={c} size={size} />
        </span>
      ))}
      {extra > 0 && <span className="ml-1.5 text-xs text-mute">+{extra}</span>}
    </span>
  );
}

export function Wave({ className = '' }) {
  return (
    <span aria-hidden="true" className={`inline-flex items-end gap-0.5 h-3 ${className}`}>
      {[0, 160, 320].map((d) => (
        <span key={d} className="w-0.5 rounded-full bg-current animate-wave origin-bottom" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-white/6 ${className}`} />;
}
