import { accentFor } from '../../lib/api';
import { turnStats } from '../../lib/stats';
import ShareBars from '../ShareBars';

// Shows the machinery behind the current turn. Fields the API streams today: narration, dialogue, action.
// Optional fields (reasoning, decision, review, rejected_dialogue, twist, director, world_state) render when present.
function Row({ label, children, tone }) {
  return (
    <div className="rounded-lg border border-white/10 bg-ink/60 p-3">
      <p className="font-mono text-[11px] uppercase tracking-wide" style={{ color: tone ?? 'var(--color-mute)' }}>{label}</p>
      <div className="mt-1.5 text-sm text-bone/90 leading-relaxed">{children}</div>
    </div>
  );
}

export default function Backstage({ story, index, charByKey }) {
  const turns = story?.turns ?? [];
  const turn = index >= 0 && index < turns.length ? turns[index] : null;
  const stats = turnStats(turns, charByKey);
  const lengths = turns.map((t) => (t.dialogue || '').length);
  const maxLen = Math.max(...lengths, 1);
  const actions = turns.map((t, i) => ({ t, i })).filter(({ t }) => t.actionText);
  const review = turn?.review;
  const hasDeep = turn && (turn.reasoning || turn.decision || review || turn.rejected_dialogue || turn.twist || turn.director || turn.world_state);

  return (
    <div className="space-y-6">
      <section aria-labelledby="bs-trace">
        <h3 id="bs-trace" className="font-display font-bold text-lg">{turn ? `Turn ${index + 1}: what happened` : 'Backstage'}</h3>
        {!turn && <p className="mt-2 text-sm text-mute">Start the story to see the Director, character and Reviewer steps for each turn.</p>}
        {turn && (
          <div className="mt-3 space-y-2">
            <Row label="Director">
              {turn.narration ? <span className="font-voice italic">{turn.narration}</span> : 'No narration for this turn.'}
              {turn.director && (
                <p className="mt-2 font-mono text-xs text-mute">
                  asked for {String(turn.director.requested)}, chose {String(turn.director.chosen)}{turn.director.override ? `; override: ${turn.director.override}` : ''}
                </p>
              )}
            </Row>
            {turn.twist && <Row label="Twist" tone="var(--color-bone)">{typeof turn.twist === 'string' ? turn.twist : JSON.stringify(turn.twist)}</Row>}
            <Row label={`Character: ${turn.speaker}`} tone={accentFor(charByKey[turn.character]?.color)}>
              {turn.decision && <p className="font-mono text-xs text-mute mb-1">decision: {String(turn.decision)}</p>}
              {turn.reasoning && <p className="mb-2 font-voice italic text-bone/75">{turn.reasoning}</p>}
              {turn.dialogue}
            </Row>
            {turn.rejected_dialogue && <Row label="Rejected first draft" tone="var(--color-gulabi)"><span className="line-through decoration-gulabi/60">{turn.rejected_dialogue}</span></Row>}
            {review && (
              <Row label="Reviewer" tone={review.approved === false ? 'var(--color-gulabi)' : 'var(--color-bone)'}>
                {review.approved === false ? 'Sent back for a rewrite.' : 'Approved.'}
                {Array.isArray(review.issues) && review.issues.length > 0 && <ul className="mt-1 list-disc pl-4 text-bone/75">{review.issues.map((x, n) => <li key={n}>{String(x)}</li>)}</ul>}
              </Row>
            )}
            {turn.actionText && <Row label="Action">{turn.actionText}</Row>}
            {turn.world_state && <Row label="World state"><pre className="font-mono text-xs whitespace-pre-wrap text-bone/75">{JSON.stringify(turn.world_state, null, 2)}</pre></Row>}
            {!hasDeep && (
              <p className="text-xs text-mute leading-relaxed">
                This story's record has narration, dialogue and actions. Reasoning, Reviewer verdicts and twists show here whenever a turn includes them.
              </p>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="bs-share">
        <h3 id="bs-share" className="font-display font-bold text-lg">Who spoke</h3>
        <div className="mt-3"><ShareBars stats={stats} total={turns.length} /></div>
      </section>

      <section aria-labelledby="bs-pace">
        <h3 id="bs-pace" className="font-display font-bold text-lg">Pace</h3>
        <p className="text-xs text-mute mt-1">Length of each line. Taller means longer.</p>
        <div className="mt-3 flex items-end gap-0.5 h-16" aria-hidden="true">
          {turns.map((t, i) => (
            <span key={i} className="flex-1 rounded-sm" style={{ height: `${Math.max(8, (lengths[i] / maxLen) * 100)}%`, background: accentFor(charByKey[t.character]?.color), opacity: i === index ? 1 : 0.4 }} />
          ))}
        </div>
      </section>

      <section aria-labelledby="bs-actions">
        <h3 id="bs-actions" className="font-display font-bold text-lg">Actions that changed the scene</h3>
        {actions.length === 0 ? <p className="mt-2 text-sm text-mute">No physical actions yet.</p> : (
          <ul className="mt-3 space-y-2">
            {actions.map(({ t, i }) => (
              <li key={i} className="text-sm"><span className="font-mono text-xs text-mute">turn {i + 1}</span> <span className="font-semibold">{t.speaker}</span> <span className="text-bone/80">{t.actionText}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
