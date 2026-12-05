import { useLanguage } from './i18n';

// Kirdaar Studio text for users, in each website language. The scenario editor's technical fields
// (prompts, settings) and the super-admin screens stay in English for now.

export const STUDIO_TEXT = {
  en: {
    tabs: { home: 'Dashboard', scenarios: 'My stories', stories: 'Stories', profile: 'Profile' },
    new: 'New', newWithAI: 'New with AI', export: 'Export', import: 'Import', delete: 'Delete', player: 'Player',
    saveChanges: 'Save changes', saved: 'Saved', logout: 'Log out', noSession: 'Could not start your session. Check your connection and try again.', retry: 'Try again', last24h: 'Last 24 hours', loading: 'Loading…',
    suffix: { draft: ' (private)', pending: ' (in review)', rejected: ' (rejected)' },
    msg: {
      saved: 'Saved. The next story run uses these changes.',
      backToReview: 'Saved. Because this story was published, the changes send it back to review. Until it is approved only you can see it in the player.',
      submitted: 'Publish request sent. Once the admin approves it, everyone can play this story.',
      private: 'The story is private now.',
      created: (title) => `“${title}” is ready. Make it your own and press Save.`,
      generated: (title) => `Draft “${title}” created. Review it, add images, save, then ask to publish so everyone can play it.`,
      deleted: 'Story deleted.', imported: (title) => `Imported “${title}” as a new story.`,
      unsaved: 'You have unsaved changes. Discard them?',
      confirmDelete: (title) => `Delete "${title}" permanently? Its history and unused images are deleted too (its story runs are kept). This cannot be undone.`,
      invalidJson: 'That file is not valid JSON.', titleNeeded: 'The title needs at least one letter or number.',
    },
    status: {
      label: 'Status', admin: 'Admin',
      badge: { draft: 'Private draft', pending: 'In review', published: 'Published', rejected: 'Rejected' },
      help: {
        draft: 'Private: only you can see and play it.',
        pending: 'In review: once the admin approves it, everyone can play it.',
        published: 'Published: everyone can play it. Saving any change sends it back to review.',
        rejected: 'The admin did not publish it. See the reason below, fix it and ask again.',
      },
      submit: 'Ask to publish', withdraw: 'Withdraw request', makePrivate: 'Make private again', saveFirst: 'Save your changes first',
    },
    newDialog: {
      title: 'New story', body: 'Start from a copy of an existing story, then change its story, characters, personas and prompts however you like.',
      titleLabel: 'Title', placeholder: 'e.g. The Wedding Dinner', startFrom: 'Start from', mine: 'mine', cancel: 'Cancel', create: 'Create',
    },
    welcome: {
      hello: (name) => `Welcome${name ? `, ${name}` : ''}!`,
      body: 'This is your own Kirdaar Studio. Create your first story: characters, their personas, prompts and settings are all yours.',
      aiTitle: 'Create with AI', aiBody: 'Write your idea in one line and the AI builds the whole story and cast.', left: (n) => ` ${n} left today.`,
      copyTitle: 'Start from a copy', copyBody: 'Take a copy of a published story and make it yours.',
      note: 'Your stories stay private. To share one with everyone, ask to publish it and the admin approves it.',
    },
    generate: {
      title: 'New story with AI', body: 'Describe the scene in a line or two. The AI writes the story seed, setting, characters with deep personas, and adapts every prompt. You add images afterwards.',
      idea: 'Scene idea', ideaHelp: 'Any language. Say who is there and what just happened.', placeholder: 'e.g. The lift gets stuck in a Karachi apartment block…',
      characters: 'Number of characters', working: 'Working… this usually takes 1–4 minutes.', stop: 'Stop', cancel: 'Cancel', generate: 'Generate',
      closedEarly: 'The connection closed before the story was finished.',
    },
    home: {
      hello: (name) => `Hello, ${name}!`, storyLanguage: 'Story language',
      aiNew: 'New story with AI', copyNew: 'Create from a copy', play: 'Play a story',
      myStories: 'My stories', storiesSub: (d, p, pub) => `${d} private · ${p} in review · ${pub} published`,
      myCharacters: 'My characters', acrossStories: 'Across all my stories',
      runs: 'Stories played', runsSub: 'Every run’s full timeline is under “Stories”',
      todayLimit: 'Today’s limit (24 hours)', aiStories: 'AI stories', storyRuns: 'Story runs',
      meter: (left, used, limit) => `${left} left · ${used}/${limit} used`,
      firstTitle: 'Create your first story',
      firstBody: (region) => `Write your idea in one line and the AI builds the whole story and cast${region ? `, set in ${region}` : ''}. Or copy a published story and make it yours. Your stories stay private until you ask to publish.`,
      recentStories: 'Recent stories', recentRuns: 'Recent plays', noRuns: 'You haven’t played a story yet.', openPlayer: 'Open the player',
      turns: 'turns', regionBanner: 'Tell us your country so stories are written in your language and set where you live.', pickCountry: 'Choose country',
    },
    profile: {
      title: 'My profile', sub: 'Your country and language decide which language your stories run in and where AI-made stories are set.',
      name: 'Name', country: 'Country', pickCountry: 'Choose your country…', storyLanguage: 'Story language',
      note: 'Stories run in English, Roman Urdu, Hindi, Spanish, Indonesian and Japanese.', save: 'Save', saved: 'Profile saved.', nameNeeded: 'Enter your name.',
    },
  },

  ur: {
    tabs: { home: 'Dashboard', scenarios: 'Meri kahaniyan', stories: 'Stories', profile: 'Profile' },
    new: 'Nayi', newWithAI: 'AI se nayi', export: 'Export', import: 'Import', delete: 'Delete', player: 'Player',
    saveChanges: 'Save karein', saved: 'Saved', logout: 'Log out', noSession: 'Aapka session shuru nahi ho saka. Internet check karke dobara try karein.', retry: 'Dobara try karein', last24h: 'Pichle 24 ghante', loading: 'Loading…',
    suffix: { draft: ' (private)', pending: ' (review mein)', rejected: ' (rejected)' },
    msg: {
      saved: 'Save ho gaya. Agli kahani in badlavon ke saath chalegi.',
      backToReview: 'Save ho gaya. Kyunki ye kahani published thi, badlav ke baad ye dobara review mein gayi hai. Approve hone tak player mein sirf aapko dikhegi.',
      submitted: 'Publish ki request bhej di. Admin ke approve karne pe ye kahani sab ko player mein dikhegi.',
      private: 'Kahani ab private hai.',
      created: (title) => `“${title}” ban gayi. Ise apni marzi se badlein aur Save karein.`,
      generated: (title) => `Draft “${title}” ban gaya. Dekhiye, images lagaiye, Save karein, aur sab ko dikhane ke liye "Publish ki request" bhejein.`,
      deleted: 'Kahani delete ho gayi.', imported: (title) => `“${title}” nayi kahani ke taur pe import ho gayi.`,
      unsaved: 'Aapke kuch badlav save nahi hue. Unhe chhod dein?',
      confirmDelete: (title) => `"${title}" hamesha ke liye delete karein? Iski history aur istemal na hone wali images bhi delete hongi (iske runs bache rahenge). Ye wapas nahi hoga.`,
      invalidJson: 'Ye file sahi JSON nahi hai.', titleNeeded: 'Title mein kam az kam ek harf ya number hona chahiye.',
    },
    status: {
      label: 'Status', admin: 'Admin',
      badge: { draft: 'Private draft', pending: 'Review mein', published: 'Published', rejected: 'Rejected' },
      help: {
        draft: 'Private: sirf aap ise player mein dekh aur chala sakte hain.',
        pending: 'Review mein: admin ke approve karne pe ye sab ko player mein dikhegi.',
        published: 'Published: player mein sab ko dikh rahi hai. Ab koi bhi badlav save karne pe ye dobara review mein jayegi.',
        rejected: 'Admin ne publish nahi kiya. Neeche wajah dekhein, theek karke dobara bhejein.',
      },
      submit: 'Publish ki request bhejein', withdraw: 'Request wapas lein', makePrivate: 'Wapas private karein', saveFirst: 'Pehle changes save karein',
    },
    newDialog: {
      title: 'Nayi kahani', body: 'Ek moujooda kahani ki copy se shuru karein. Phir uski story, kirdaar, personas aur prompts apni marzi se badlein.',
      titleLabel: 'Title', placeholder: 'e.g. Shaadi ka Khana', startFrom: 'Kis kahani se shuru karein', mine: 'meri', cancel: 'Cancel', create: 'Banayein',
    },
    welcome: {
      hello: (name) => `Khush aamdeed${name ? `, ${name}` : ''}!`,
      body: 'Ye aapka apna Kirdaar Studio hai. Pehli kahani banaiye: kirdaar, unki personas, prompts aur settings sab aapke haath mein.',
      aiTitle: 'AI se banayein', aiBody: 'Ek line mein idea likhiye, AI poori kahani aur kirdaar bana dega.', left: (n) => ` Aaj ${n} baaki.`,
      copyTitle: 'Copy se shuru karein', copyBody: 'Kisi published kahani ki copy lekar use apna banaiye.',
      note: 'Aapki kahaniyan private rehti hain. Sab ko dikhane ke liye "Publish ki request" bhejein; admin approve karega.',
    },
    generate: {
      title: 'AI se nayi kahani', body: 'Scene ek do lines mein likhiye. AI story, setting, gehri personas wale kirdaar aur saare prompts bana dega. Images aap baad mein lagaiye.',
      idea: 'Scene ka idea', ideaHelp: 'Kisi bhi zubaan mein. Kaun kaun hai aur abhi kya hua, ye likhiye.', placeholder: 'e.g. Karachi ke ek flat ki building mein lift phans gayi…',
      characters: 'Kirdaaron ki tadaad', working: 'Kaam ho raha hai… aam tor pe 1–4 minute lagte hain.', stop: 'Rokein', cancel: 'Cancel', generate: 'Banayein',
      closedEarly: 'Kahani mukammal hone se pehle connection band ho gaya.',
    },
    home: {
      hello: (name) => `Salaam, ${name}!`, storyLanguage: 'Kahani ki zubaan',
      aiNew: 'AI se nayi kahani', copyNew: 'Copy se banayein', play: 'Kahani chalaiye',
      myStories: 'Meri kahaniyan', storiesSub: (d, p, pub) => `${d} private · ${p} review mein · ${pub} published`,
      myCharacters: 'Mere kirdaar', acrossStories: 'Saari kahaniyon mein',
      runs: 'Chalayi gayi stories', runsSub: 'Har run ki poori timeline "Stories" mein',
      todayLimit: 'Aaj ki limit (24 ghante)', aiStories: 'AI kahaniyan', storyRuns: 'Story runs',
      meter: (left, used, limit) => `${left} baaki · ${used}/${limit} istemal`,
      firstTitle: 'Pehli kahani banaiye',
      firstBody: (region) => `Ek line mein idea likhiye, AI ${region ? `${region} ke mahol mein ` : ''}poori kahani aur kirdaar bana dega. Ya kisi published kahani ki copy lekar use apna banaiye. Aapki kahaniyan private rehti hain jab tak aap publish ki request na bhejein.`,
      recentStories: 'Haal ki kahaniyan', recentRuns: 'Haal ki stories', noRuns: 'Abhi koi kahani nahi chalayi.', openPlayer: 'Player kholiye',
      turns: 'turns', regionBanner: 'Apna mulk batayein, taake kahaniyan aapki zubaan aur aapke mahol mein banein.', pickCountry: 'Mulk chunein',
    },
    profile: {
      title: 'Mera profile', sub: 'Aapka mulk aur zubaan tay karte hain ke kahaniyan kis zubaan mein chalein aur AI ki banayi kahaniyan kis mahol mein hon.',
      name: 'Naam', country: 'Mulk', pickCountry: 'Mulk chunein…', storyLanguage: 'Kahani ki zubaan',
      note: 'Kahaniyan English, Roman Urdu, Hindi, Spanish, Indonesian aur Japanese mein chalti hain.', save: 'Save', saved: 'Profile save ho gaya.', nameNeeded: 'Apna naam likhein.',
    },
  },

  hi: {
    tabs: { home: 'डैशबोर्ड', scenarios: 'मेरी कहानियाँ', stories: 'रन', profile: 'प्रोफ़ाइल' },
    new: 'नई', newWithAI: 'AI से नई', export: 'एक्सपोर्ट', import: 'इम्पोर्ट', delete: 'डिलीट', player: 'प्लेयर',
    saveChanges: 'सेव करें', saved: 'सेव हो गया', logout: 'लॉग आउट', noSession: 'आपका सेशन शुरू नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश कीजिए।', retry: 'फिर कोशिश कीजिए', last24h: 'पिछले 24 घंटे', loading: 'लोड हो रहा है…',
    suffix: { draft: ' (प्राइवेट)', pending: ' (रिव्यू में)', rejected: ' (रिजेक्ट)' },
    msg: {
      saved: 'सेव हो गया। अगली कहानी इन बदलावों के साथ चलेगी।',
      backToReview: 'सेव हो गया। यह कहानी पब्लिश थी, इसलिए बदलाव के बाद यह फिर से रिव्यू में गई है। मंज़ूरी तक प्लेयर में सिर्फ़ आपको दिखेगी।',
      submitted: 'पब्लिश की रिक्वेस्ट भेज दी। एडमिन की मंज़ूरी के बाद यह कहानी सबको प्लेयर में दिखेगी।',
      private: 'कहानी अब प्राइवेट है।',
      created: (title) => `“${title}” बन गई। इसे अपने हिसाब से बदलिए और सेव कीजिए।`,
      generated: (title) => `ड्राफ़्ट “${title}” बन गया। देखिए, तस्वीरें लगाइए, सेव कीजिए, और सबको दिखाने के लिए पब्लिश की रिक्वेस्ट भेजिए।`,
      deleted: 'कहानी डिलीट हो गई।', imported: (title) => `“${title}” नई कहानी के रूप में इम्पोर्ट हो गई।`,
      unsaved: 'आपके कुछ बदलाव सेव नहीं हुए। उन्हें छोड़ दें?',
      confirmDelete: (title) => `"${title}" हमेशा के लिए डिलीट करें? इसकी हिस्ट्री और बिना इस्तेमाल की तस्वीरें भी डिलीट होंगी (इसके रन बचे रहेंगे)। यह वापस नहीं होगा।`,
      invalidJson: 'यह फ़ाइल सही JSON नहीं है।', titleNeeded: 'टाइटल में कम से कम एक अक्षर या अंक होना चाहिए।',
    },
    status: {
      label: 'स्टेटस', admin: 'एडमिन',
      badge: { draft: 'प्राइवेट ड्राफ़्ट', pending: 'रिव्यू में', published: 'पब्लिश', rejected: 'रिजेक्ट' },
      help: {
        draft: 'प्राइवेट: सिर्फ़ आप इसे प्लेयर में देख और चला सकते हैं।',
        pending: 'रिव्यू में: एडमिन की मंज़ूरी के बाद यह सबको प्लेयर में दिखेगी।',
        published: 'पब्लिश: प्लेयर में सबको दिख रही है। अब कोई भी बदलाव सेव करने पर यह फिर से रिव्यू में जाएगी।',
        rejected: 'एडमिन ने इसे पब्लिश नहीं किया। नीचे वजह देखिए, ठीक करके फिर से भेजिए।',
      },
      submit: 'पब्लिश की रिक्वेस्ट भेजें', withdraw: 'रिक्वेस्ट वापस लें', makePrivate: 'फिर से प्राइवेट करें', saveFirst: 'पहले बदलाव सेव कीजिए',
    },
    newDialog: {
      title: 'नई कहानी', body: 'किसी मौजूदा कहानी की कॉपी से शुरू कीजिए। फिर उसकी कहानी, किरदार, पर्सोना और प्रॉम्प्ट अपने हिसाब से बदलिए।',
      titleLabel: 'टाइटल', placeholder: 'जैसे: शादी का खाना', startFrom: 'किस कहानी से शुरू करें', mine: 'मेरी', cancel: 'रद्द करें', create: 'बनाइए',
    },
    welcome: {
      hello: (name) => `स्वागत है${name ? `, ${name}` : ''}!`,
      body: 'यह आपका अपना Kirdaar Studio है। पहली कहानी बनाइए: किरदार, उनकी पर्सोना, प्रॉम्प्ट और सेटिंग्स सब आपके हाथ में।',
      aiTitle: 'AI से बनाइए', aiBody: 'एक लाइन में आइडिया लिखिए, AI पूरी कहानी और किरदार बना देगा।', left: (n) => ` आज ${n} बाक़ी।`,
      copyTitle: 'कॉपी से शुरू करें', copyBody: 'किसी पब्लिश कहानी की कॉपी लेकर उसे अपना बनाइए।',
      note: 'आपकी कहानियाँ प्राइवेट रहती हैं। सबको दिखाने के लिए पब्लिश की रिक्वेस्ट भेजिए; एडमिन मंज़ूरी देगा।',
    },
    generate: {
      title: 'AI से नई कहानी', body: 'सीन एक-दो लाइन में लिखिए। AI कहानी, सेटिंग, गहरी पर्सोना वाले किरदार और सारे प्रॉम्प्ट बना देगा। तस्वीरें आप बाद में लगाइए।',
      idea: 'सीन का आइडिया', ideaHelp: 'किसी भी भाषा में। कौन-कौन है और अभी क्या हुआ, यह लिखिए।', placeholder: 'जैसे: मुंबई की एक बिल्डिंग में लिफ़्ट फँस गई…',
      characters: 'किरदारों की संख्या', working: 'काम हो रहा है… आम तौर पर 1–4 मिनट लगते हैं।', stop: 'रोकें', cancel: 'रद्द करें', generate: 'बनाइए',
      closedEarly: 'कहानी पूरी होने से पहले कनेक्शन बंद हो गया।',
    },
    home: {
      hello: (name) => `नमस्ते, ${name}!`, storyLanguage: 'कहानी की ज़ुबान',
      aiNew: 'AI से नई कहानी', copyNew: 'कॉपी से बनाइए', play: 'कहानी चलाइए',
      myStories: 'मेरी कहानियाँ', storiesSub: (d, p, pub) => `${d} प्राइवेट · ${p} रिव्यू में · ${pub} पब्लिश`,
      myCharacters: 'मेरे किरदार', acrossStories: 'सारी कहानियों में',
      runs: 'चलाई गई कहानियाँ', runsSub: 'हर रन की पूरी टाइमलाइन “रन” में',
      todayLimit: 'आज की लिमिट (24 घंटे)', aiStories: 'AI कहानियाँ', storyRuns: 'कहानी रन',
      meter: (left, used, limit) => `${left} बाक़ी · ${used}/${limit} इस्तेमाल`,
      firstTitle: 'पहली कहानी बनाइए',
      firstBody: (region) => `एक लाइन में आइडिया लिखिए, AI ${region ? `${region} के माहौल में ` : ''}पूरी कहानी और किरदार बना देगा। या किसी पब्लिश कहानी की कॉपी लेकर उसे अपना बनाइए। पब्लिश की रिक्वेस्ट भेजने तक आपकी कहानियाँ प्राइवेट रहती हैं।`,
      recentStories: 'हाल की कहानियाँ', recentRuns: 'हाल के रन', noRuns: 'अभी कोई कहानी नहीं चलाई।', openPlayer: 'प्लेयर खोलिए',
      turns: 'टर्न', regionBanner: 'अपना देश बताइए, ताकि कहानियाँ आपकी ज़ुबान और आपके माहौल में बनें।', pickCountry: 'देश चुनिए',
    },
    profile: {
      title: 'मेरी प्रोफ़ाइल', sub: 'आपका देश और भाषा तय करते हैं कि कहानियाँ किस ज़ुबान में चलें और AI की बनाई कहानियाँ किस माहौल में हों।',
      name: 'नाम', country: 'देश', pickCountry: 'देश चुनिए…', storyLanguage: 'कहानी की ज़ुबान',
      note: 'कहानियाँ इंग्लिश, रोमन उर्दू, हिंदी, स्पैनिश, इंडोनेशियाई और जापानी में चलती हैं।', save: 'सेव करें', saved: 'प्रोफ़ाइल सेव हो गई।', nameNeeded: 'अपना नाम लिखिए।',
    },
  },
};

export function useStudioText() {
  return STUDIO_TEXT[useLanguage()] ?? STUDIO_TEXT.en;
}

// "New with AI" wizard (StudioWizard.jsx). Languages without their own copy fall back to English per key.
export const WIZARD_TEXT = {
  en: {
    title: 'New story with AI', close: 'Close',
    steps: ['Idea', 'Questions', 'Outline', 'Build'],
    stepLabel: (n, total, name) => `Step ${n} of ${total}: ${name}`,
    resumeTitle: 'You have a draft from earlier', resume: 'Resume your draft', startOver: 'Start over',
    idea: 'What happens?', ideaHelp: 'One or two sentences. Roman Urdu or English.',
    placeholder: 'e.g. A lift gets stuck in a Karachi building: the landlord, a new tenant, the guard and an aunty who knows everything.',
    surprise: 'Surprise me', characters: 'How many characters?',
    hints: { place: 'Add where it happens', incident: 'What just went wrong?', who: 'Who is involved?', stuck: 'Why can’t they just leave?' },
    hintGood: 'Good idea: place, incident and people are all there.',
    next: 'Next', back: 'Back', thinking: 'Reading your idea…',
    questionsTitle: 'A few questions first', questionsSub: 'Your answers steer the story. Skip anything and the AI decides.',
    letAiDecide: 'Let AI decide', yourAnswer: 'Your answer…', assumptions: 'For the rest, the AI will assume:',
    readyMsg: 'Your idea is detailed enough. No questions needed.', question: (i, n) => `Question ${i} of ${n}`,
    makeOutline: 'Make the outline', outlining: 'Designing the outline…',
    outlineTitle: 'Check the outline', outlineSub: 'Nothing expensive has run yet. Change anything, then build.',
    name: 'Name', role: 'Role', goal: 'Main goal', fear: 'Fears', remove: 'Remove', replace: 'Change with AI',
    replacePlaceholder: 'e.g. make this one a young lawyer', replaceGo: 'Change', replacing: 'Rewriting…',
    addCharacter: 'Add a character', addPlaceholder: 'Who? e.g. a delivery rider who saw everything', add: 'Add',
    reroll: 'Try a different outline', rerollPlaceholder: 'What should change? e.g. less serious', rerollGo: 'Redo outline',
    build: 'Build the story', buildCost: 'Uses 1 of your daily AI stories. If the build fails or you stop it, it is given back.',
    building: 'Building your story', stop: 'Stop', confirmStop: 'Stop building? Nothing is saved, and your daily AI story is given back.',
    confirmClose: 'Close the wizard? Your idea, answers and outline are kept for next time.',
    stepNames: { blueprint: 'Designing the story', blueprint_done: 'Story designed', characters: 'Writing the characters',
      character_done: 'Character ready', prompts: 'Teaching the Director and Reviewer this scene' },
    isReady: (name) => `${name} is ready`,
    stopped: 'Stopped. Your daily AI story was given back.', failed: 'The build failed. Your daily AI story was given back.',
    tryAgain: 'Try again',
    resultTitle: 'Your story is ready', resultSub: 'It is saved as a private draft. Only you can see it until you ask to publish.',
    cast: 'Cast', audition: 'Hear voice', auditionLine: (name) => `Main hoon ${name}. Ab dekhte hain kya hota hai.`,
    warnings: 'Things to check', health: 'Story health', healthDone: (a, b) => `${a} of ${b} done`,
    checks: { goals: 'Every character has 3 or more goals', inventory: 'Every character has things to use',
      noWarnings: 'All prompts were adapted to this scene', images: 'Every character has a picture',
      background: 'The scene has a background picture', review: 'Sent for review' },
    openEditor: 'Open in editor', addImages: 'Add images', playPreview: 'Play it', submit: 'Submit for review',
    submitted: 'Sent for review.', done: 'Done',
    errors: { generic: 'Something went wrong. Your input is kept; try again.' },
  },
};

export function useWizardText() {
  const lang = useLanguage();
  return { ...WIZARD_TEXT.en, ...(WIZARD_TEXT[lang] ?? {}) };
}
