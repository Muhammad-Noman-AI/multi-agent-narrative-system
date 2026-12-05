// Picks which picture of a character to show for a turn.
//
// A character can carry a `sprites` map next to its single `image`:
//   "sprites": { "neutral": url, "angry": url, ..., "act:phone": url, ... }
// Keys are the fixed vocabulary below (see docs/ART_BIBLE.md, which also has the prompts that
// make the pictures). Order of choice for a turn:
//   1. an action pose, when the turn has an action and the character has that pose
//   2. the turn's emotion: `turn.emotion` if the model sent one, else guessed from the line
//   3. sprites.neutral, then the old single `image`
// Anything missing falls through, so a character with only `image` behaves exactly as before.

export const EMOTIONS = ['neutral', 'angry', 'worried', 'pleading', 'smug', 'shocked', 'sad', 'laughing'];
export const ACTIONS = ['point', 'phone', 'money', 'grab', 'sit', 'arms_up'];

// Action text (from the engine's action events) -> pose. Mirrors the categories in src/actions.py.
const ACTION_RULES = [
  ['money', /\b(money|pay|paid|cash|rupe|note|bribe|chai.?pani|envelope|wallet)/i],
  ['phone', /\b(phone|call|dial|record|video|film|camera|tiktok|live)/i],
  ['grab', /\b(grab|snatch|key|push|shove|pull|confiscat|seiz|tear)/i],
  ['sit', /\b(sit|ground|collapse|kneel|fall|floor)/i],
  ['arms_up', /\b(wave|shout|raise|throw|crowd|announce|whistle)/i],
  ['point', /\b(point|show|display|hold.?up|block|dent|damage)/i],
];

// Roman Urdu + English cues -> emotion. First match wins, so the strongest feelings come first.
const EMOTION_RULES = [
  ['laughing', /\b(ha){2,}|\bhehe|\blol\b|hans/i],
  ['pleading', /\b(please|plz|meharbani|khuda ke liye|allah ke wast|rehem|maaf|hath jor|bachon|bachche|mercy|i beg)/i],
  ['shocked', /\b(kya\s*[!?]|hain\s*\?|ya allah|haye|uff|what\s*[!?]|oh my god|omg|no way|impossible)/i],
  ['angry', /\b(oye|bakwas|chup|shut up|badtameez|ghatiya|zaleel|beghairat|nonsense|how dare|idiot|dimagh)/i],
  ['worried', /\b(police|thana|arrest|challan|darr|dar lag|nahi nahi|mat karo|bachao|flight|late|jaldi)/i],
  ['sad', /\b(ro raha|aansu|bhook|barbaad|khatam|tears|cry|ruin|nothing left)/i],
  ['smug', /\b(jaante ho|jante ho|do you know who|connections|meri pohanch|dekh lena|you'll see|obviously)/i],
];

// With only the three core pictures (neutral, angry, worried), every other mood borrows the
// nearest one, so a cast needs just 3 images each to feel alive.
const NEAREST = {
  pleading: 'worried', sad: 'worried', shocked: 'worried',
  smug: 'neutral', laughing: 'neutral',
};

export function guessEmotion(text = '') {
  for (const [emotion, re] of EMOTION_RULES) if (re.test(text)) return emotion;
  if ((text.match(/!/g) ?? []).length >= 2) return 'angry';
  return 'neutral';
}

export function guessAction(actionText = '') {
  if (!actionText) return null;
  for (const [pose, re] of ACTION_RULES) if (re.test(actionText)) return pose;
  return null;
}

// Returns { src, mood } where src may be undefined (caller shows the avatar instead).
export function spriteFor(character, turn) {
  if (!character) return { src: undefined, mood: 'neutral' };
  const sprites = character.sprites ?? {};
  const mood = EMOTIONS.includes(turn?.emotion) ? turn.emotion : guessEmotion(turn?.dialogue);
  const pose = guessAction(turn?.actionText);
  const src = (pose && sprites[`act:${pose}`]) || sprites[mood] || sprites[NEAREST[mood]] || sprites.neutral || character.image;
  return { src, mood, pose };
}
