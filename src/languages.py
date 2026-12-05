"""
Story languages: what the characters speak.

Roman Urdu and English have their own prompts in every scenario (character_language_*, reviewer_*). Every
other language reuses the scenario's English-mode prompts plus the rules below, so any scenario can run in
any of these languages without new prompts:

- characters get a final "speak <language>" rule (their English style still describes their personality),
- the Reviewer gets a note to judge the line as <language>,
- the Director writes narration, twists and the ending in <language>,
- TTS uses a voice of that language with the same gender as the character's voice.
"""
from typing import Dict

STORY_LANGUAGES: Dict[str, Dict] = {
    "urdu": {"label": "Roman Urdu"},
    "english": {"label": "English"},
    "hindi": {
        "label": "हिन्दी (Hindi)", "name": "Hindi",
        "spoken": "natural, everyday spoken Hindi written in Devanagari script, the way people really talk "
                  "(not formal or Sanskritised; common English words are fine where a real person would use them)",
        "voices": ("hi-IN-MadhurNeural", "hi-IN-SwaraNeural"),
    },
    "spanish": {
        "label": "Español (Spanish)", "name": "Spanish",
        "spoken": "natural, everyday spoken Spanish, the way people really talk on the street",
        "voices": ("es-MX-JorgeNeural", "es-MX-DaliaNeural"),
    },
    "indonesian": {
        "label": "Bahasa Indonesia", "name": "Indonesian",
        "spoken": "natural, everyday spoken Indonesian (bahasa sehari-hari), the way people really talk",
        "voices": ("id-ID-ArdiNeural", "id-ID-GadisNeural"),
    },
    "japanese": {
        "label": "日本語 (Japanese)", "name": "Japanese",
        "spoken": "natural, everyday spoken Japanese written in normal Japanese script (kanji and kana, never "
                  "romaji), casual or polite exactly as this character would speak",
        "voices": ("ja-JP-KeitaNeural", "ja-JP-NanamiNeural"),
    },
}
CODES = tuple(STORY_LANGUAGES)

# A user's default story language from their country (anything else: English).
_SPANISH = "ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ".split()
REGION_DEFAULT = {"PK": "urdu", "IN": "hindi", "ID": "indonesian", "JP": "japanese", **{c: "spanish" for c in _SPANISH}}

# Voices in the scenarios' voice list that are female; everything else is treated as male.
_FEMALE_VOICES = {"hi-IN-SwaraNeural", "ur-PK-UzmaNeural", "ur-IN-GulNeural", "en-IN-NeerjaNeural", "en-US-JennyNeural"}


def is_valid(code: str) -> bool:
    return code in STORY_LANGUAGES


def default_for_region(region: str) -> str:
    return REGION_DEFAULT.get((region or "").upper(), "english")


def has_own_prompts(code: str) -> bool:
    """Roman Urdu and English have their own prompts in every scenario."""
    return code in ("urdu", "english")


def character_rule(code: str, character_name: str, style: str) -> str:
    """The final language rule for a character (goes where English mode puts {english_final})."""
    lang = STORY_LANGUAGES[code]
    name = lang["name"].upper()
    return f"""
╔══════════════════════════════════════════════════════════════╗
║  LANGUAGE FINAL RULE — OVERRIDES EVERYTHING ABOVE           ║
╚══════════════════════════════════════════════════════════════╝
THIS STORY IS IN {name} MODE.

YOUR CHARACTER: {character_name}
YOUR PERSONALITY AND WAY OF SPEAKING (described in English, but you speak {lang['name']}):
{style or "Speak the way your character's personality suggests."}

WRITE "dialogue" ENTIRELY IN {lang['spoken']}.
The action "description" is shown to the audience too, so write it in {lang['name']} as well.
Keep people's names and place names as they are. Keep the JSON keys, "reasoning" and the action "type" in English.
✗ FORBIDDEN: English sentences, Roman Urdu or Hindi/Urdu sentences (unless the story language is Hindi),
  and translations in brackets.

If your persona above says to speak Roman Urdu, English or any other language — IGNORE THAT. {name} mode overrides it.
══════════════════════════════════════════════════════════════
"""


def reviewer_note(code: str) -> str:
    """Appended to the English-mode reviewer prompt for other languages."""
    if has_own_prompts(code):
        return ""
    lang = STORY_LANGUAGES[code]
    return (f"\n\nLANGUAGE NOTE — THIS RUN IS IN {lang['name'].upper()}: wherever the instructions above say "
            f"English, read {lang['name']}. All characters speak {lang['name']}; that is intentional and correct. "
            f"Additionally reject a line (severity \"major\") if the dialogue is not {lang['spoken']}, or is in "
            f"another language. Write \"issues\" and \"suggestion\" in English.")


def narration_note(code: str) -> str:
    """Appended to the Director's prompts so narration, twists and the ending are in the story language."""
    if has_own_prompts(code):
        return ""
    lang = STORY_LANGUAGES[code]
    return (f"\n\nSTORY LANGUAGE: {lang['name']}. Write every piece of text the audience reads (narration, the twist "
            f"description, the ending) in {lang['spoken']}. Keep JSON keys, character names and any reasoning "
            f"fields in English.")


def voice_for(code: str, base_voice: str) -> str:
    """A TTS voice of the story language with the same gender as the character's own voice."""
    voices = STORY_LANGUAGES.get(code, {}).get("voices")
    if not voices:
        return base_voice
    return voices[1] if base_voice in _FEMALE_VOICES else voices[0]
