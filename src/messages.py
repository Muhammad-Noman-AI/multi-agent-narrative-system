"""
User-facing server messages in the website language (English, Roman Urdu, Hindi).

The frontend sends its website language with every request: the "X-UI-Lang" header, or "?ui=" on URLs the
browser opens itself (the story stream). UiLanguageMiddleware stores it for the request, so any code can call
msg("key", ...) without passing the language around. Admin and technical errors stay in English.
"""
from contextvars import ContextVar

LANGUAGES = ("en", "ur", "hi")
_current: ContextVar[str] = ContextVar("ui_lang", default="en")

MESSAGES = {
    "not_logged_in": {
        "en": "Please log in.", "ur": "Pehle login karein.", "hi": "पहले लॉग इन कीजिए।"},
    "session_expired": {
        "en": "Your session has expired. Please log in again.", "ur": "Aapka session khatam ho gaya. Dobara login karein.",
        "hi": "आपका सेशन ख़त्म हो गया। फिर से लॉग इन कीजिए।"},
    "account_disabled": {
        "en": "This account has been disabled.", "ur": "Ye account band kar diya gaya hai.", "hi": "यह अकाउंट बंद कर दिया गया है।"},
    "signup_closed": {
        "en": "New accounts are closed right now.", "ur": "Naye accounts abhi band hain.", "hi": "नए अकाउंट अभी बंद हैं।"},
    "bad_email": {
        "en": "Enter a valid email address.", "ur": "Sahi email address likhein.", "hi": "सही ईमेल पता लिखिए।"},
    "short_password": {
        "en": "Use at least {n} characters for your password.", "ur": "Password kam az kam {n} characters ka ho.",
        "hi": "पासवर्ड कम से कम {n} अक्षरों का हो।"},
    "name_required": {
        "en": "Enter your name.", "ur": "Apna naam likhein.", "hi": "अपना नाम लिखिए।"},
    "email_taken": {
        "en": "An account with this email already exists. Log in instead.",
        "ur": "Is email se account pehle se bana hua hai. Login karein.",
        "hi": "इस ईमेल से अकाउंट पहले से बना है। लॉग इन कीजिए।"},
    "wrong_login": {
        "en": "Wrong email or password.", "ur": "Email ya password ghalat hai.", "hi": "ईमेल या पासवर्ड ग़लत है।"},
    "region_required": {
        "en": "Choose your country.", "ur": "Apna mulk chunein.", "hi": "अपना देश चुनिए।"},
    "bad_story_language": {
        "en": "Story language must be one of: {options}.", "ur": "Kahani ki zubaan in mein se ho: {options}.",
        "hi": "कहानी की ज़ुबान इनमें से हो: {options}।"},
    "too_many_attempts": {
        "en": "Too many attempts. Please try again in a little while.", "ur": "Bahut zyada koshishein. Thodi der baad try karein.",
        "hi": "बहुत ज़्यादा कोशिशें। थोड़ी देर बाद कोशिश कीजिए।"},
    "limit_generate": {
        "en": "You've used today's limit: {limit} AI stories per 24 hours. Please try again later.",
        "ur": "Aaj ki limit poori ho gayi: 24 ghante mein {limit} AI kahaniyan. Thodi der baad dobara try karein.",
        "hi": "आज की लिमिट पूरी हो गई: 24 घंटे में {limit} AI कहानियाँ। थोड़ी देर बाद फिर कोशिश कीजिए।"},
    "limit_clarify": {
        "en": "You've asked the AI for questions and outlines {limit} times in 24 hours. Please try again later.",
        "ur": "24 ghante mein {limit} dafa AI se sawal aur outline maang chuke hain. Thodi der baad try karein.",
        "hi": "24 घंटे में {limit} बार AI से सवाल और आउटलाइन माँग चुके हैं। थोड़ी देर बाद कोशिश कीजिए।"},
    "limit_run": {
        "en": "You've used today's limit: {limit} story runs per 24 hours. Please try again later.",
        "ur": "Aaj ki limit poori ho gayi: 24 ghante mein {limit} story runs. Thodi der baad dobara try karein.",
        "hi": "आज की लिमिट पूरी हो गई: 24 घंटे में {limit} कहानी रन। थोड़ी देर बाद फिर कोशिश कीजिए।"},
    "login_to_play": {
        "en": "Log in or create a free account to run a story.",
        "ur": "Kahani chalane ke liye login karein ya free account banayein.",
        "hi": "कहानी चलाने के लिए लॉग इन कीजिए या मुफ़्त अकाउंट बनाइए।"},
    "ai_down_no_replay": {
        "en": "The AI is unavailable right now and there is no saved story for this scenario yet. Please try again later.",
        "ur": "AI abhi dastiyab nahi aur is kahani ki koi saved story bhi nahi. Thodi der baad try karein.",
        "hi": "AI अभी उपलब्ध नहीं है और इस कहानी की कोई सेव की हुई कहानी भी नहीं। थोड़ी देर बाद कोशिश कीजिए।"},
    "ai_down_continue": {
        "en": "The AI is unavailable right now, so run #{run} can't be continued yet. It stays saved: try Continue again later.",
        "ur": "AI abhi dastiyab nahi, isliye run #{run} abhi aage nahi chal sakta. Ye save hai: thodi der baad Continue dabaiye.",
        "hi": "AI अभी उपलब्ध नहीं है, इसलिए रन #{run} अभी आगे नहीं चल सकता। यह सेव है: थोड़ी देर बाद जारी रखें दबाइए।"},
    "story_stopped_ai": {
        "en": "The story stopped after {turns} turn(s): the AI is unavailable right now.",
        "ur": "Kahani {turns} turn ke baad ruk gayi: AI abhi dastiyab nahi.",
        "hi": "कहानी {turns} टर्न के बाद रुक गई: AI अभी उपलब्ध नहीं है।"},
    "story_stopped_error": {
        "en": "The story stopped because of an error: {error}", "ur": "Ek ghalti ki wajah se kahani ruk gayi: {error}",
        "hi": "एक गड़बड़ी की वजह से कहानी रुक गई: {error}"},
    "run_saved_note": {
        "en": " Run #{run} is saved: press Continue later to pick up from turn {turns}.",
        "ur": " Run #{run} save hai: baad mein Continue dabaiye, kahani turn {turns} se aage chalegi.",
        "hi": " रन #{run} सेव है: बाद में जारी रखें दबाइए, कहानी टर्न {turns} से आगे चलेगी।"},
    "run_not_found": {
        "en": "Run #{run} not found.", "ur": "Run #{run} nahi mila.", "hi": "रन #{run} नहीं मिला।"},
    "run_other_user": {
        "en": "Run #{run} belongs to another user.", "ur": "Run #{run} kisi aur user ka hai.", "hi": "रन #{run} किसी और यूज़र का है।"},
    "run_cannot_continue": {
        "en": "Run #{run} can't be continued: it has finished or is still running.",
        "ur": "Run #{run} aage nahi chal sakta: ye khatam ho chuka hai ya abhi chal raha hai.",
        "hi": "रन #{run} आगे नहीं चल सकता: यह ख़त्म हो चुका है या अभी चल रहा है।"},
    "scenario_not_found": {
        "en": "Story '{id}' not found.", "ur": "Kahani '{id}' nahi mili.", "hi": "कहानी '{id}' नहीं मिली।"},
    "already_submitted": {
        "en": "This story is already published or waiting for review.",
        "ur": "Ye kahani pehle se published hai ya review mein hai.",
        "hi": "यह कहानी पहले से पब्लिश है या रिव्यू में है।"},
    "image_type": {
        "en": "Only PNG, JPG or WEBP images are allowed.", "ur": "Sirf PNG, JPG ya WEBP images chalti hain.",
        "hi": "सिर्फ़ PNG, JPG या WEBP तस्वीरें चलती हैं।"},
    "image_too_big": {
        "en": "The image is larger than 5 MB.", "ur": "Image 5 MB se badi hai.", "hi": "तस्वीर 5 MB से बड़ी है।"},
}


def normalise(value: str) -> str:
    value = (value or "").strip().lower()
    return value if value in LANGUAGES else "en"


def current() -> str:
    return _current.get()


def msg(key: str, **params) -> str:
    """The message in the request's website language, with {placeholders} filled in."""
    texts = MESSAGES[key]
    return texts.get(_current.get(), texts["en"]).format(**params)


class UiLanguageMiddleware:
    """Remember the website language of each request (X-UI-Lang header or ?ui= query parameter)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        lang = dict(scope.get("headers") or []).get(b"x-ui-lang", b"").decode("latin-1")
        if not lang:
            for part in scope.get("query_string", b"").decode("latin-1").split("&"):
                if part.startswith("ui="):
                    lang = part[3:]
        token = _current.set(normalise(lang))
        try:
            await self.app(scope, receive, send)
        finally:
            _current.reset(token)
