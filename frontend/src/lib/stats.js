export function turnStats(turns, charByKey) {
  const byKey = new Map();
  turns.forEach((t) => {
    const k = t.character;
    const e = byKey.get(k) ?? { key: k, name: t.speaker, count: 0, words: 0, actions: 0, color: charByKey[k]?.color };
    e.count += 1;
    e.words += (t.dialogue || '').split(/\s+/).filter(Boolean).length;
    if (t.actionText) e.actions += 1;
    byKey.set(k, e);
  });
  return [...byKey.values()].sort((a, b) => b.count - a.count);
}

