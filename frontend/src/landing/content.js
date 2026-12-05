// Landing page copy in each website language (see src/i18n). Every claim here is something the product
// does today. "Unscripted" and "Kirdaar Studio" are brand names and never translated.

const TEXT = {
  en: {
    nav: { story: 'The story', languages: 'Languages', studio: 'Kirdaar Studio', faq: 'Questions', tryNow: 'Try now' },
    hero: {
      eyebrow: 'Live AI street theatre · by Quadgentics',
      title: 'One accident. Four characters.',
      accent: 'A new story every time.',
      sub: 'Describe a situation. AI characters play it out live, each with their own memory, goals and voice. Nobody writes their lines.',
      foot: 'English · Roman Urdu · Hindi · Spanish · Indonesian · Japanese',
    },
    chapters: [
      {
        label: 'The script', title: 'You write the situation. Nobody writes the lines.',
        text: 'One sentence is enough: a rickshaw hit a BMW. Who speaks first, who offers a bribe, who calls the crowd, the characters decide as the scene unfolds.',
        points: ['Play a published story, or write your own in Kirdaar Studio', 'Or give the AI one line and it builds the scene and the cast', 'Every run plays out differently'],
      },
      {
        label: 'The cast', title: 'Every character thinks for themselves.',
        text: 'Each one has a persona, goals, things in their pockets and a memory of the scene. They listen, change tactics and act: grab the keys, sit in the road, call a lawyer.',
        points: ['A detailed persona per character, in plain language', 'Goals and an inventory they can use', 'A memory of everything said and done'],
      },
      {
        label: 'Behind the curtain', title: 'A director, the cast and a strict reviewer.',
        text: 'Every turn the Director reads the scene and picks who speaks next. The character answers. The Reviewer checks the line for realism, language and logic, and sends a weak line back once to be rewritten.',
        points: ['A twist arrives at the turn you choose', 'Lines that repeat or don’t fit the character are rejected', 'The story ends only when it has earned its ending'],
      },
      {
        label: 'The player', title: 'Watch it live, in your language.',
        text: 'Turns appear as they are written, with typewriter dialogue and a voice for every character. The same scene runs in English, Roman Urdu, Hindi, Spanish, Indonesian or Japanese.',
        points: ['A voice per character, in the story’s language', 'Save, continue an unfinished story or replay an old one', 'In the browser, on a phone or a computer'],
      },
      {
        label: 'Kirdaar Studio', title: 'Your stage, your characters.',
        text: 'Everyone gets their own Kirdaar Studio: edit stories, characters, personas and prompts in the browser. Your stories stay private until you ask to publish one.',
        points: ['A dashboard of your stories, characters and plays', 'Every save is versioned, one click to go back', 'Published stories are reviewed before everyone can play them'],
      },
    ],
    languages: {
      eyebrow: 'Story languages', title: 'One scene, six languages.',
      intro: 'Saleem’s first line, the moment after the crash.',
    },
    steps: {
      eyebrow: 'Getting started', title: 'Three steps to the first scene.',
      items: [
        ['Open the Studio', 'No sign-up. Your country sets your story language; change it any time in your profile.'],
        ['Pick a story or make one', 'Play a published story, or write your own in Kirdaar Studio.'],
        ['Watch it play', 'Turns stream in live. Save it, continue it or replay it later.'],
      ],
    },
    faq: {
      eyebrow: 'Questions', title: 'Answered plainly.',
      items: [
        ['Is it free?', 'Yes. Each browser can run 10 stories and make 3 stories with AI every 24 hours.'],
        ['Do I need an account to try it?', 'No. Press Try now and the Studio opens. Your stories are saved in this browser, so use the same browser to find them again.'],
        ['Who can see my stories?', 'Only you, until you ask to publish one. Published stories are reviewed first.'],
        ['Which languages does it speak?', 'Stories run in English, Roman Urdu, Hindi, Spanish, Indonesian and Japanese. This website is in English, Roman Urdu and Hindi.'],
        ['Why did a story stop early?', 'The AI has a daily limit. Your run is saved: press Continue later and it picks up from the last turn.'],
      ],
    },
    final: { title: 'The curtain is up.', accent: 'Write the next scene.', sub: 'Open the Studio and start your first story in a minute.' },
    footer: { rights: 'Unscripted by Quadgentics.', player: 'Player', studio: 'Kirdaar Studio', language: 'Website language' },
  },

  ur: {
    nav: { story: 'Kahani', languages: 'Zubaanein', studio: 'Kirdaar Studio', faq: 'Sawalat', tryNow: 'Try now' },
    hero: {
      eyebrow: 'Live AI street theatre · by Quadgentics',
      title: 'Ek hadsa. Chaar kirdaar.',
      accent: 'Har baar nayi kahani.',
      sub: 'Ek situation likhiye. AI kirdaar use live khelte hain, har ek apni memory, goals aur awaaz ke saath. Unki lines koi nahi likhta.',
      foot: 'English · Roman Urdu · Hindi · Spanish · Indonesian · Japanese',
    },
    chapters: [
      {
        label: 'Script', title: 'Aap situation likhte hain. Lines koi nahi likhta.',
        text: 'Ek jumla kaafi hai: rickshaw BMW se takra gaya. Kaun pehle bolega, kaun rishwat dega, kaun majma bulayega, ye kirdaar scene ke saath khud tay karte hain.',
        points: ['Koi published kahani chalaiye, ya Kirdaar Studio mein apni likhiye', 'Ya AI ko ek line dijiye, woh scene aur kirdaar bana dega', 'Har run alag tarah se chalta hai'],
      },
      {
        label: 'Kirdaar', title: 'Har kirdaar apne dimagh se sochta hai.',
        text: 'Har ek ki persona, goals, jeb ka saamaan aur scene ki memory hai. Woh sunte hain, chaal badalte hain aur kuch kar bhi dete hain: chaabi cheen lena, sadak pe baith jana, wakeel ko phone.',
        points: ['Har kirdaar ki tafseeli persona, saada zubaan mein', 'Goals aur saamaan jo woh istemal kar sakta hai', 'Jo kuch kaha aur kiya gaya, sab yaad'],
      },
      {
        label: 'Parde ke peeche', title: 'Ek director, kirdaar, aur ek sakht reviewer.',
        text: 'Har turn pe Director scene padhta hai aur chunta hai ke agla kaun bolega. Kirdaar jawab deta hai. Reviewer line ko asliyat, zubaan aur logic pe parakhta hai, aur kamzor line ek baar dobara likhwata hai.',
        points: ['Twist usi turn pe aata hai jo aap chunein', 'Dohrayi hui ya kirdaar se na milti line reject hoti hai', 'Kahani tab khatam hoti hai jab woh ending kama le'],
      },
      {
        label: 'Player', title: 'Live dekhiye, apni zubaan mein.',
        text: 'Turns likhte hi screen pe aate hain, typewriter dialogue aur har kirdaar ki awaaz ke saath. Wahi scene English, Roman Urdu, Hindi, Spanish, Indonesian ya Japanese mein chalta hai.',
        points: ['Har kirdaar ki awaaz, kahani ki zubaan mein', 'Save karein, adhoori kahani aage chalayein, ya purani replay karein', 'Browser mein, phone ya computer pe'],
      },
      {
        label: 'Kirdaar Studio', title: 'Stage aapka, kirdaar aapke.',
        text: 'Har kisi ka apna Kirdaar Studio hai: kahaniyan, kirdaar, personas aur prompts browser se badliye. Aapki kahaniyan private rehti hain jab tak aap publish ki request na bhejein.',
        points: ['Aapki kahaniyon, kirdaaron aur runs ka dashboard', 'Har save ka version, ek click mein wapas', 'Published kahaniyan sab ke liye khulne se pehle review hoti hain'],
      },
    ],
    languages: {
      eyebrow: 'Kahani ki zubaanein', title: 'Ek scene, chhe zubaanein.',
      intro: 'Hadse ke foran baad Saleem ki pehli line.',
    },
    steps: {
      eyebrow: 'Shuru kaise karein', title: 'Pehle scene tak teen qadam.',
      items: [
        ['Studio kholiye', 'Sign-up nahi chahiye. Aapka mulk kahani ki zubaan tay karta hai; profile mein kabhi bhi badliye.'],
        ['Kahani chuniye ya banaiye', 'Koi published kahani chalaiye, ya Kirdaar Studio mein apni likhiye.'],
        ['Kahani dekhiye', 'Turns live aate hain. Save karein, aage chalayein ya baad mein replay karein.'],
      ],
    },
    faq: {
      eyebrow: 'Sawalat', title: 'Seedhe jawab.',
      items: [
        ['Kya ye free hai?', 'Haan. Har browser 24 ghante mein 10 kahaniyan chala sakta hai aur AI se 3 kahaniyan bana sakta hai.'],
        ['Try karne ke liye account zaroori hai?', 'Nahi. Try now dabaiye aur Studio khul jaata hai. Aapki kahaniyan isi browser mein save rehti hain, isliye unhe dobara dekhne ke liye wahi browser use karein.'],
        ['Meri kahaniyan kaun dekh sakta hai?', 'Sirf aap, jab tak aap publish ki request na bhejein. Publish se pehle review hota hai.'],
        ['Kaunsi zubaanein?', 'Kahaniyan English, Roman Urdu, Hindi, Spanish, Indonesian aur Japanese mein chalti hain. Ye website English, Roman Urdu aur Hindi mein hai.'],
        ['Kahani beech mein kyun ruk gayi?', 'AI ki rozana limit hoti hai. Aapka run save rehta hai: baad mein Continue dabaiye, kahani aakhri turn se aage chalegi.'],
      ],
    },
    final: { title: 'Parda uth chuka hai.', accent: 'Agla scene aap likhiye.', sub: 'Studio kholiye aur ek minute mein pehli kahani shuru kijiye.' },
    footer: { rights: 'Unscripted by Quadgentics.', player: 'Player', studio: 'Kirdaar Studio', language: 'Website ki zubaan' },
  },

  hi: {
    nav: { story: 'कहानी', languages: 'भाषाएँ', studio: 'Kirdaar Studio', faq: 'सवाल', tryNow: 'आज़माइए' },
    hero: {
      eyebrow: 'लाइव AI स्ट्रीट थिएटर · Quadgentics',
      title: 'एक हादसा। चार किरदार।',
      accent: 'हर बार नई कहानी।',
      sub: 'एक सिचुएशन लिखिए। AI किरदार उसे लाइव निभाते हैं, हर एक अपनी याद, मक़सद और आवाज़ के साथ। उनकी लाइनें कोई नहीं लिखता।',
      foot: 'English · Roman Urdu · हिन्दी · Español · Indonesia · 日本語',
    },
    chapters: [
      {
        label: 'स्क्रिप्ट', title: 'आप सिचुएशन लिखते हैं। लाइनें कोई नहीं लिखता।',
        text: 'एक वाक्य काफ़ी है: रिक्शा BMW से टकरा गया। कौन पहले बोलेगा, कौन रिश्वत देगा, कौन भीड़ बुलाएगा, यह किरदार सीन के साथ ख़ुद तय करते हैं।',
        points: ['कोई पब्लिश कहानी चलाइए, या Kirdaar Studio में अपनी लिखिए', 'या AI को एक लाइन दीजिए, वह सीन और किरदार बना देगा', 'हर रन अलग तरह से चलता है'],
      },
      {
        label: 'किरदार', title: 'हर किरदार अपने दिमाग़ से सोचता है।',
        text: 'हर एक की पर्सोना, मक़सद, जेब का सामान और सीन की याद है। वे सुनते हैं, चाल बदलते हैं और कुछ कर भी देते हैं: चाबी छीनना, सड़क पर बैठ जाना, वकील को फ़ोन।',
        points: ['हर किरदार की विस्तृत पर्सोना, सादी भाषा में', 'मक़सद और सामान जिसे वह इस्तेमाल कर सकता है', 'जो कुछ कहा और किया गया, सब याद'],
      },
      {
        label: 'परदे के पीछे', title: 'एक डायरेक्टर, किरदार, और एक सख़्त रिव्यूअर।',
        text: 'हर टर्न पर डायरेक्टर सीन पढ़ता है और चुनता है कि अगला कौन बोलेगा। किरदार जवाब देता है। रिव्यूअर लाइन को असलियत, ज़ुबान और तर्क पर परखता है, और कमज़ोर लाइन एक बार दोबारा लिखवाता है।',
        points: ['ट्विस्ट उसी टर्न पर आता है जो आप चुनें', 'दोहराई हुई या किरदार से न मिलती लाइन रिजेक्ट होती है', 'कहानी तभी ख़त्म होती है जब वह अपना अंत कमा ले'],
      },
      {
        label: 'प्लेयर', title: 'लाइव देखिए, अपनी भाषा में।',
        text: 'टर्न लिखते ही स्क्रीन पर आते हैं, टाइपराइटर डायलॉग और हर किरदार की आवाज़ के साथ। वही सीन इंग्लिश, रोमन उर्दू, हिंदी, स्पैनिश, इंडोनेशियाई या जापानी में चलता है।',
        points: ['हर किरदार की आवाज़, कहानी की भाषा में', 'सेव कीजिए, अधूरी कहानी आगे चलाइए, या पुरानी रिप्ले कीजिए', 'ब्राउज़र में, फ़ोन या कंप्यूटर पर'],
      },
      {
        label: 'Kirdaar Studio', title: 'मंच आपका, किरदार आपके।',
        text: 'हर किसी का अपना Kirdaar Studio है: कहानियाँ, किरदार, पर्सोना और प्रॉम्प्ट ब्राउज़र से बदलिए। जब तक आप पब्लिश की रिक्वेस्ट न भेजें, आपकी कहानियाँ प्राइवेट रहती हैं।',
        points: ['आपकी कहानियों, किरदारों और रन का डैशबोर्ड', 'हर सेव का वर्ज़न, एक क्लिक में वापस', 'पब्लिश कहानियाँ सबके लिए खुलने से पहले रिव्यू होती हैं'],
      },
    ],
    languages: {
      eyebrow: 'कहानी की भाषाएँ', title: 'एक सीन, छह भाषाएँ।',
      intro: 'हादसे के फ़ौरन बाद सलीम की पहली लाइन।',
    },
    steps: {
      eyebrow: 'शुरुआत', title: 'पहले सीन तक तीन क़दम।',
      items: [
        ['Studio खोलिए', 'साइन अप नहीं चाहिए। आपका देश कहानी की भाषा तय करता है; प्रोफ़ाइल में कभी भी बदलिए।'],
        ['कहानी चुनिए या बनाइए', 'कोई पब्लिश कहानी चलाइए, या Kirdaar Studio में अपनी लिखिए।'],
        ['कहानी देखिए', 'टर्न लाइव आते हैं। सेव कीजिए, आगे चलाइए या बाद में रिप्ले कीजिए।'],
      ],
    },
    faq: {
      eyebrow: 'सवाल', title: 'सीधे जवाब।',
      items: [
        ['क्या यह मुफ़्त है?', 'हाँ। हर ब्राउज़र 24 घंटे में 10 कहानियाँ चला सकता है और AI से 3 कहानियाँ बना सकता है।'],
        ['आज़माने के लिए अकाउंट ज़रूरी है?', 'नहीं। आज़माइए दबाइए और Studio खुल जाता है। आपकी कहानियाँ इसी ब्राउज़र में सेव रहती हैं, इसलिए उन्हें फिर देखने के लिए वही ब्राउज़र इस्तेमाल कीजिए।'],
        ['मेरी कहानियाँ कौन देख सकता है?', 'सिर्फ़ आप, जब तक आप पब्लिश की रिक्वेस्ट न भेजें। पब्लिश से पहले रिव्यू होता है।'],
        ['कौन सी भाषाएँ?', 'कहानियाँ इंग्लिश, रोमन उर्दू, हिंदी, स्पैनिश, इंडोनेशियाई और जापानी में चलती हैं। यह वेबसाइट इंग्लिश, रोमन उर्दू और हिंदी में है।'],
        ['कहानी बीच में क्यों रुक गई?', 'AI की रोज़ की लिमिट होती है। आपका रन सेव रहता है: बाद में जारी रखें दबाइए, कहानी आख़िरी टर्न से आगे चलेगी।'],
      ],
    },
    final: { title: 'परदा उठ चुका है।', accent: 'अगला सीन आप लिखिए।', sub: 'Studio खोलिए और एक मिनट में पहली कहानी शुरू कीजिए।' },
    footer: { rights: 'Unscripted by Quadgentics.', player: 'प्लेयर', studio: 'Kirdaar Studio', language: 'वेबसाइट की भाषा' },
  },
}

// Saleem's first line in each story language (shown as written, whatever the website language).
export const SAMPLE_LINES = [
  ['English', 'Brother! Look what you’ve done to me! I have five children at home!'],
  ['Roman Urdu', 'Arre bhai! Dekho na mera kya haal kar diya! Mere paanch bachche hain ghar pe!'],
  ['हिन्दी', 'जनाब! ये तो टूट गया है! मेरी तो सारी कमाई ही यही है! मेरे पाँच छोटे बच्चे हैं घर पे!'],
  ['Español', '¡Hermano! ¡Mira lo que me has hecho! ¡Tengo cinco hijos en casa!'],
  ['Bahasa Indonesia', 'Bang! Lihat apa yang kau lakukan padaku! Anakku lima di rumah!'],
  ['日本語', 'え？動けません！これ、壊れてるんです！お願いです、子供が５人いるんです！'],
]

export function landingCopy(lang) {
  return TEXT[lang] ?? TEXT.en
}
