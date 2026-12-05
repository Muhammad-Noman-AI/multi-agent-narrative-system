import { accentFor } from '../../lib/api';

// One tick per turn, coloured by who spoke. Click or use arrow keys to seek.
export default function Timeline({ turns, index, charByKey, loading, onSeek }) {
  if (!turns.length) return null;
  return (
    <div role="slider" tabIndex={0} aria-label="Story position" aria-valuemin={0} aria-valuemax={turns.length}
      aria-valuenow={Math.max(index + 1, 0)} aria-valuetext={index < 0 ? 'Intro' : index >= turns.length ? 'Ending' : `Turn ${index + 1} of ${turns.length}`}
      className="flex items-end gap-0.5 h-7 w-full"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); onSeek(index + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); onSeek(index - 1); }
      }}>
      <button type="button" tabIndex={-1} onClick={() => onSeek(-1)} aria-label="Go to intro"
        className={`w-2 shrink-0 rounded-sm transition-all ${index === -1 ? 'h-full bg-bone' : 'h-3 bg-white/25 hover:bg-white/50'}`} />
      {turns.map((t, i) => {
        const c = accentFor(charByKey[t.character]?.color);
        const here = i === index;
        return (
          <button key={i} type="button" tabIndex={-1} onClick={() => onSeek(i)} title={`${i + 1}. ${t.speaker}`} aria-label={`Turn ${i + 1}, ${t.speaker}`}
            style={{ background: c, opacity: here ? 1 : i < index ? 0.75 : 0.3 }}
            className={`flex-1 min-w-0.5 rounded-sm transition-all ${here ? 'h-full' : 'h-3 hover:h-5'}`} />
        );
      })}
      {loading && <span aria-hidden="true" className="w-3 h-3 shrink-0 rounded-sm bg-white/30 animate-pulse" />}
      <button type="button" tabIndex={-1} onClick={() => onSeek(turns.length)} aria-label="Go to ending" disabled={loading}
        className={`w-2 shrink-0 rounded-sm transition-all disabled:opacity-30 ${index >= turns.length ? 'h-full bg-bone' : 'h-3 bg-white/25 hover:bg-white/50'}`} />
    </div>
  );
}
