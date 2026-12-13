/* KATHAYEIN — interface strings. Story text is authored in English (story packs can add
   localisation files later); the interface itself switches between English, Hindi and Hinglish. */
(function () {
  const IT = window.IT = window.IT || {};
  const S = {
    en: {
      home: 'Home', library: 'Library', collection: 'Collection', achievements: 'Achievements', profile: 'Profile', settings: 'Settings',
      continue: 'Continue', start: 'Start', begin: 'Begin', restart: 'Restart', abandon: 'Abandon', back: 'Back', close: 'Close', confirm: 'Confirm', cancel: 'Cancel',
      level: 'Level', xp: 'XP', mudras: 'Mudras', chapter: 'Chapter', chapters: 'Chapters', endings: 'Endings', complete: 'complete', discovered: 'discovered',
      activeStories: 'Your active stories', noActive: 'No story in progress yet. Choose one from the library.', karmaChakra: 'Karma Chakra', spinReady: 'A free spin is ready', spinLater: 'Next free spin',
      available: 'Available', locked: 'Locked', mysterious: 'Mysterious', completed: 'Completed', inDev: 'Being written',
      chooseDifficulty: 'Choose a difficulty', commitment: 'I understand: every decision is permanent. To change one, I must restart the whole story.', startStory: 'Start the story',
      narration: 'Narration', music: 'Music', sfx: 'Sound effects', textSize: 'Text size', textReveal: 'Reveal text word by word', confirmChoices: 'Ask me to confirm each choice', language: 'Interface language', reduceMotion: 'Reduce motion',
      storage: 'Storage and saves', exportSave: 'Export my progress', importSave: 'Import progress', resetSettings: 'Reset settings', resetProfile: 'Erase my entire profile',
      account: 'Account', signIn: 'Sign in', signUp: 'Create account', signOut: 'Sign out', synced: 'Synced', guest: 'Playing as a guest on this device',
      satchel: 'Satchel', history: 'History', objective: 'Objective', whatIf: 'What-if · a fictional path, not part of the traditional text',
      download: 'Download for offline', downloaded: 'Available offline', removeDownload: 'Remove download', online: 'Needs internet',
      characters: 'Characters', items: 'Items', claim: 'Claim', claimed: 'Claimed', title: 'Title', class: 'Class'
    },
    hi: {
      home: 'मुख्य', library: 'कथा-संग्रह', collection: 'संग्रह', achievements: 'उपलब्धियाँ', profile: 'प्रोफ़ाइल', settings: 'सेटिंग्स',
      continue: 'जारी रखें', start: 'शुरू करें', begin: 'आरंभ', restart: 'फिर से शुरू', abandon: 'छोड़ दें', back: 'वापस', close: 'बंद करें', confirm: 'पक्का करें', cancel: 'रद्द करें',
      level: 'स्तर', xp: 'अनुभव', mudras: 'मुद्राएँ', chapter: 'अध्याय', chapters: 'अध्याय', endings: 'अंत', complete: 'पूर्ण', discovered: 'खोजे गए',
      activeStories: 'आपकी चल रही कथाएँ', noActive: 'अभी कोई कथा शुरू नहीं हुई। संग्रह से एक चुनें।', karmaChakra: 'कर्म चक्र', spinReady: 'आज का मुफ़्त घुमाव तैयार है', spinLater: 'अगला मुफ़्त घुमाव',
      available: 'उपलब्ध', locked: 'बंद', mysterious: 'रहस्यमय', completed: 'पूर्ण', inDev: 'लिखी जा रही है',
      chooseDifficulty: 'कठिनाई चुनें', commitment: 'मैं समझता/समझती हूँ: हर निर्णय स्थायी है। बदलने के लिए पूरी कथा फिर से शुरू करनी होगी।', startStory: 'कथा आरंभ करें',
      narration: 'वाचन', music: 'संगीत', sfx: 'ध्वनि प्रभाव', textSize: 'अक्षर का आकार', textReveal: 'शब्द-दर-शब्द दिखाएँ', confirmChoices: 'हर चुनाव से पहले पुष्टि माँगें', language: 'इंटरफ़ेस की भाषा', reduceMotion: 'कम गति',
      storage: 'भंडारण और सेव', exportSave: 'प्रगति निर्यात करें', importSave: 'प्रगति आयात करें', resetSettings: 'सेटिंग्स रीसेट', resetProfile: 'पूरी प्रोफ़ाइल मिटाएँ',
      account: 'खाता', signIn: 'साइन इन', signUp: 'खाता बनाएँ', signOut: 'साइन आउट', synced: 'सिंक हुआ', guest: 'इस डिवाइस पर अतिथि के रूप में',
      satchel: 'झोला', history: 'इतिहास', objective: 'लक्ष्य', whatIf: 'क्या होता अगर · काल्पनिक मार्ग, पारंपरिक ग्रंथ का भाग नहीं',
      download: 'ऑफ़लाइन के लिए डाउनलोड', downloaded: 'ऑफ़लाइन उपलब्ध', removeDownload: 'डाउनलोड हटाएँ', online: 'इंटरनेट चाहिए',
      characters: 'पात्र', items: 'वस्तुएँ', claim: 'प्राप्त करें', claimed: 'प्राप्त', title: 'उपाधि', class: 'वर्ग'
    },
    hinglish: {
      home: 'Home', library: 'Kahaniyan', collection: 'Sangrah', achievements: 'Uplabdhiyan', profile: 'Profile', settings: 'Settings',
      continue: 'Aage badho', start: 'Shuru karo', begin: 'Shuru', restart: 'Phir se shuru', abandon: 'Chhod do', back: 'Wapas', close: 'Band karo', confirm: 'Pakka karo', cancel: 'Rehne do',
      level: 'Level', xp: 'XP', mudras: 'Mudras', chapter: 'Adhyay', chapters: 'Adhyay', endings: 'Ant', complete: 'poora', discovered: 'mile',
      activeStories: 'Aapki chalti kahaniyan', noActive: 'Abhi koi kahani shuru nahi hui. Library se ek chuno.', karmaChakra: 'Karma Chakra', spinReady: 'Aaj ka free spin ready hai', spinLater: 'Agla free spin',
      available: 'Available', locked: 'Band', mysterious: 'Rahasyamay', completed: 'Poori', inDev: 'Likhi ja rahi hai',
      chooseDifficulty: 'Mushkil chuno', commitment: 'Main samajhta/samajhti hoon: har faisla pakka hai. Badalne ke liye poori kahani phir se shuru karni hogi.', startStory: 'Kahani shuru karo',
      narration: 'Narration', music: 'Sangeet', sfx: 'Sound effects', textSize: 'Text ka size', textReveal: 'Shabd-shabd dikhao', confirmChoices: 'Har choice se pehle confirm poochho', language: 'Interface ki bhasha', reduceMotion: 'Kam animation',
      storage: 'Storage aur saves', exportSave: 'Progress export karo', importSave: 'Progress import karo', resetSettings: 'Settings reset', resetProfile: 'Poori profile mita do',
      account: 'Account', signIn: 'Sign in', signUp: 'Account banao', signOut: 'Sign out', synced: 'Synced', guest: 'Is device par guest ki tarah',
      satchel: 'Jhola', history: 'Itihaas', objective: 'Lakshya', whatIf: 'What-if · kalpanik raasta, paramparik granth ka hissa nahi',
      download: 'Offline ke liye download', downloaded: 'Offline available', removeDownload: 'Download hatao', online: 'Internet chahiye',
      characters: 'Patra', items: 'Cheezein', claim: 'Lo', claimed: 'Mil gaya', title: 'Upadhi', class: 'Class'
    }
  };
  let lang = 'en';
  IT.i18n = { set: l => { lang = S[l] ? l : 'en'; document.documentElement.lang = lang === 'hi' ? 'hi' : 'en'; }, langs: { en: 'English', hi: 'हिन्दी', hinglish: 'Hinglish' } };
  IT.t = k => (S[lang] && S[lang][k]) || S.en[k] || k;
})();
