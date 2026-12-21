/* =========================================================
   MEMORY TAB — CAPTURE SOUND & HUMAN VOICE COUNTDOWN SYSTEM
   - Original offline camera/shutter SFX (assets/audio/*.mp3)
     with Web Audio synthesis fallback.
   - Prerecorded human voice countdown engine
     (assets/audio/voices/*.mp3 or *.wav via voice-manifest.json).
   - No speechSynthesis, no online TTS, no AI-generated voices.
   ========================================================= */

let audioCtx = null;
const captureAudioBufferCache = Object.create(null);
const captureAudioBufferPromises = Object.create(null);
const activeAudioSources = new Set();
const activeHtmlAudios = new Set();
const activePreviewTimers = new Set();

let captureAudioUnlocked = false;
let captureAudioPreloadStarted = false;
let lastShutterPlayedAt = 0;
let previewRunToken = 0;
let previewActive = false;
let activePreviewStatusCallback = null;

// Tracks real human recordings verified in assets/audio/voices/voice-manifest.json
let voiceManifestLoaded = false;
let voiceManifestPromise = null;
const BUNDLED_INITIAL_VOICE_FILES = Object.freeze([
  'en-female-three.mp3',
  'en-female-two.mp3',
  'en-female-one.mp3',
  'en-female-smile.mp3',
  'en-male-three.mp3',
  'en-male-two.mp3',
  'en-male-one.mp3',
  'en-male-smile.mp3',
  'fil-male-tatlo.mp3',
  'fil-male-dalawa.mp3',
  'fil-male-isa.mp3'
]);
const installedVoiceFiles = new Set(BUNDLED_INITIAL_VOICE_FILES);

const VOICE_ASSETS_BASE_PATH = 'assets/audio/voices/';
const VOICE_MANIFEST_URL = 'assets/audio/voices/voice-manifest.json';

const FINAL_ANNOUNCEMENT_OPTIONS = Object.freeze(['say-cheese', 'smile', 'ngiti', 'none']);

const VOICE_LANGUAGE_LABELS = Object.freeze({
  en: { full: 'English (Three, Two, One)', short: 'English' },
  fil: { full: 'Filipino (Tatlo, Dalawa, Isa)', short: 'Filipino' }
});

const VOICE_GENDER_LABELS = Object.freeze({
  female: 'Female',
  male: 'Male'
});

const VOICE_ANNOUNCEMENT_LABELS = Object.freeze({
  'say-cheese': 'Say Cheese!',
  smile: 'Smile!',
  ngiti: 'Ngiti!',
  none: 'None (countdown only)'
});

const VOICE_RECORDING_MANIFEST = Object.freeze({
  'en-female': Object.freeze({
    label: 'English · Female',
    language: 'en',
    gender: 'female',
    cues: Object.freeze({
      '3': 'en-female-three.mp3',
      '2': 'en-female-two.mp3',
      '1': 'en-female-one.mp3',
      'say-cheese': 'en-female-say-cheese.mp3',
      smile: 'en-female-smile.mp3',
      ngiti: 'fil-female-ngiti.mp3'
    })
  }),
  'en-male': Object.freeze({
    label: 'English · Male',
    language: 'en',
    gender: 'male',
    cues: Object.freeze({
      '3': 'en-male-three.mp3',
      '2': 'en-male-two.mp3',
      '1': 'en-male-one.mp3',
      'say-cheese': 'en-male-say-cheese.mp3',
      smile: 'en-male-smile.mp3',
      ngiti: 'fil-male-ngiti.mp3'
    })
  }),
  'fil-female': Object.freeze({
    label: 'Filipino · Female',
    language: 'fil',
    gender: 'female',
    cues: Object.freeze({
      '3': 'fil-female-tatlo.mp3',
      '2': 'fil-female-dalawa.mp3',
      '1': 'fil-female-isa.mp3',
      'say-cheese': 'en-female-say-cheese.mp3',
      smile: 'en-female-smile.mp3',
      ngiti: 'fil-female-ngiti.mp3'
    })
  }),
  'fil-male': Object.freeze({
    label: 'Filipino · Male',
    language: 'fil',
    gender: 'male',
    cues: Object.freeze({
      '3': 'fil-male-tatlo.mp3',
      '2': 'fil-male-dalawa.mp3',
      '1': 'fil-male-isa.mp3',
      'say-cheese': 'en-male-say-cheese.mp3',
      smile: 'en-male-smile.mp3',
      ngiti: 'fil-male-ngiti.mp3'
    })
  })
});

function cloneDefaultVoiceManifest() {
  const out = {};
  Object.keys(VOICE_RECORDING_MANIFEST).forEach(key => {
    const b = VOICE_RECORDING_MANIFEST[key];
    out[key] = {
      label: b.label,
      language: b.language,
      gender: b.gender,
      cues: Object.assign({}, b.cues)
    };
  });
  return out;
}

let liveVoiceManifest = cloneDefaultVoiceManifest();

const CAPTURE_SOUND_DEFAULTS = Object.freeze({
  profile: 'classic-dslr',
  shutterSound: 'classic-dslr',
  shutterEnabled: true,
  countdownBeepEnabled: true,
  voiceEnabled: false,
  voiceGender: 'female',
  voiceLanguage: 'en',
  voiceFinalAnnouncement: 'say-cheese',
  voiceSmileEnabled: true,
  voiceVolume: 80,
  volume: 80
});

const SHUTTER_SOUND_IDS = Object.freeze([
  'classic-dslr',
  'vintage-film',
  'korean-booth',
  'soft-click',
  'fun-party'
]);

const CAPTURE_SOUND_PROFILES = Object.freeze([
  {
    id: 'classic-dslr',
    label: 'Classic DSLR Shutter',
    desc: 'Realistic dual-stage mechanical camera shutter.',
    shutterSound: 'classic-dslr',
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false
  },
  {
    id: 'vintage-film',
    label: 'Vintage Film Camera',
    desc: 'Mechanical leaf shutter click with subtle film advance.',
    shutterSound: 'vintage-film',
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false
  },
  {
    id: 'korean-booth',
    label: 'Korean Photobooth',
    desc: 'Soft digital camera click with a gentle confirmation chime.',
    shutterSound: 'korean-booth',
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false
  },
  {
    id: 'soft-click',
    label: 'Soft Camera Click',
    desc: 'Gentle, minimal shutter click for quiet venues.',
    shutterSound: 'soft-click',
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false
  },
  {
    id: 'fun-party',
    label: 'Fun Party Sound',
    desc: 'Cheerful, playful camera pop with sparkle chime.',
    shutterSound: 'fun-party',
    shutterEnabled: true,
    countdownBeepEnabled: true,
    voiceEnabled: false
  },
  {
    id: 'voice-countdown',
    label: 'Voice Countdown',
    desc: 'Prerecorded human voice countdown before taking each picture.',
    shutterSound: 'classic-dslr',
    shutterEnabled: true,
    countdownBeepEnabled: false,
    voiceEnabled: true
  },
  {
    id: 'silent',
    label: 'Silent Capture',
    desc: 'Completely silent countdown and shutter capture.',
    shutterSound: 'soft-click',
    shutterEnabled: false,
    countdownBeepEnabled: false,
    voiceEnabled: false
  }
]);

const CAPTURE_AUDIO_FILES = Object.freeze({
  'classic-dslr': 'assets/audio/classic-dslr.mp3',
  'vintage-film': 'assets/audio/vintage-film.mp3',
  'korean-booth': 'assets/audio/korean-booth.mp3',
  'soft-click': 'assets/audio/soft-click.mp3',
  'fun-party': 'assets/audio/fun-party.mp3',
  'countdown-tick': 'assets/audio/countdown-tick.mp3',
  'countdown-final': 'assets/audio/countdown-final.mp3'
});

const VOICE_COUNTDOWN_WORDS = Object.freeze({
  en: Object.freeze({
    1: 'One',
    2: 'Two',
    3: 'Three',
    'say-cheese': 'Say Cheese!',
    smile: 'Smile!',
    ngiti: 'Ngiti!'
  }),
  fil: Object.freeze({
    1: 'Isa',
    2: 'Dalawa',
    3: 'Tatlo',
    'say-cheese': 'Say Cheese!',
    smile: 'Smile!',
    ngiti: 'Ngiti!'
  })
});

function getLanguageDisplayLabel(language, shortMode) {
  const code = String(language || 'en').toLowerCase();
  const entry = VOICE_LANGUAGE_LABELS[code];
  if (entry) return shortMode ? entry.short : entry.full;
  return code.toUpperCase();
}

function getGenderDisplayLabel(gender) {
  const code = String(gender || 'female').toLowerCase();
  return VOICE_GENDER_LABELS[code] || (code.charAt(0).toUpperCase() + code.slice(1));
}

function getFinalAnnouncementDisplayLabel(cueKey, shortNone) {
  const key = String(cueKey || 'none');
  if (key === 'none' && shortNone) return 'None';
  return VOICE_ANNOUNCEMENT_LABELS[key] || key;
}

function getDefaultFinalAnnouncementForLanguage(language) {
  return language === 'fil' ? 'ngiti' : 'say-cheese';
}

function resolveVoiceFinalAnnouncement(cfg) {
  const src = cfg && typeof cfg === 'object' ? cfg : {};
  if (FINAL_ANNOUNCEMENT_OPTIONS.includes(src.voiceFinalAnnouncement)) {
    return src.voiceFinalAnnouncement;
  }
  if (src.voiceSmileEnabled === false) return 'none';
  return getDefaultFinalAnnouncementForLanguage(src.voiceLanguage === 'fil' ? 'fil' : 'en');
}

function getVoiceBankKey(language, gender) {
  const lang = String(language || 'en').toLowerCase();
  const gen = String(gender || 'female').toLowerCase();
  return `${lang}-${gen}`;
}

function getExpectedVoiceFilename(language, gender, cueKey) {
  const bankKey = getVoiceBankKey(language, gender);
  const bank = liveVoiceManifest[bankKey] || VOICE_RECORDING_MANIFEST[bankKey];
  if (!bank || !bank.cues) return '';
  return bank.cues[String(cueKey)] || '';
}

function resolveInstalledVoiceUrl(language, gender, cueKey) {
  const lang = String(language || 'en').toLowerCase();
  const gen = String(gender || 'female').toLowerCase();
  const bankKey = getVoiceBankKey(lang, gen);
  const cue = String(cueKey);

  // 1. Optional runtime override registry (e.g. bundled/injected URLs for testing or native packaging)
  try {
    const reg = (typeof window !== 'undefined' && window.MEMORYTAB_BUNDLED_VOICES) || null;
    if (reg && typeof reg === 'object' && reg[bankKey] && typeof reg[bankKey][cue] === 'string') {
      const overrideUrl = reg[bankKey][cue].trim();
      if (overrideUrl) return overrideUrl;
    }
  } catch (e) {}

  // 2. Real human-recorded files confirmed via assets/audio/voices/voice-manifest.json
  const mp3Name = getExpectedVoiceFilename(lang, gen, cue);
  if (!mp3Name) return '';
  if (installedVoiceFiles.has(mp3Name)) return VOICE_ASSETS_BASE_PATH + mp3Name;
  const wavName = mp3Name.replace(/\.mp3$/i, '.wav');
  if (installedVoiceFiles.has(wavName)) return VOICE_ASSETS_BASE_PATH + wavName;
  return '';
}

function getVoicePackStatus(language, gender, announcementCue) {
  const lang = String(language || 'en').toLowerCase();
  const gen = String(gender || 'female').toLowerCase();
  const bankKey = getVoiceBankKey(lang, gen);
  const bank = liveVoiceManifest[bankKey] || VOICE_RECORDING_MANIFEST[bankKey];
  const countdownCues = ['3', '2', '1'];
  const countdownPresent = [];
  const countdownMissing = [];
  countdownCues.forEach(cue => {
    const expected = (bank && bank.cues[cue]) || '';
    if (resolveInstalledVoiceUrl(lang, gen, cue)) countdownPresent.push(expected);
    else if (expected) countdownMissing.push(expected);
  });

  const announcements = {};
  ['say-cheese', 'smile', 'ngiti'].forEach(cue => {
    const file = (bank && bank.cues[cue]) || '';
    announcements[cue] = {
      cue,
      label: getCaptureVoicePhrase(cue, lang),
      file,
      ready: !!resolveInstalledVoiceUrl(lang, gen, cue)
    };
  });

  const chosenAnn = FINAL_ANNOUNCEMENT_OPTIONS.includes(announcementCue)
    ? announcementCue
    : getDefaultFinalAnnouncementForLanguage(lang);
  const present = countdownPresent.slice();
  const missing = countdownMissing.slice();
  if (chosenAnn !== 'none' && announcements[chosenAnn]) {
    if (announcements[chosenAnn].ready) present.push(announcements[chosenAnn].file);
    else if (announcements[chosenAnn].file) missing.push(announcements[chosenAnn].file);
  }
  const totalCount = chosenAnn === 'none' ? countdownCues.length : (countdownCues.length + 1);

  return {
    bankKey,
    label: bank ? bank.label : `${getLanguageDisplayLabel(lang, true)} · ${getGenderDisplayLabel(gen)}`,
    language: lang,
    gender: gen,
    countdownReady: countdownCues.length > 0 && countdownPresent.length === countdownCues.length,
    countdownPresentCount: countdownPresent.length,
    countdownTotalCount: countdownCues.length,
    countdownPresent,
    countdownMissing,
    announcements,
    selectedAnnouncement: chosenAnn,
    announcementReady: chosenAnn === 'none' ? true : !!(announcements[chosenAnn] && announcements[chosenAnn].ready),
    ready: countdownPresent.length === countdownCues.length && (chosenAnn === 'none' || !!(announcements[chosenAnn] && announcements[chosenAnn].ready)) && missing.length === 0,
    partial: present.length > 0 && missing.length > 0,
    presentCount: present.length,
    totalCount,
    present,
    missing
  };
}

function isVoicePackPlayable(language, gender) {
  const lang = String(language || '').toLowerCase();
  const gen = String(gender || '').toLowerCase();
  if (!lang || !gen) return false;
  const st = getVoicePackStatus(lang, gen, 'none');
  return !!st.countdownReady;
}

function getAvailableVoiceGenders(language) {
  const lang = String(language || '').toLowerCase();
  if (!lang) return [];
  const seen = new Set();
  const genders = [];
  Object.keys(liveVoiceManifest).forEach(key => {
    const bank = liveVoiceManifest[key];
    if (!bank || bank.language !== lang || !bank.gender || seen.has(bank.gender)) return;
    seen.add(bank.gender);
    genders.push(bank.gender);
  });
  genders.sort((a, b) => {
    const order = { female: 0, male: 1 };
    const oa = Object.prototype.hasOwnProperty.call(order, a) ? order[a] : 99;
    const ob = Object.prototype.hasOwnProperty.call(order, b) ? order[b] : 99;
    return oa - ob || a.localeCompare(b);
  });
  return genders
    .filter(g => isVoicePackPlayable(lang, g))
    .map(g => ({ value: g, label: getGenderDisplayLabel(g) }));
}

function getAvailableVoiceLanguages(shortMode) {
  const seen = new Set();
  const langs = [];
  Object.keys(liveVoiceManifest).forEach(key => {
    const bank = liveVoiceManifest[key];
    if (!bank || !bank.language || seen.has(bank.language)) return;
    seen.add(bank.language);
    langs.push(bank.language);
  });
  langs.sort((a, b) => {
    const order = { en: 0, fil: 1 };
    const oa = Object.prototype.hasOwnProperty.call(order, a) ? order[a] : 99;
    const ob = Object.prototype.hasOwnProperty.call(order, b) ? order[b] : 99;
    return oa - ob || a.localeCompare(b);
  });
  return langs
    .filter(lang => getAvailableVoiceGenders(lang).length > 0)
    .map(lang => ({ value: lang, label: getLanguageDisplayLabel(lang, !!shortMode) }));
}

function getAvailableFinalAnnouncements(language, gender, options) {
  const opts = options || {};
  const lang = String(language || 'en').toLowerCase();
  const gen = String(gender || 'female').toLowerCase();
  if (!isVoicePackPlayable(lang, gen)) return [];
  const ordered = lang === 'fil'
    ? ['ngiti', 'say-cheese', 'smile', 'none']
    : ['say-cheese', 'smile', 'ngiti', 'none'];
  const results = [];
  ordered.forEach(cue => {
    if (cue === 'none') {
      results.push({ value: 'none', label: getFinalAnnouncementDisplayLabel('none', !!opts.shortNone) });
      return;
    }
    if (resolveInstalledVoiceUrl(lang, gen, cue)) {
      results.push({ value: cue, label: getFinalAnnouncementDisplayLabel(cue, !!opts.shortNone) });
    }
  });
  return results;
}

function resolveSafeVoiceSelection(cfg) {
  const src = cfg && typeof cfg === 'object' ? cfg : {};
  const reqLang = typeof src.voiceLanguage === 'string' ? src.voiceLanguage.toLowerCase() : 'en';
  const reqGender = typeof src.voiceGender === 'string' ? src.voiceGender.toLowerCase() : 'female';
  const reqAnn = resolveVoiceFinalAnnouncement(src);

  const availLangs = getAvailableVoiceLanguages(false);
  if (!availLangs.length) {
    return {
      voiceLanguage: reqLang || 'en',
      voiceGender: reqGender || 'female',
      voiceFinalAnnouncement: 'none',
      voiceSmileEnabled: false,
      voiceAvailable: false,
      fallbackApplied: true
    };
  }

  const language = availLangs.some(item => item.value === reqLang)
    ? reqLang
    : (availLangs.some(item => item.value === 'en') ? 'en' : availLangs[0].value);

  const availGenders = getAvailableVoiceGenders(language);
  const gender = availGenders.some(item => item.value === reqGender)
    ? reqGender
    : (availGenders.some(item => item.value === 'female') ? 'female' : (availGenders[0] ? availGenders[0].value : 'female'));

  const availAnns = getAvailableFinalAnnouncements(language, gender);
  const langDefaultAnn = getDefaultFinalAnnouncementForLanguage(language);
  let announcement = 'none';
  if (availAnns.some(item => item.value === reqAnn)) {
    announcement = reqAnn;
  } else if (reqAnn !== 'none' && availAnns.some(item => item.value === langDefaultAnn)) {
    announcement = langDefaultAnn;
  } else if (reqAnn !== 'none') {
    const firstSpoken = availAnns.find(item => item.value !== 'none');
    announcement = firstSpoken ? firstSpoken.value : 'none';
  }

  const fallbackApplied = (language !== reqLang) || (gender !== reqGender) || (announcement !== reqAnn);
  return {
    voiceLanguage: language,
    voiceGender: gender,
    voiceFinalAnnouncement: announcement,
    voiceSmileEnabled: announcement !== 'none',
    voiceAvailable: availAnns.length > 0,
    fallbackApplied
  };
}

function getLanguageVoiceSummary(language, announcementCue) {
  const lang = String(language || 'en').toLowerCase();
  const f = getVoicePackStatus(lang, 'female', announcementCue);
  const m = getVoicePackStatus(lang, 'male', announcementCue);
  const allReady = f.ready && m.ready;
  const anyReady = f.ready || m.ready;
  const anyPresent = f.presentCount > 0 || m.presentCount > 0;
  let state = 'unavailable';
  if (allReady) state = 'ready';
  else if (anyReady || anyPresent) state = 'incomplete';
  return { language: lang, female: f, male: m, allReady, anyReady, anyPresent, state };
}

function getAllVoicePackStatuses(announcementCue) {
  return Object.keys(liveVoiceManifest).map(key => {
    const b = liveVoiceManifest[key];
    return getVoicePackStatus(b.language, b.gender, announcementCue);
  });
}

function getMissingVoiceRecordingFiles() {
  const missing = [];
  getAllVoicePackStatuses().forEach(s => {
    s.missing.forEach(f => missing.push(f));
  });
  return missing;
}

function applyVoiceManifestPayload(data) {
  if (!data || typeof data !== 'object') return;
  if (data.expectedFiles && typeof data.expectedFiles === 'object') {
    const rebuilt = {};
    Object.keys(data.expectedFiles).forEach(bankKey => {
      const cuesObj = data.expectedFiles[bankKey];
      if (!cuesObj || typeof cuesObj !== 'object') return;
      const parts = String(bankKey).split('-');
      const gender = parts.length > 1 ? parts.pop().toLowerCase() : 'female';
      const language = (parts.join('-') || 'en').toLowerCase();
      const cues = {};
      Object.keys(cuesObj).forEach(cueKey => {
        if (typeof cuesObj[cueKey] === 'string' && cuesObj[cueKey].trim()) {
          cues[String(cueKey)] = cuesObj[cueKey].trim();
        }
      });
      rebuilt[bankKey] = {
        label: `${getLanguageDisplayLabel(language, true)} · ${getGenderDisplayLabel(gender)}`,
        language,
        gender,
        cues
      };
    });
    if (Object.keys(rebuilt).length > 0) {
      liveVoiceManifest = rebuilt;
    }
  }
  if (Array.isArray(data.files)) {
    installedVoiceFiles.clear();
    data.files.forEach(item => {
      if (typeof item !== 'string') return;
      const clean = item.trim().replace(/^.*[\\/]/, '');
      if (clean && /\.(mp3|wav)$/i.test(clean)) {
        installedVoiceFiles.add(clean);
      }
    });
  }
}

function loadVoiceRecordingManifest(forceRefresh) {
  if (voiceManifestLoaded && !forceRefresh) {
    return Promise.resolve(getAllVoicePackStatuses());
  }
  if (voiceManifestPromise && !forceRefresh) {
    return voiceManifestPromise;
  }
  if (typeof fetch !== 'function') {
    voiceManifestLoaded = true;
    return Promise.resolve(getAllVoicePackStatuses());
  }
  const reqUrl = forceRefresh ? `${VOICE_MANIFEST_URL}?t=${Date.now()}` : VOICE_MANIFEST_URL;
  voiceManifestPromise = fetch(reqUrl, { cache: forceRefresh ? 'no-store' : 'default' })
    .then(res => (res && res.ok ? res.json() : null))
    .then(data => {
      if (data && typeof data === 'object') {
        applyVoiceManifestPayload(data);
      }
      voiceManifestLoaded = true;
      voiceManifestPromise = null;
      // Preload any confirmed real human recordings for zero-latency offline playback
      preloadInstalledVoiceBuffers();
      return getAllVoicePackStatuses();
    })
    .catch(() => {
      voiceManifestLoaded = true;
      voiceManifestPromise = null;
      return getAllVoicePackStatuses();
    });
  return voiceManifestPromise;
}

function preloadInstalledVoiceBuffers() {
  Object.keys(liveVoiceManifest).forEach(bankKey => {
    const b = liveVoiceManifest[bankKey];
    ['3', '2', '1', 'say-cheese', 'smile', 'ngiti'].forEach(cue => {
      const url = resolveInstalledVoiceUrl(b.language, b.gender, cue);
      if (url) loadCaptureAudioBuffer(url).catch(() => {});
    });
  });
}

function getCaptureSoundProfileMeta(profileId) {
  return CAPTURE_SOUND_PROFILES.find(p => p.id === profileId) || CAPTURE_SOUND_PROFILES[0];
}

function normalizeCaptureSoundConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const validProfileIds = CAPTURE_SOUND_PROFILES.map(p => p.id);
  const profile = validProfileIds.includes(src.profile) ? src.profile : CAPTURE_SOUND_DEFAULTS.profile;
  const shutterSound = SHUTTER_SOUND_IDS.includes(src.shutterSound)
    ? src.shutterSound
    : (SHUTTER_SOUND_IDS.includes(profile) ? profile : CAPTURE_SOUND_DEFAULTS.shutterSound);
  const parsedVol = Number(src.volume);
  const volume = Number.isFinite(parsedVol) ? Math.min(100, Math.max(0, Math.round(parsedVol))) : CAPTURE_SOUND_DEFAULTS.volume;
  const parsedVoiceVol = Number(src.voiceVolume);
  const voiceVolume = Number.isFinite(parsedVoiceVol) ? Math.min(100, Math.max(0, Math.round(parsedVoiceVol))) : volume;
  const rawGender = typeof src.voiceGender === 'string' ? src.voiceGender.trim().toLowerCase() : '';
  const knownGenders = ['female', 'male'];
  const voiceGender = (rawGender && (knownGenders.includes(rawGender) || Object.keys(liveVoiceManifest).some(k => liveVoiceManifest[k] && liveVoiceManifest[k].gender === rawGender)))
    ? rawGender
    : 'female';
  const rawLang = typeof src.voiceLanguage === 'string' ? src.voiceLanguage.trim().toLowerCase() : '';
  const knownLangs = ['en', 'fil'];
  const voiceLanguage = (rawLang && (knownLangs.includes(rawLang) || Object.keys(liveVoiceManifest).some(k => liveVoiceManifest[k] && liveVoiceManifest[k].language === rawLang)))
    ? rawLang
    : 'en';
  const shutterEnabled = typeof src.shutterEnabled === 'boolean'
    ? src.shutterEnabled
    : profile !== 'silent';
  const countdownBeepEnabled = typeof src.countdownBeepEnabled === 'boolean'
    ? src.countdownBeepEnabled
    : (profile !== 'silent' && profile !== 'voice-countdown');
  const voiceEnabled = typeof src.voiceEnabled === 'boolean'
    ? src.voiceEnabled
    : profile === 'voice-countdown';
  const voiceFinalAnnouncement = resolveVoiceFinalAnnouncement(src);
  const voiceSmileEnabled = voiceFinalAnnouncement !== 'none';

  return {
    profile,
    shutterSound,
    shutterEnabled,
    countdownBeepEnabled,
    voiceEnabled,
    voiceGender,
    voiceLanguage,
    voiceFinalAnnouncement,
    voiceSmileEnabled,
    voiceVolume,
    volume
  };
}

function applySafeVoiceSelectionToConfig(cfg) {
  const norm = normalizeCaptureSoundConfig(cfg);
  const safe = resolveSafeVoiceSelection(norm);
  return Object.assign({}, norm, {
    voiceLanguage: safe.voiceLanguage,
    voiceGender: safe.voiceGender,
    voiceFinalAnnouncement: safe.voiceFinalAnnouncement,
    voiceSmileEnabled: safe.voiceSmileEnabled
  });
}

function getAppearanceCaptureSoundConfig() {
  const raw = (typeof config !== 'undefined' && config && config.captureSound) ? config.captureSound : null;
  return applySafeVoiceSelectionToConfig(raw);
}

function getEffectiveCaptureSoundConfig(explicitOverride) {
  if (explicitOverride && typeof explicitOverride === 'object') {
    return applySafeVoiceSelectionToConfig(explicitOverride);
  }
  try {
    if (typeof getActiveEventPreset === 'function') {
      const activePreset = getActiveEventPreset();
      if (activePreset && activePreset.settings && activePreset.settings.captureSoundOverrideEnabled === true) {
        if (activePreset.settings.captureSoundOverride && typeof activePreset.settings.captureSoundOverride === 'object') {
          return applySafeVoiceSelectionToConfig(activePreset.settings.captureSoundOverride);
        }
      }
    }
  } catch (e) {}
  return getAppearanceCaptureSoundConfig();
}

function getCaptureVoicePhrase(cueKey, language) {
  const lang = language === 'fil' ? 'fil' : 'en';
  const dict = VOICE_COUNTDOWN_WORDS[lang] || VOICE_COUNTDOWN_WORDS.en;
  if (cueKey === 'say-cheese') return dict['say-cheese'];
  if (cueKey === 'smile') return dict.smile;
  if (cueKey === 'ngiti') return dict.ngiti;
  const n = parseInt(cueKey, 10);
  if (Number.isFinite(n) && dict[n]) return dict[n];
  return Number.isFinite(n) ? String(n) : '';
}

function getAudioContext() {
  const AudioCtor = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
  if (!AudioCtor) throw new Error('Web Audio API unavailable');
  if (!audioCtx) audioCtx = new AudioCtor();
  if (audioCtx.state === 'suspended') {
    const p = audioCtx.resume();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
  return audioCtx;
}

function unlockCaptureAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    if (ctx && !captureAudioUnlocked) {
      captureAudioUnlocked = true;
      // Silent 1-sample prime for iPadOS Safari / WebView audio session unlock
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      if (typeof src.start === 'function') src.start(0);
    }
  } catch (e) {}
  preloadCaptureAudioAssets();
  loadVoiceRecordingManifest().catch(() => {});
}

function loadCaptureAudioBuffer(assetKeyOrUrl) {
  const url = CAPTURE_AUDIO_FILES[assetKeyOrUrl] || assetKeyOrUrl;
  if (!url || typeof url !== 'string') return Promise.resolve(null);
  if (captureAudioBufferCache[url]) return Promise.resolve(captureAudioBufferCache[url]);
  if (captureAudioBufferPromises[url]) return captureAudioBufferPromises[url];
  if (typeof fetch !== 'function') return Promise.resolve(null);

  const p = fetch(url)
    .then(res => (res && res.ok ? res.arrayBuffer() : null))
    .then(ab => {
      if (!ab) return null;
      const ctx = getAudioContext();
      return new Promise(resolve => {
        try {
          const decoded = ctx.decodeAudioData(
            ab.slice(0),
            buf => resolve(buf || null),
            () => resolve(null)
          );
          if (decoded && typeof decoded.then === 'function') {
            decoded.then(buf => resolve(buf || null)).catch(() => resolve(null));
          }
        } catch (e) {
          resolve(null);
        }
      });
    })
    .then(buf => {
      if (buf) captureAudioBufferCache[url] = buf;
      delete captureAudioBufferPromises[url];
      return buf || null;
    })
    .catch(() => {
      delete captureAudioBufferPromises[url];
      return null;
    });

  captureAudioBufferPromises[url] = p;
  return p;
}

function preloadCaptureAudioAssets() {
  if (captureAudioPreloadStarted) return;
  captureAudioPreloadStarted = true;
  Object.keys(CAPTURE_AUDIO_FILES).forEach(key => {
    loadCaptureAudioBuffer(key).catch(() => {});
  });
  loadVoiceRecordingManifest().catch(() => {});
}

function playBufferAsset(assetKeyOrUrl, gainLevel, onEnded) {
  const vol = Math.min(1, Math.max(0, Number(gainLevel) || 0));
  if (vol <= 0) {
    if (typeof onEnded === 'function') onEnded(false);
    return false;
  }
  const url = CAPTURE_AUDIO_FILES[assetKeyOrUrl] || assetKeyOrUrl;
  const cached = url ? captureAudioBufferCache[url] : null;
  if (!cached) return false;
  try {
    const ctx = getAudioContext();
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = cached;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);
    activeAudioSources.add(src);
    src.onended = () => {
      activeAudioSources.delete(src);
      try { src.disconnect(); gain.disconnect(); } catch (e) {}
      if (typeof onEnded === 'function') onEnded(true);
    };
    src.start(0);
    return true;
  } catch (e) {
    return false;
  }
}

function playHtmlAudioAsset(assetKeyOrUrl, gainLevel, onEnded) {
  const vol = Math.min(1, Math.max(0, Number(gainLevel) || 0));
  const url = CAPTURE_AUDIO_FILES[assetKeyOrUrl] || assetKeyOrUrl;
  if (vol <= 0 || !url || typeof Audio !== 'function') return false;
  try {
    const el = new Audio(url);
    el.preload = 'auto';
    el.volume = vol;
    activeHtmlAudios.add(el);
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      activeHtmlAudios.delete(el);
      el.onended = null;
      el.onerror = null;
      if (typeof onEnded === 'function') onEnded(ok);
    };
    el.onended = () => finish(true);
    el.onerror = () => finish(false);
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => finish(false));
    }
    return true;
  } catch (e) {
    return false;
  }
}

function playSynthesizedBeep(isFinal, gainLevel) {
  const vol = Math.min(1, Math.max(0, Number(gainLevel) || 0));
  if (vol <= 0) return false;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinal ? 880 : 440, ctx.currentTime);
    gain.gain.setValueAtTime(Math.max(0.0001, 0.34 * vol), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (isFinal ? 0.22 : 0.16));
    osc.connect(gain);
    gain.connect(ctx.destination);
    activeAudioSources.add(osc);
    osc.onended = () => {
      activeAudioSources.delete(osc);
      try { osc.disconnect(); gain.disconnect(); } catch (e) {}
    };
    osc.start();
    osc.stop(ctx.currentTime + (isFinal ? 0.23 : 0.17));
    return true;
  } catch (e) {
    return false;
  }
}

function playSynthesizedShutter(shutterId, gainLevel) {
  const vol = Math.min(1, Math.max(0, Number(gainLevel) || 0));
  if (vol <= 0) return false;
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const makeNoise = (dur, loFreq, amp, delay) => {
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(loFreq, now + delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.0001, amp * vol), now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(ctx.destination);
      activeAudioSources.add(src);
      src.onended = () => {
        activeAudioSources.delete(src);
        try { src.disconnect(); filt.disconnect(); g.disconnect(); } catch (e) {}
      };
      src.start(now + delay);
      src.stop(now + delay + dur + 0.005);
    };
    const makeTone = (freq, dur, amp, delay) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(Math.max(0.0001, amp * vol), now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      activeAudioSources.add(osc);
      osc.onended = () => {
        activeAudioSources.delete(osc);
        try { osc.disconnect(); g.disconnect(); } catch (e) {}
      };
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.005);
    };

    if (shutterId === 'vintage-film') {
      makeNoise(0.05, 1900, 0.72, 0);
      makeTone(1380, 0.04, 0.16, 0);
      for (let i = 0; i < 6; i++) makeNoise(0.015, 2200 + i * 160, 0.22, 0.11 + i * 0.025);
    } else if (shutterId === 'korean-booth') {
      makeNoise(0.03, 2600, 0.4, 0);
      makeTone(659.25, 0.16, 0.22, 0.035);
      makeTone(987.77, 0.19, 0.24, 0.095);
    } else if (shutterId === 'soft-click') {
      makeNoise(0.028, 1100, 0.36, 0);
      makeTone(310, 0.04, 0.18, 0);
    } else if (shutterId === 'fun-party') {
      makeNoise(0.032, 2400, 0.42, 0);
      makeTone(523.25, 0.14, 0.20, 0.03);
      makeTone(659.25, 0.14, 0.22, 0.085);
      makeTone(783.99, 0.15, 0.24, 0.14);
      makeTone(1046.5, 0.19, 0.26, 0.195);
    } else {
      makeNoise(0.04, 1500, 0.72, 0);
      makeNoise(0.055, 1100, 0.56, 0.068);
      makeTone(165, 0.035, 0.28, 0);
    }
    return true;
  } catch (e) {
    return false;
  }
}

function playRecordedVoiceCue(cueKey, cfg, options) {
  const opts = options || {};
  const eff = applySafeVoiceSelectionToConfig(cfg);
  if (eff.profile === 'silent' || !eff.voiceEnabled || eff.voiceVolume <= 0) {
    return Promise.resolve({ played: false, method: 'muted', missingFile: '' });
  }
  const cue = String(cueKey);
  const expectedFile = getExpectedVoiceFilename(eff.voiceLanguage, eff.voiceGender, cue);
  const url = resolveInstalledVoiceUrl(eff.voiceLanguage, eff.voiceGender, cue);
  const isAnnouncementCue = cue === 'say-cheese' || cue === 'smile' || cue === 'ngiti';
  if (!url) {
    // Do NOT fall back to robotic speechSynthesis. During live guest capture, use a subtle
    // countdown beep only when explicitly allowed so the session continues smoothly.
    if (opts.fallbackBeep && !isAnnouncementCue) {
      playBeepSound(cue === '1', Object.assign({}, eff, { countdownBeepEnabled: true }));
      return Promise.resolve({ played: false, method: 'missing-fallback-beep', missingFile: expectedFile });
    }
    return Promise.resolve({ played: false, method: 'missing-recording', missingFile: expectedFile });
  }

  const vol = eff.voiceVolume / 100;
  const maxWaitMs = Number.isFinite(opts.timeoutMs) ? opts.timeoutMs : 2200;

  return new Promise(resolve => {
    let settled = false;
    const finish = (played, method) => {
      if (settled) return;
      settled = true;
      clearTimeout(guardTimer);
      resolve({ played, method, url, missingFile: '' });
    };
    const guardTimer = setTimeout(() => {
      finish(true, 'voice-timeout');
    }, Math.max(300, maxWaitMs));

    if (playBufferAsset(url, vol, ok => finish(ok, 'voice-buffer'))) return;
    loadCaptureAudioBuffer(url).then(buf => {
      if (settled) return;
      if (buf && playBufferAsset(url, vol, ok => finish(ok, 'voice-buffer'))) return;
      if (playHtmlAudioAsset(url, vol, ok => finish(ok, 'voice-html'))) return;
      if (opts.fallbackBeep && !isAnnouncementCue) {
        playBeepSound(cue === '1', Object.assign({}, eff, { countdownBeepEnabled: true }));
      }
      finish(false, 'voice-decode-failed');
    }).catch(() => {
      if (opts.fallbackBeep && !isAnnouncementCue) {
        playBeepSound(cue === '1', Object.assign({}, eff, { countdownBeepEnabled: true }));
      }
      finish(false, 'voice-load-failed');
    });
  });
}

function playBeepSound(isFinal = false, overrideConfig) {
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  if (eff.profile === 'silent' || eff.volume <= 0) return false;
  if (!eff.countdownBeepEnabled && overrideConfig !== 'force') return false;
  const vol = eff.volume / 100;
  const assetKey = isFinal ? 'countdown-final' : 'countdown-tick';
  if (playBufferAsset(assetKey, vol)) return true;
  loadCaptureAudioBuffer(assetKey).catch(() => {});
  return playSynthesizedBeep(isFinal, vol);
}

function playCountdownCue(remainingSeconds, overrideConfig, options) {
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  if (eff.profile === 'silent') return Promise.resolve({ played: false, method: 'silent', missingFile: '' });
  const n = Math.max(1, parseInt(remainingSeconds, 10) || 1);
  if (eff.voiceEnabled) {
    if (eff.voiceVolume <= 0) return Promise.resolve({ played: false, method: 'muted', missingFile: '' });
    return playRecordedVoiceCue(String(n), eff, Object.assign({ fallbackBeep: true }, options || {}));
  }
  if (eff.countdownBeepEnabled && eff.volume > 0) {
    const ok = playBeepSound(n === 1, eff);
    return Promise.resolve({ played: ok, method: 'beep', missingFile: '' });
  }
  return Promise.resolve({ played: false, method: 'disabled', missingFile: '' });
}

function playVoiceSmileAnnouncement(overrideConfig, options) {
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  const annCue = resolveVoiceFinalAnnouncement(eff);
  if (eff.profile === 'silent' || !eff.voiceEnabled || annCue === 'none' || eff.voiceVolume <= 0) {
    return Promise.resolve({ played: false, method: 'skipped', missingFile: '' });
  }
  return playRecordedVoiceCue(annCue, eff, Object.assign({ timeoutMs: 2600, fallbackBeep: false }, options || {}));
}

function playCaptureShutter(overrideConfig, options) {
  const opts = options || {};
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  if (eff.profile === 'silent' || !eff.shutterEnabled || eff.volume <= 0) {
    return false;
  }
  const now = Date.now();
  if (!opts.force && (now - lastShutterPlayedAt) < 120) {
    return false;
  }
  lastShutterPlayedAt = now;
  const vol = eff.volume / 100;
  const soundId = SHUTTER_SOUND_IDS.includes(eff.shutterSound) ? eff.shutterSound : 'classic-dslr';
  if (playBufferAsset(soundId, vol)) return true;
  if (playHtmlAudioAsset(soundId, vol)) {
    loadCaptureAudioBuffer(soundId).catch(() => {});
    return true;
  }
  loadCaptureAudioBuffer(soundId).catch(() => {});
  return playSynthesizedShutter(soundId, vol);
}

// Backward-compatible wrapper used by existing capture & payments flows
function playShutterSound(overrideConfig) {
  return playCaptureShutter(overrideConfig);
}

function setPreviewStatus(message, onStatus) {
  const cb = typeof onStatus === 'function' ? onStatus : activePreviewStatusCallback;
  if (typeof cb === 'function') cb(message || '');
}

function schedulePreviewTimeout(fn, delayMs, token) {
  const id = setTimeout(() => {
    activePreviewTimers.delete(id);
    if (token !== previewRunToken) return;
    fn();
  }, delayMs);
  activePreviewTimers.add(id);
  return id;
}

function cancelAllCaptureAudio() {
  previewRunToken++;
  previewActive = false;
  activePreviewTimers.forEach(id => clearTimeout(id));
  activePreviewTimers.clear();
  activeAudioSources.forEach(src => {
    try {
      if (typeof src.stop === 'function') src.stop();
    } catch (e) {}
    try { src.disconnect(); } catch (e) {}
  });
  activeAudioSources.clear();
  activeHtmlAudios.forEach(el => {
    try {
      el.pause();
      el.currentTime = 0;
    } catch (e) {}
  });
  activeHtmlAudios.clear();
  if (typeof activePreviewStatusCallback === 'function') {
    const cb = activePreviewStatusCallback;
    activePreviewStatusCallback = null;
    cb('');
  }
}

function isSoundPreviewActive() {
  return previewActive;
}

function previewShutterSound(overrideConfig, onStatus) {
  cancelAllCaptureAudio();
  unlockCaptureAudio();
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  activePreviewStatusCallback = typeof onStatus === 'function' ? onStatus : null;
  if (eff.profile === 'silent' || !eff.shutterEnabled || eff.volume <= 0) {
    setPreviewStatus('Silent Capture or shutter sound is muted.', activePreviewStatusCallback);
    return false;
  }
  const played = playCaptureShutter(eff, { force: true });
  setPreviewStatus(played ? `Previewed shutter: ${eff.shutterSound}` : 'Audio could not play on this device.', activePreviewStatusCallback);
  return played;
}

function previewVoiceSample(overrideConfig, onStatus) {
  cancelAllCaptureAudio();
  unlockCaptureAudio();
  const token = previewRunToken;
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  activePreviewStatusCallback = typeof onStatus === 'function' ? onStatus : null;
  if (eff.profile === 'silent' || eff.voiceVolume <= 0) {
    setPreviewStatus('Silent Capture or voice volume is 0%.', activePreviewStatusCallback);
    return Promise.resolve(false);
  }
  const voiceCfg = Object.assign({}, eff, { voiceEnabled: true, profile: eff.profile === 'silent' ? 'voice-countdown' : eff.profile });
  const annCue = resolveVoiceFinalAnnouncement(voiceCfg);
  const status = getVoicePackStatus(voiceCfg.voiceLanguage, voiceCfg.voiceGender, annCue);
  const sampleCue = resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, '3')
    ? '3'
    : (annCue !== 'none' && resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, annCue)
      ? annCue
      : (resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, 'smile') ? 'smile' : '3'));
  const expectedFile = getExpectedVoiceFilename(voiceCfg.voiceLanguage, voiceCfg.voiceGender, sampleCue);

  if (!resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, sampleCue)) {
    setPreviewStatus(`Unavailable: no human recording found for ${status.label}. Missing ${expectedFile}.`, activePreviewStatusCallback);
    return Promise.resolve(false);
  }

  previewActive = true;
  setPreviewStatus(`Playing ${status.label} voice sample ("${getCaptureVoicePhrase(sampleCue, voiceCfg.voiceLanguage)}")...`, activePreviewStatusCallback);
  return playRecordedVoiceCue(sampleCue, voiceCfg, { fallbackBeep: false, timeoutMs: 2800 }).then(res => {
    if (token !== previewRunToken) return false;
    previewActive = false;
    setPreviewStatus(res.played ? `Played ${status.label} voice sample.` : `Could not play ${expectedFile}.`, activePreviewStatusCallback);
    return !!res.played;
  });
}

function previewVoiceCountdown(overrideConfig, onStatus) {
  cancelAllCaptureAudio();
  unlockCaptureAudio();
  const token = previewRunToken;
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  activePreviewStatusCallback = typeof onStatus === 'function' ? onStatus : null;
  if (eff.profile === 'silent' || eff.voiceVolume <= 0) {
    setPreviewStatus('Silent Capture or voice volume is 0%.', activePreviewStatusCallback);
    return Promise.resolve(false);
  }
  const voiceCfg = Object.assign({}, eff, {
    voiceEnabled: true,
    profile: eff.profile === 'silent' ? 'voice-countdown' : eff.profile
  });
  const annCue = resolveVoiceFinalAnnouncement(voiceCfg);
  const cues = annCue !== 'none' ? ['3', '2', '1', annCue] : ['3', '2', '1'];
  const status = getVoicePackStatus(voiceCfg.voiceLanguage, voiceCfg.voiceGender, annCue);
  const missingFiles = cues
    .filter(c => !resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, c))
    .map(c => getExpectedVoiceFilename(voiceCfg.voiceLanguage, voiceCfg.voiceGender, c));

  if (missingFiles.length === cues.length) {
    setPreviewStatus(`Unavailable: no human voice recordings installed for ${status.label}. Missing: ${missingFiles.join(', ')}`, activePreviewStatusCallback);
    return Promise.resolve(false);
  }

  previewActive = true;
  return new Promise(resolve => {
    let idx = 0;
    const step = () => {
      if (token !== previewRunToken) { resolve(false); return; }
      if (idx >= cues.length) {
        previewActive = false;
        const msg = missingFiles.length
          ? `Voice preview finished. Missing: ${missingFiles.join(', ')}`
          : `${status.label} voice countdown preview finished.`;
        setPreviewStatus(msg, activePreviewStatusCallback);
        resolve(true);
        return;
      }
      const cue = cues[idx++];
      const isAnn = cue === 'say-cheese' || cue === 'smile' || cue === 'ngiti';
      const word = getCaptureVoicePhrase(cue, voiceCfg.voiceLanguage);
      if (!resolveInstalledVoiceUrl(voiceCfg.voiceLanguage, voiceCfg.voiceGender, cue)) {
        setPreviewStatus(`Unavailable: skipping "${word}" (missing ${getExpectedVoiceFilename(voiceCfg.voiceLanguage, voiceCfg.voiceGender, cue)})`, activePreviewStatusCallback);
        schedulePreviewTimeout(step, 260, token);
        return;
      }
      setPreviewStatus(`Playing ${status.label}: "${word}"`, activePreviewStatusCallback);
      playRecordedVoiceCue(cue, voiceCfg, { fallbackBeep: false, timeoutMs: isAnn ? 2800 : 2200 }).then(() => {
        if (token !== previewRunToken) { resolve(false); return; }
        schedulePreviewTimeout(step, isAnn ? 140 : 420, token);
      });
    };
    step();
  });
}

function previewCompleteCaptureSequence(overrideConfig, seconds, onStatus) {
  cancelAllCaptureAudio();
  unlockCaptureAudio();
  const token = previewRunToken;
  const eff = getEffectiveCaptureSoundConfig(overrideConfig);
  activePreviewStatusCallback = typeof onStatus === 'function' ? onStatus : null;
  if (eff.profile === 'silent') {
    setPreviewStatus('Silent Capture is active (all countdown and shutter audio disabled).', activePreviewStatusCallback);
    return Promise.resolve(false);
  }
  const rawSec = parseInt(seconds, 10);
  const countStart = Number.isFinite(rawSec) ? Math.min(5, Math.max(0, rawSec)) : 3;
  const annCueInitial = resolveVoiceFinalAnnouncement(eff);
  const status = getVoicePackStatus(eff.voiceLanguage, eff.voiceGender, annCueInitial);
  const missingDuringTest = [];
  previewActive = true;

  return new Promise(resolve => {
    let n = countStart;
    const finishWithShutter = () => {
      if (token !== previewRunToken) { resolve(false); return; }
      const runShutter = () => {
        if (token !== previewRunToken) { resolve(false); return; }
        if (eff.shutterEnabled && eff.volume > 0) {
          setPreviewStatus('Playing shutter sound...', activePreviewStatusCallback);
          playCaptureShutter(eff, { force: true });
        }
        schedulePreviewTimeout(() => {
          if (token !== previewRunToken) { resolve(false); return; }
          previewActive = false;
          const tail = missingDuringTest.length
            ? ` (missing voice files: ${missingDuringTest.join(', ')})`
            : '';
          setPreviewStatus(`Complete capture sound test finished (camera not triggered)${tail}.`, activePreviewStatusCallback);
          resolve(true);
        }, 420, token);
      };
      const annCue = resolveVoiceFinalAnnouncement(eff);
      if (eff.voiceEnabled && annCue !== 'none' && eff.voiceVolume > 0) {
        if (resolveInstalledVoiceUrl(eff.voiceLanguage, eff.voiceGender, annCue)) {
          setPreviewStatus(`Playing ${status.label}: "${getCaptureVoicePhrase(annCue, eff.voiceLanguage)}"`, activePreviewStatusCallback);
          playVoiceSmileAnnouncement(eff, { timeoutMs: 2800 }).then(runShutter);
        } else {
          missingDuringTest.push(getExpectedVoiceFilename(eff.voiceLanguage, eff.voiceGender, annCue));
          runShutter();
        }
      } else {
        runShutter();
      }
    };

    const tick = () => {
      if (token !== previewRunToken) { resolve(false); return; }
      if (n <= 0) {
        finishWithShutter();
        return;
      }
      const cur = n--;
      if (eff.voiceEnabled && eff.voiceVolume > 0) {
        const hasClip = !!resolveInstalledVoiceUrl(eff.voiceLanguage, eff.voiceGender, String(cur));
        if (hasClip) {
          setPreviewStatus(`Countdown (${status.label}): "${getCaptureVoicePhrase(String(cur), eff.voiceLanguage)}"`, activePreviewStatusCallback);
        } else {
          const miss = getExpectedVoiceFilename(eff.voiceLanguage, eff.voiceGender, String(cur));
          if (miss) missingDuringTest.push(miss);
          setPreviewStatus(`Countdown: ${cur} (voice file not installed — soft beep fallback)`, activePreviewStatusCallback);
        }
        playCountdownCue(cur, eff, { timeoutMs: 1800, fallbackBeep: true }).then(() => {
          if (token !== previewRunToken) { resolve(false); return; }
          schedulePreviewTimeout(tick, hasClip ? 420 : 880, token);
        });
      } else if (eff.countdownBeepEnabled && eff.volume > 0) {
        setPreviewStatus(`Countdown: ${cur}`, activePreviewStatusCallback);
        playCountdownCue(cur, eff).then(() => {
          if (token !== previewRunToken) { resolve(false); return; }
          schedulePreviewTimeout(tick, 900, token);
        });
      } else {
        setPreviewStatus(`Silent countdown: ${cur}`, activePreviewStatusCallback);
        schedulePreviewTimeout(tick, 900, token);
      }
    };
    tick();
  });
}

if (typeof window !== 'undefined') {
  window.MemoryTabAudio = {
    CAPTURE_SOUND_PROFILES,
    SHUTTER_SOUND_IDS,
    CAPTURE_AUDIO_FILES,
    VOICE_COUNTDOWN_WORDS,
    VOICE_RECORDING_MANIFEST,
    FINAL_ANNOUNCEMENT_OPTIONS,
    VOICE_ASSETS_BASE_PATH,
    VOICE_MANIFEST_URL,
    getCaptureSoundProfileMeta,
    normalizeCaptureSoundConfig,
    applySafeVoiceSelectionToConfig,
    resolveSafeVoiceSelection,
    getAppearanceCaptureSoundConfig,
    getEffectiveCaptureSoundConfig,
    getDefaultFinalAnnouncementForLanguage,
    getLanguageDisplayLabel,
    getGenderDisplayLabel,
    getFinalAnnouncementDisplayLabel,
    isVoicePackPlayable,
    getAvailableVoiceGenders,
    getAvailableVoiceLanguages,
    getAvailableFinalAnnouncements,
    resolveVoiceFinalAnnouncement,
    getCaptureVoicePhrase,
    getVoiceBankKey,
    getExpectedVoiceFilename,
    resolveInstalledVoiceUrl,
    getVoicePackStatus,
    getLanguageVoiceSummary,
    getAllVoicePackStatuses,
    getMissingVoiceRecordingFiles,
    loadVoiceRecordingManifest,
    unlockCaptureAudio,
    preloadCaptureAudioAssets,
    playRecordedVoiceCue,
    playCountdownCue,
    playVoiceSmileAnnouncement,
    playCaptureShutter,
    playShutterSound,
    playBeepSound,
    cancelAllCaptureAudio,
    isSoundPreviewActive,
    previewShutterSound,
    previewVoiceSample,
    previewVoiceCountdown,
    previewCompleteCaptureSequence
  };
}