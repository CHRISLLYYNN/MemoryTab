/* =========================================================
   MEMORY TAB — APP-WIDE THEME CUSTOMIZATION SYSTEM
   Centralized tokens, curated studio presets, live preview,
   contrast verification, and custom theme management.
   ========================================================= */

const DEFAULT_THEME_SETTINGS = {
  presetId: 'editorial_luxury',
  colorMode: 'light',       // 'light' | 'dark' | 'system'
  customAccent: '',         // '' = follow preset
  customBg: '',             // '' = follow preset
  customSidebar: '',        // '' = follow preset
  fontCombo: 'preset',      // 'preset' | 'editorial' | 'seoul' | 'luxury' | 'swiss' | 'archive' | 'soft' | 'bold'
  buttonStyle: 'solid',     // 'solid' | 'soft' | 'outline' | 'elevated'
  radiusStyle: 'subtle',    // 'sharp' | 'subtle' | 'rounded' | 'pill'
  iconStyle: 'default',     // 'default' | 'minimal' | 'framed' | 'bold'
  density: 'comfortable',   // 'comfortable' | 'compact'
  motion: 'smooth'          // 'smooth' | 'reduced' | 'none'
};

const THEME_FONT_COMBOS = {
  editorial: {
    label: 'Editorial Luxury (Playfair + Space Grotesk)',
    serif: "'Playfair Display', Georgia, serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  seoul: {
    label: 'Seoul Minimal (Space Grotesk + Mono)',
    serif: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  luxury: {
    label: 'Classical Gallery (Cinzel + Montserrat)',
    serif: "'Cinzel', Georgia, serif",
    sans: "'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  swiss: {
    label: 'Swiss Modern (Montserrat + Space Grotesk)',
    serif: "'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  archive: {
    label: 'Analog Archive (Playfair + Courier Prime)',
    serif: "'Playfair Display', Georgia, serif",
    sans: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  soft: {
    label: 'Soft Studio (Comfortaa + Space Grotesk)',
    serif: "'Comfortaa', 'Space Grotesk', sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  bold: {
    label: 'Bold Editorial (Bebas Neue + Montserrat)',
    serif: "'Bebas Neue', 'Montserrat', sans-serif",
    sans: "'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  }
};

const THEME_RADIUS_TOKENS = {
  sharp:   { xs: '0px', sm: '2px', md: '2px',  lg: '4px',  xl: '6px',  btn: '2px' },
  subtle:  { xs: '2px', sm: '4px', md: '8px',  lg: '12px', xl: '16px', btn: '4px' },
  rounded: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '20px', btn: '8px' },
  pill:    { xs: '6px', sm: '12px', md: '16px', lg: '22px', xl: '28px', btn: '999px' }
};

const STUDIO_THEME_PRESETS = [
  {
    id: 'editorial_luxury',
    name: 'Editorial Luxury',
    desc: 'Warm ivory, charcoal, serif headings',
    defaultMode: 'light',
    fontCombo: 'editorial',
    light: {
      bg: '#F5F2EB', surface: '#FFFFFF', subtle: '#EAE5DA', sidebar: '#EAE5DA',
      accent: '#28231F', accentAlt: '#C2A676', text: '#28231F', sub: '#544F49', muted: '#7A7165',
      border: '#D8D1C5', borderLight: '#E8E2D7', inputBg: '#FDFCFA', onAccent: '#F5F2EB'
    },
    dark: {
      bg: '#181613', surface: '#221E1A', subtle: '#2B2621', sidebar: '#13110F',
      accent: '#C2A676', accentAlt: '#EAE5DA', text: '#F5F2EB', sub: '#D6CFC4', muted: '#A69B8C',
      border: '#3B342D', borderLight: '#2E2823', inputBg: '#1C1916', onAccent: '#181613'
    }
  },
  {
    id: 'seoul_minimal',
    name: 'Seoul Minimal',
    desc: 'Clean white, warm gray, crisp sans',
    defaultMode: 'light',
    fontCombo: 'seoul',
    light: {
      bg: '#FAFAFA', surface: '#FFFFFF', subtle: '#F1F0EC', sidebar: '#F1F0EC',
      accent: '#262523', accentAlt: '#7A766E', text: '#1C1B19', sub: '#57544E', muted: '#78746D',
      border: '#E2E0DA', borderLight: '#ECEAE4', inputBg: '#FFFFFF', onAccent: '#FAFAFA'
    },
    dark: {
      bg: '#141413', surface: '#1D1C1A', subtle: '#262522', sidebar: '#0F0F0E',
      accent: '#E6E3DC', accentAlt: '#A8A49B', text: '#F4F3EF', sub: '#CBC8C0', muted: '#99948B',
      border: '#32302C', borderLight: '#282623', inputBg: '#181715', onAccent: '#141413'
    }
  },
  {
    id: 'midnight_studio',
    name: 'Midnight Studio',
    desc: 'Dark charcoal, obsidian, muted silver',
    defaultMode: 'dark',
    fontCombo: 'luxury',
    light: {
      bg: '#ECECEF', surface: '#FFFFFF', subtle: '#E0E1E6', sidebar: '#E3E4E8',
      accent: '#24262E', accentAlt: '#6E7280', text: '#18191C', sub: '#4A4C54', muted: '#696C78',
      border: '#D0D2DA', borderLight: '#E2E3E8', inputBg: '#FAFAFC', onAccent: '#F4F4F7'
    },
    dark: {
      bg: '#121214', surface: '#1B1B1E', subtle: '#232328', sidebar: '#0E0E10',
      accent: '#D4D4DC', accentAlt: '#7C7D8A', text: '#F2F2F5', sub: '#C2C2CC', muted: '#9595A2',
      border: '#2E2E36', borderLight: '#25252B', inputBg: '#161619', onAccent: '#121214'
    }
  },
  {
    id: 'soft_studio',
    name: 'Soft Studio',
    desc: 'Muted blush, cream, soft lavender',
    defaultMode: 'light',
    fontCombo: 'soft',
    light: {
      bg: '#F8F2F3', surface: '#FFFCFC', subtle: '#F0E8F1', sidebar: '#EDE4EE',
      accent: '#6B5577', accentAlt: '#C48F9B', text: '#342936', sub: '#5F5061', muted: '#7F6E82',
      border: '#E2D5E3', borderLight: '#EDE3EE', inputBg: '#FFFDFE', onAccent: '#FFFDFD'
    },
    dark: {
      bg: '#1D171F', surface: '#261F29', subtle: '#302835', sidebar: '#161218',
      accent: '#D4B4DF', accentAlt: '#D69FA9', text: '#F7EFF5', sub: '#D3C3D4', muted: '#A996AC',
      border: '#3E3343', borderLight: '#322937', inputBg: '#211B24', onAccent: '#1D171F'
    }
  },
  {
    id: 'swiss_modern',
    name: 'Swiss Modern',
    desc: 'Structured grids, bold contrast',
    defaultMode: 'light',
    fontCombo: 'swiss',
    light: {
      bg: '#F3F3F1', surface: '#FFFFFF', subtle: '#E6E6E2', sidebar: '#E6E6E2',
      accent: '#0A0A0A', accentAlt: '#D62828', text: '#0A0A0A', sub: '#3A3A3A', muted: '#666666',
      border: '#BFC0BA', borderLight: '#DADBDA', inputBg: '#FFFFFF', onAccent: '#FFFFFF'
    },
    dark: {
      bg: '#111111', surface: '#191919', subtle: '#242424', sidebar: '#0A0A0A',
      accent: '#F5F5F5', accentAlt: '#E63946', text: '#F5F5F5', sub: '#CCCCCC', muted: '#999999',
      border: '#383838', borderLight: '#2A2A2A', inputBg: '#141414', onAccent: '#0A0A0A'
    }
  },
  {
    id: 'analog_archive',
    name: 'Analog Archive',
    desc: 'Warm brown, cream, vintage detail',
    defaultMode: 'light',
    fontCombo: 'archive',
    light: {
      bg: '#F4ECE0', surface: '#FCF8F0', subtle: '#E8DAC6', sidebar: '#E6D7C1',
      accent: '#6E472B', accentAlt: '#B8864D', text: '#3A291C', sub: '#5F4735', muted: '#7D6550',
      border: '#D7C4AA', borderLight: '#E6D8C4', inputBg: '#FDFBF6', onAccent: '#FCF8F0'
    },
    dark: {
      bg: '#1B1510', surface: '#251D17', subtle: '#30251E', sidebar: '#14100C',
      accent: '#C99A6B', accentAlt: '#8D6342', text: '#F4EAD8', sub: '#D3C1AA', muted: '#A8937C',
      border: '#423328', borderLight: '#342820', inputBg: '#1F1813', onAccent: '#1B1510'
    }
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    desc: 'Black, white and crisp grayscale',
    defaultMode: 'light',
    fontCombo: 'seoul',
    light: {
      bg: '#F2F2F2', surface: '#FFFFFF', subtle: '#E5E5E5', sidebar: '#E5E5E5',
      accent: '#111111', accentAlt: '#555555', text: '#111111', sub: '#444444', muted: '#696969',
      border: '#CCCCCC', borderLight: '#E0E0E0', inputBg: '#FFFFFF', onAccent: '#FFFFFF'
    },
    dark: {
      bg: '#0D0D0D', surface: '#171717', subtle: '#222222', sidebar: '#080808',
      accent: '#F5F5F5', accentAlt: '#A3A3A3', text: '#F5F5F5', sub: '#C7C7C7', muted: '#949494',
      border: '#303030', borderLight: '#242424', inputBg: '#121212', onAccent: '#0D0D0D'
    }
  },
  {
    id: 'botanical',
    name: 'Botanical',
    desc: 'Sage green, olive and warm cream',
    defaultMode: 'light',
    fontCombo: 'editorial',
    light: {
      bg: '#F3F1E8', surface: '#FCFBF7', subtle: '#E3E9DE', sidebar: '#E1E7DB',
      accent: '#3B523F', accentAlt: '#7A946E', text: '#243126', sub: '#465748', muted: '#687969',
      border: '#CDD6C7', borderLight: '#DFE5DA', inputBg: '#FAF9F4', onAccent: '#FCFBF7'
    },
    dark: {
      bg: '#131A14', surface: '#1C251D', subtle: '#253026', sidebar: '#0F1410',
      accent: '#8FB087', accentAlt: '#607A5B', text: '#EDF2EA', sub: '#C2CEC0', muted: '#91A092',
      border: '#313F33', borderLight: '#273228', inputBg: '#171E18', onAccent: '#131A14'
    }
  }
];

/* ---------- Color & Contrast Math Helpers ---------- */

function themeNormalizeHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback || '#28231F';
  let h = hex.trim();
  if (!h.startsWith('#')) return fallback || '#28231F';
  h = h.slice(1);
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return fallback || '#28231F';
  return '#' + h.toUpperCase();
}

function themeHexToRgb(hex) {
  const n = themeNormalizeHex(hex, '#28231F').slice(1);
  return {
    r: parseInt(n.slice(0, 2), 16),
    g: parseInt(n.slice(2, 4), 16),
    b: parseInt(n.slice(4, 6), 16)
  };
}

function themeRgbToHex(r, g, b) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return ('#' + c(r) + c(g) + c(b)).toUpperCase();
}

function themeMixHex(hexA, hexB, weightB) {
  const a = themeHexToRgb(hexA);
  const b = themeHexToRgb(hexB);
  const w = Math.max(0, Math.min(1, Number(weightB) || 0));
  return themeRgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
}

function themeRgba(hex, alpha) {
  const { r, g, b } = themeHexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function themeLuminance(hex) {
  const { r, g, b } = themeHexToRgb(hex);
  const ch = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function themeContrastRatio(hexA, hexB) {
  const l1 = themeLuminance(hexA);
  const l2 = themeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function themeBestContrast(bgHex, lightCandidate, darkCandidate) {
  const l = lightCandidate || '#F8F7F4';
  const d = darkCandidate || '#161514';
  return themeContrastRatio(bgHex, l) >= themeContrastRatio(bgHex, d) ? l : d;
}

function themeEnsureReadableText(fgHex, bgHex, minRatio) {
  const target = minRatio || 4.5;
  if (themeContrastRatio(fgHex, bgHex) >= target) return themeNormalizeHex(fgHex);
  const bgIsDark = themeLuminance(bgHex) < 0.36;
  const pole = bgIsDark ? '#F6F5F2' : '#141312';
  for (let step = 0.2; step <= 1; step += 0.15) {
    const candidate = themeMixHex(fgHex, pole, step);
    if (themeContrastRatio(candidate, bgHex) >= target) return candidate;
  }
  return pole;
}

/* ---------- Normalization & Preset Lookup ---------- */

function getStudioThemePreset(id) {
  const key = (id === 'memorytab' || !id) ? 'editorial_luxury' : id;
  return STUDIO_THEME_PRESETS.find(p => p.id === key) || null;
}

function normalizeThemeSettings(raw) {
  const base = Object.assign({}, DEFAULT_THEME_SETTINGS, raw && typeof raw === 'object' ? raw : {});
  if (base.presetId === 'memorytab') base.presetId = 'editorial_luxury';
  if (!getStudioThemePreset(base.presetId) && (typeof THEMES === 'undefined' || !THEMES[base.presetId])) {
    base.presetId = 'editorial_luxury';
  }
  if (!['light', 'dark', 'system'].includes(base.colorMode)) base.colorMode = 'light';
  if (base.fontCombo !== 'preset' && !THEME_FONT_COMBOS[base.fontCombo]) base.fontCombo = 'preset';
  if (!['solid', 'soft', 'outline', 'elevated'].includes(base.buttonStyle)) base.buttonStyle = 'solid';
  if (!THEME_RADIUS_TOKENS[base.radiusStyle]) base.radiusStyle = 'subtle';
  if (!['default', 'minimal', 'framed', 'bold'].includes(base.iconStyle)) base.iconStyle = 'default';
  if (!['comfortable', 'compact'].includes(base.density)) base.density = 'comfortable';
  if (!['smooth', 'reduced', 'none'].includes(base.motion)) base.motion = 'smooth';
  base.customAccent = base.customAccent ? themeNormalizeHex(base.customAccent, '') : '';
  base.customBg = base.customBg ? themeNormalizeHex(base.customBg, '') : '';
  base.customSidebar = base.customSidebar ? themeNormalizeHex(base.customSidebar, '') : '';
  return base;
}

function ensureThemeConfigState() {
  if (typeof config === 'undefined' || !config) return normalizeThemeSettings(null);
  if (!config.themeSettings || typeof config.themeSettings !== 'object') {
    const mappedId = (config.themePreset === 'memorytab' || !config.themePreset)
      ? 'editorial_luxury'
      : config.themePreset;
    const p = getStudioThemePreset(mappedId);
    const legacy = (typeof THEMES !== 'undefined' && THEMES[mappedId]) ? THEMES[mappedId] : null;
    const legacyDark = legacy && themeLuminance(legacy.bg || '#ffffff') < 0.32;
    config.themeSettings = normalizeThemeSettings({
      presetId: mappedId,
      colorMode: p ? p.defaultMode : (legacyDark ? 'dark' : 'light')
    });
  } else {
    config.themeSettings = normalizeThemeSettings(config.themeSettings);
  }
  if (!Array.isArray(config.customThemes)) config.customThemes = [];
  return config.themeSettings;
}

function resolveSystemColorMode() {
  try {
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch (_) {}
  return 'light';
}

function buildLegacyModePalette(legacyTheme, wantDark) {
  const baseBg = themeNormalizeHex(legacyTheme.bg, '#F5F2EB');
  const baseIsDark = themeLuminance(baseBg) < 0.35;
  const accent = themeNormalizeHex(legacyTheme.accent, '#28231F');
  if (baseIsDark === wantDark) {
    const surface = themeNormalizeHex(legacyTheme.card, wantDark ? '#1B1B1E' : '#FFFFFF');
    const subtle = themeNormalizeHex(legacyTheme.panel, wantDark ? '#25252A' : '#EAE5DA');
    return {
      bg: baseBg,
      surface,
      subtle,
      sidebar: subtle,
      accent,
      accentAlt: themeNormalizeHex(legacyTheme.alt, accent),
      text: themeEnsureReadableText(themeNormalizeHex(legacyTheme.text, wantDark ? '#F4F4F6' : '#1E1D1B'), surface, 4.5),
      sub: themeEnsureReadableText(themeMixHex(legacyTheme.text || '#222222', surface, 0.25), surface, 3.5),
      muted: themeNormalizeHex(legacyTheme.muted, wantDark ? '#9B9BA6' : '#73706B'),
      border: themeNormalizeHex(legacyTheme.border, wantDark ? '#32323A' : '#D8D1C5'),
      borderLight: themeMixHex(legacyTheme.border || '#D8D1C5', surface, 0.45),
      inputBg: themeNormalizeHex(legacyTheme.inputBg, surface),
      onAccent: themeNormalizeHex(legacyTheme.onAccent, themeBestContrast(accent, '#F8F7F4', '#141312')),
      bgImage: legacyTheme.bgImage || '',
      bgSize: legacyTheme.bgSize || ''
    };
  }
  // Synthesize opposite mode cleanly from legacy accent
  if (wantDark) {
    const bg = '#131317';
    const surface = '#1C1C22';
    const subtle = '#25252D';
    const brightAccent = themeLuminance(accent) < 0.22 ? themeMixHex(accent, '#FFFFFF', 0.55) : accent;
    return {
      bg, surface, subtle, sidebar: '#0E0E12',
      accent: brightAccent,
      accentAlt: themeMixHex(brightAccent, '#FFFFFF', 0.2),
      text: '#F3F3F7', sub: '#C7C7D1', muted: '#9494A3',
      border: '#30303A', borderLight: '#26262E', inputBg: '#17171C',
      onAccent: themeBestContrast(brightAccent, '#F8F7F4', '#131317'),
      bgImage: '', bgSize: ''
    };
  }
  const bg = themeMixHex('#FAFAFA', accent, 0.04);
  const surface = '#FFFFFF';
  const subtle = themeMixHex('#F2F2F2', accent, 0.07);
  const darkAccent = themeLuminance(accent) > 0.6 ? themeMixHex(accent, '#141312', 0.55) : accent;
  return {
    bg, surface, subtle, sidebar: subtle,
    accent: darkAccent,
    accentAlt: themeMixHex(darkAccent, '#FFFFFF', 0.28),
    text: '#1B1A19', sub: '#4E4C48', muted: '#7A7670',
    border: themeMixHex('#DCDAD5', accent, 0.12),
    borderLight: '#ECEAE5', inputBg: '#FFFFFF',
    onAccent: themeBestContrast(darkAccent, '#FFFFFF', '#161514'),
    bgImage: '', bgSize: ''
  };
}

function resolveThemePalette(rawSettings) {
  const s = normalizeThemeSettings(rawSettings);
  const effectiveMode = s.colorMode === 'system' ? resolveSystemColorMode() : s.colorMode;
  const wantDark = effectiveMode === 'dark';

  const studioPreset = getStudioThemePreset(s.presetId);
  let p;
  if (studioPreset) {
    p = Object.assign({ bgImage: '', bgSize: '' }, wantDark ? studioPreset.dark : studioPreset.light);
  } else if (typeof THEMES !== 'undefined' && THEMES[s.presetId]) {
    p = buildLegacyModePalette(THEMES[s.presetId], wantDark);
  } else {
    p = Object.assign({ bgImage: '', bgSize: '' }, wantDark ? STUDIO_THEME_PRESETS[0].dark : STUDIO_THEME_PRESETS[0].light);
  }

  // Apply custom background override safely (keeps cards, borders, and text readable)
  if (s.customBg) {
    const bgHex = themeNormalizeHex(s.customBg, p.bg);
    const bgDark = themeLuminance(bgHex) < 0.36;
    p.bg = bgHex;
    p.surface = bgDark ? themeMixHex(bgHex, '#FFFFFF', 0.07) : themeMixHex(bgHex, '#FFFFFF', 0.72);
    p.subtle = bgDark ? themeMixHex(bgHex, '#FFFFFF', 0.12) : themeMixHex(bgHex, '#000000', 0.06);
    if (!s.customSidebar) p.sidebar = bgDark ? themeMixHex(bgHex, '#000000', 0.22) : p.subtle;
    p.text = themeEnsureReadableText(p.text, p.surface, 7);
    p.sub = themeEnsureReadableText(themeMixHex(p.text, p.surface, 0.28), p.surface, 4.5);
    p.muted = themeEnsureReadableText(themeMixHex(p.text, p.surface, 0.48), p.surface, 3.2);
    p.border = bgDark ? themeMixHex(bgHex, '#FFFFFF', 0.18) : themeMixHex(bgHex, '#000000', 0.16);
    p.borderLight = bgDark ? themeMixHex(bgHex, '#FFFFFF', 0.11) : themeMixHex(bgHex, '#000000', 0.08);
    p.inputBg = bgDark ? themeMixHex(bgHex, '#FFFFFF', 0.04) : themeMixHex(p.surface, '#FFFFFF', 0.5);
    p.bgImage = '';
    p.bgSize = '';
  }

  // Apply custom sidebar / panel override
  if (s.customSidebar) {
    p.sidebar = themeNormalizeHex(s.customSidebar, p.sidebar);
    p.subtle = p.sidebar;
  }

  // Apply custom accent override with contrast-safe foreground & hover
  if (s.customAccent) {
    p.accent = themeNormalizeHex(s.customAccent, p.accent);
    p.accentAlt = themeMixHex(p.accent, p.surface, 0.22);
    p.onAccent = themeBestContrast(p.accent, '#FAF9F6', '#141312');
  } else {
    p.onAccent = themeBestContrast(p.accent, p.onAccent || '#FAF9F6', '#141312');
  }

  // Final contrast safety pass on surface text & background text
  p.text = themeEnsureReadableText(p.text, p.surface, 4.5);
  p.text = themeEnsureReadableText(p.text, p.bg, 4.5);
  p.sub = themeEnsureReadableText(p.sub, p.surface, 3.8);

  const isDark = themeLuminance(p.bg) < 0.36;
  const hover = themeLuminance(p.accent) < 0.25
    ? themeMixHex(p.accent, '#FFFFFF', 0.14)
    : themeMixHex(p.accent, '#000000', 0.14);

  const fontKey = s.fontCombo === 'preset'
    ? (studioPreset ? studioPreset.fontCombo : 'editorial')
    : s.fontCombo;
  const fonts = THEME_FONT_COMBOS[fontKey] || THEME_FONT_COMBOS.editorial;
  const radii = THEME_RADIUS_TOKENS[s.radiusStyle] || THEME_RADIUS_TOKENS.subtle;

  return {
    settings: s,
    effectiveMode: isDark ? 'dark' : 'light',
    presetName: studioPreset ? studioPreset.name : ((typeof THEMES !== 'undefined' && THEMES[s.presetId] && THEMES[s.presetId].label) || 'Custom'),
    palette: {
      bg: p.bg,
      surface: p.surface,
      subtle: p.subtle,
      sidebar: p.sidebar,
      panelContrast: isDark ? p.subtle : '#28231F',
      panelDark: isDark ? themeMixHex(p.bg, '#000000', 0.3) : '#201D1A',
      accent: p.accent,
      accentHover: hover,
      accentWarm: themeMixHex(p.muted, p.accent, 0.25),
      accentAlt: p.accentAlt || p.accent,
      accentGold: s.presetId === 'monochrome' ? p.muted : (isDark ? '#D4B684' : '#C2A676'),
      text: p.text,
      sub: p.sub,
      muted: p.muted,
      textLight: '#F5F2EB',
      textLightMuted: '#C2BCB2',
      border: p.border,
      borderLight: p.borderLight,
      borderDark: isDark ? themeMixHex(p.bg, '#FFFFFF', 0.22) : '#383430',
      glow: themeRgba(p.accent, isDark ? 0.22 : 0.12),
      inputBg: p.inputBg,
      inputText: themeEnsureReadableText(p.text, p.inputBg, 4.5),
      onAccent: p.onAccent,
      bgImage: p.bgImage || '',
      bgSize: p.bgSize || '',
      shadowSubtle: isDark
        ? '0 2px 8px rgba(0, 0, 0, 0.35), 0 1px 2px rgba(0, 0, 0, 0.25)'
        : '0 1px 3px rgba(40, 35, 31, 0.04), 0 4px 12px rgba(40, 35, 31, 0.03)',
      shadowCard: isDark
        ? '0 8px 28px rgba(0, 0, 0, 0.48)'
        : '0 4px 20px rgba(40, 35, 31, 0.06)',
      shadowModal: isDark
        ? '0 24px 60px rgba(0, 0, 0, 0.72)'
        : '0 20px 48px rgba(40, 35, 31, 0.16)',
      shadowPrint: isDark
        ? '0 16px 44px rgba(0, 0, 0, 0.55)'
        : '0 14px 40px rgba(40, 35, 31, 0.12)'
    },
    fonts,
    radii,
    contrastOnSurface: themeContrastRatio(p.text, p.surface),
    contrastOnAccent: themeContrastRatio(p.onAccent, p.accent)
  };
}

let themeSystemMediaBound = false;

function applyThemeTokensToRoot(resolved) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const root = document.documentElement;
  const body = document.body;
  const { palette: pal, fonts, radii, settings, effectiveMode } = resolved;

  root.style.setProperty('--bg-color', pal.bg);
  root.style.setProperty('--bg-surface', pal.surface);
  root.style.setProperty('--bg-subtle', pal.subtle);
  root.style.setProperty('--card-bg', pal.surface);
  root.style.setProperty('--panel-bg', pal.subtle);
  root.style.setProperty('--sidebar-bg', pal.sidebar);
  root.style.setProperty('--panel-contrast', pal.panelContrast);
  root.style.setProperty('--panel-dark', pal.panelDark);

  root.style.setProperty('--accent-color', pal.accent);
  root.style.setProperty('--accent-hover', pal.accentHover);
  root.style.setProperty('--accent-warm', pal.accentWarm);
  root.style.setProperty('--accent-alt', pal.accentAlt);
  root.style.setProperty('--accent-gold', pal.accentGold);

  root.style.setProperty('--text-main', pal.text);
  root.style.setProperty('--text-sub', pal.sub);
  root.style.setProperty('--text-muted', pal.muted);
  root.style.setProperty('--text-light', pal.textLight);
  root.style.setProperty('--text-light-muted', pal.textLightMuted);

  root.style.setProperty('--border-color', pal.border);
  root.style.setProperty('--border-light', pal.borderLight);
  root.style.setProperty('--border-dark', pal.borderDark);
  root.style.setProperty('--border-glow', pal.glow);

  root.style.setProperty('--input-bg', pal.inputBg);
  root.style.setProperty('--input-border', pal.border);
  root.style.setProperty('--input-text', pal.inputText);
  root.style.setProperty('--on-accent', pal.onAccent);

  root.style.setProperty('--shadow-subtle', pal.shadowSubtle);
  root.style.setProperty('--shadow-card', pal.shadowCard);
  root.style.setProperty('--shadow-modal', pal.shadowModal);
  root.style.setProperty('--shadow-print', pal.shadowPrint);

  root.style.setProperty('--font-serif', fonts.serif);
  root.style.setProperty('--font-sans', fonts.sans);
  root.style.setProperty('--font-mono', fonts.mono);

  root.style.setProperty('--radius-xs', radii.xs);
  root.style.setProperty('--radius-sm', radii.sm);
  root.style.setProperty('--radius-md', radii.md);
  root.style.setProperty('--radius-lg', radii.lg);
  root.style.setProperty('--radius-xl', radii.xl);
  root.style.setProperty('--btn-radius', radii.btn);

  const attrs = {
    'data-theme-mode': effectiveMode,
    'data-theme-preset': settings.presetId,
    'data-btn-style': settings.buttonStyle,
    'data-radius-style': settings.radiusStyle,
    'data-icon-style': settings.iconStyle,
    'data-density': settings.density,
    'data-motion': settings.motion
  };
  Object.keys(attrs).forEach(k => {
    root.setAttribute(k, attrs[k]);
    if (body) body.setAttribute(k, attrs[k]);
  });

  if (body) {
    body.classList.toggle('theme-dark', effectiveMode === 'dark');
    body.classList.toggle('doodle-bg', settings.presetId === 'doodle' && !settings.customBg && effectiveMode === 'light');
    body.classList.toggle('themed-bg', !!pal.bgImage);
    body.style.backgroundImage = pal.bgImage || '';
    body.style.backgroundSize = pal.bgSize || '';
    body.style.backgroundRepeat = pal.bgSize ? 'repeat' : '';
    body.style.backgroundAttachment = pal.bgSize ? 'scroll' : '';
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', pal.bg);

  if (!themeSystemMediaBound && typeof window !== 'undefined' && window.matchMedia) {
    themeSystemMediaBound = true;
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => {
        const cur = ensureThemeConfigState();
        if (cur.colorMode === 'system') applyThemeAndSyncUI({ persist: false, skipPreviewRerender: false });
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch (_) {}
  }
}

function applyThemeAndSyncUI(opts) {
  const o = opts || {};
  const settings = ensureThemeConfigState();
  if (typeof config !== 'undefined') {
    config.themePreset = settings.presetId;
  }
  const resolved = resolveThemePalette(settings);
  applyThemeTokensToRoot(resolved);

  // Sync legacy Display tab dropdown if present
  const legacySel = document.getElementById('cfg-theme-preset');
  if (legacySel && legacySel.options && legacySel.options.length) {
    if (Array.from(legacySel.options).some(opt => opt.value === settings.presetId)) {
      legacySel.value = settings.presetId;
    }
  }

  if (o.refreshBoothOutputs !== false) {
    try {
      if (typeof styleCtaElement === 'function') {
        const legacyThemeObj = {
          bg: resolved.palette.bg,
          card: resolved.palette.surface,
          panel: resolved.palette.subtle,
          accent: resolved.palette.accent,
          alt: resolved.palette.accentAlt,
          text: resolved.palette.text,
          muted: resolved.palette.muted,
          border: resolved.palette.border,
          onAccent: resolved.palette.onAccent
        };
        const dCta = document.getElementById('display-cta-btn');
        if (dCta) {
          styleCtaElement(dCta, config.ctaText, {
            style: config.ctaStyle, anim: config.ctaAnim, font: config.ctaFont, color: config.ctaColor, theme: legacyThemeObj
          });
        }
        const edCta = document.getElementById('ed-cta-btn');
        if (edCta) {
          styleCtaElement(edCta, config.ctaText, {
            style: config.ctaStyle, anim: config.ctaAnim, font: config.ctaFont, color: config.ctaColor, theme: legacyThemeObj
          });
        }
      }
      if (typeof thumb4RCache !== 'undefined') Object.keys(thumb4RCache).forEach(k => delete thumb4RCache[k]);
      if (typeof buildLayoutTiles === 'function' && config.photo4rUseTheme !== false) {
        buildLayoutTiles();
      }
      if (typeof refreshDesignPreviews === 'function' && config.photo4rUseTheme !== false) {
        const designGroupVisible = document.querySelector('.admin-card[data-group="designs"]');
        if (designGroupVisible && !designGroupVisible.hidden && designGroupVisible.offsetParent !== null) {
          refreshDesignPreviews();
        }
      }
    } catch (_) {}
  }

  if (!o.skipStudioSync) {
    syncThemeStudioUI(resolved);
  }

  if (o.persist && typeof saveConfig === 'function') {
    saveConfig();
  }
  return resolved;
}

/* ---------- Theme Studio UI Rendering & Actions ---------- */

let themeEditingCustomId = null;
let themeDeleteArmedId = null;

function renderThemePresetCards(resolved) {
  const grid = document.getElementById('theme-preset-grid');
  if (!grid) return;
  const s = resolved.settings;
  const effectiveMode = resolved.effectiveMode;

  grid.innerHTML = '';
  STUDIO_THEME_PRESETS.forEach(preset => {
    const sw = effectiveMode === 'dark' ? preset.dark : preset.light;
    const isActive = s.presetId === preset.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-preset-card' + (isActive ? ' active' : '');
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    btn.onclick = () => selectStudioPreset(preset.id);

    const swatchRow = document.createElement('div');
    swatchRow.className = 'theme-preset-mini';
    swatchRow.style.background = sw.bg;
    swatchRow.style.borderColor = sw.border;

    const miniSidebar = document.createElement('span');
    miniSidebar.className = 'theme-mini-sidebar';
    miniSidebar.style.background = sw.sidebar;
    miniSidebar.style.borderRightColor = sw.border;

    const miniBody = document.createElement('span');
    miniBody.className = 'theme-mini-body';
    const miniCard = document.createElement('span');
    miniCard.className = 'theme-mini-card';
    miniCard.style.background = sw.surface;
    miniCard.style.borderColor = sw.border;
    const miniLine = document.createElement('span');
    miniLine.className = 'theme-mini-line';
    miniLine.style.background = sw.text;
    const miniBtn = document.createElement('span');
    miniBtn.className = 'theme-mini-btn';
    miniBtn.style.background = sw.accent;
    miniCard.append(miniLine, miniBtn);
    miniBody.appendChild(miniCard);
    swatchRow.append(miniSidebar, miniBody);

    const info = document.createElement('div');
    info.className = 'theme-preset-info';
    const title = document.createElement('strong');
    title.textContent = preset.name;
    const sub = document.createElement('span');
    sub.textContent = preset.desc;
    info.append(title, sub);

    btn.append(swatchRow, info);
    grid.appendChild(btn);
  });
}

function renderCustomThemesList(resolved) {
  const listEl = document.getElementById('theme-custom-list');
  if (!listEl) return;
  const items = Array.isArray(config.customThemes) ? config.customThemes : [];
  listEl.innerHTML = '';

  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '0';
    empty.textContent = 'No custom themes saved yet. Tweak colors, typography, or layout styles above, then save as a custom theme.';
    listEl.appendChild(empty);
    return;
  }

  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'theme-custom-row';
    const itemPalette = resolveThemePalette(item.settings).palette;

    const swWrap = document.createElement('span');
    swWrap.className = 'theme-custom-swatches';
    [itemPalette.bg, itemPalette.sidebar, itemPalette.accent].forEach(c => {
      const dot = document.createElement('span');
      dot.style.background = c;
      swWrap.appendChild(dot);
    });

    const meta = document.createElement('div');
    meta.className = 'theme-custom-meta';
    if (themeEditingCustomId === item.id) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'theme-rename-input';
      inp.value = item.name;
      inp.maxLength = 40;
      inp.onkeydown = (ev) => {
        if (ev.key === 'Enter') commitRenameCustomTheme(item.id, inp.value);
        else if (ev.key === 'Escape') { themeEditingCustomId = null; renderCustomThemesList(resolved); }
      };
      const saveRenameBtn = document.createElement('button');
      saveRenameBtn.type = 'button';
      saveRenameBtn.className = 'btn-primary theme-mini-action';
      saveRenameBtn.textContent = 'Save';
      saveRenameBtn.onclick = () => commitRenameCustomTheme(item.id, inp.value);
      meta.append(inp, saveRenameBtn);
      setTimeout(() => { inp.focus(); inp.select(); }, 20);
    } else {
      const nameEl = document.createElement('strong');
      nameEl.textContent = item.name;
      const subEl = document.createElement('span');
      const st = normalizeThemeSettings(item.settings);
      const pObj = getStudioThemePreset(st.presetId);
      subEl.textContent = `${pObj ? pObj.name : 'Custom'} · ${st.colorMode} · ${st.buttonStyle}`;
      meta.append(nameEl, subEl);
    }

    const actions = document.createElement('div');
    actions.className = 'theme-custom-actions';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'layout-order-btn';
    applyBtn.textContent = 'Apply';
    applyBtn.onclick = () => applySavedCustomTheme(item.id);

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'layout-order-btn';
    renameBtn.textContent = 'Rename';
    renameBtn.onclick = () => {
      themeEditingCustomId = themeEditingCustomId === item.id ? null : item.id;
      renderCustomThemesList(resolveThemePalette(ensureThemeConfigState()));
    };

    const dupBtn = document.createElement('button');
    dupBtn.type = 'button';
    dupBtn.className = 'layout-order-btn';
    dupBtn.textContent = 'Duplicate';
    dupBtn.onclick = () => duplicateCustomTheme(item.id);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'layout-order-btn' + (themeDeleteArmedId === item.id ? ' is-armed-danger' : '');
    delBtn.textContent = themeDeleteArmedId === item.id ? 'Confirm?' : 'Delete';
    delBtn.onclick = () => deleteCustomTheme(item.id);

    actions.append(applyBtn, renameBtn, dupBtn, delBtn);
    card.append(swWrap, meta, actions);
    listEl.appendChild(card);
  });
}

function syncThemeStudioUI(resolved) {
  const r = resolved || resolveThemePalette(ensureThemeConfigState());
  const s = r.settings;
  const pal = r.palette;

  const badge = document.getElementById('theme-active-summary');
  if (badge) {
    badge.textContent = `${r.presetName} · ${r.effectiveMode === 'dark' ? 'Dark' : 'Light'} (${s.colorMode === 'system' ? 'Auto System' : 'Manual'})`;
  }

  document.querySelectorAll('#theme-studio-panel [data-theme-opt]').forEach(btn => {
    const key = btn.getAttribute('data-theme-opt');
    const val = btn.getAttribute('data-theme-val');
    const active = s[key] === val;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  const accentPick = document.getElementById('theme-custom-accent');
  const accentHex = document.getElementById('theme-custom-accent-hex');
  if (accentPick) accentPick.value = s.customAccent || pal.accent;
  if (accentHex) accentHex.textContent = s.customAccent ? s.customAccent : `Auto (${pal.accent})`;

  const bgPick = document.getElementById('theme-custom-bg');
  const bgHex = document.getElementById('theme-custom-bg-hex');
  if (bgPick) bgPick.value = s.customBg || pal.bg;
  if (bgHex) bgHex.textContent = s.customBg ? s.customBg : `Auto (${pal.bg})`;

  const sbPick = document.getElementById('theme-custom-sidebar');
  const sbHex = document.getElementById('theme-custom-sidebar-hex');
  if (sbPick) sbPick.value = s.customSidebar || pal.sidebar;
  if (sbHex) sbHex.textContent = s.customSidebar ? s.customSidebar : `Auto (${pal.sidebar})`;

  const fontSel = document.getElementById('theme-font-combo');
  if (fontSel) fontSel.value = s.fontCombo;

  const contrastBadge = document.getElementById('theme-contrast-badge');
  if (contrastBadge) {
    const cText = r.contrastOnSurface.toFixed(1);
    const cBtn = r.contrastOnAccent.toFixed(1);
    const pass = r.contrastOnSurface >= 4.5 && r.contrastOnAccent >= 4.5;
    contrastBadge.className = 'theme-contrast-badge ' + (pass ? 'is-pass' : 'is-warn');
    contrastBadge.textContent = pass
      ? `WCAG Contrast OK · Text ${cText}:1 · Buttons ${cBtn}:1`
      : `Low Contrast Check · Text ${cText}:1 · Buttons ${cBtn}:1`;
  }

  renderThemePresetCards(r);
  renderCustomThemesList(r);
}

function renderThemeStudio() {
  const fontSel = document.getElementById('theme-font-combo');
  if (fontSel && !fontSel.options.length) {
    const defOpt = document.createElement('option');
    defOpt.value = 'preset';
    defOpt.textContent = 'Follow Preset Pairing';
    fontSel.appendChild(defOpt);
    Object.keys(THEME_FONT_COMBOS).forEach(k => {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = THEME_FONT_COMBOS[k].label;
      fontSel.appendChild(opt);
    });
  }
  const resolved = resolveThemePalette(ensureThemeConfigState());
  syncThemeStudioUI(resolved);
}

function selectStudioPreset(presetId) {
  const s = ensureThemeConfigState();
  const preset = getStudioThemePreset(presetId);
  s.presetId = preset ? preset.id : presetId;
  if (preset && s.colorMode !== 'system') {
    s.colorMode = preset.defaultMode || 'light';
  }
  // Clear manual color overrides when picking a new curated preset so the preset shines faithfully
  s.customAccent = '';
  s.customBg = '';
  s.customSidebar = '';
  applyThemeAndSyncUI({ persist: true });
}

function setThemeOption(key, value) {
  const s = ensureThemeConfigState();
  s[key] = value;
  applyThemeAndSyncUI({ persist: true });
}

function setThemeCustomColor(field, hexValue) {
  const s = ensureThemeConfigState();
  s[field] = hexValue ? themeNormalizeHex(hexValue, '') : '';
  applyThemeAndSyncUI({ persist: true });
}

function clearThemeCustomColor(field) {
  setThemeCustomColor(field, '');
}

function saveCurrentAsCustomTheme() {
  const s = ensureThemeConfigState();
  const input = document.getElementById('theme-custom-name-input');
  const rawName = input ? input.value.trim() : '';
  const preset = getStudioThemePreset(s.presetId);
  const name = rawName || `${preset ? preset.name : 'Studio'} Custom ${(config.customThemes.length || 0) + 1}`;
  const entry = {
    id: 'ctheme_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name,
    updatedAt: Date.now(),
    settings: Object.assign({}, s)
  };
  config.customThemes.unshift(entry);
  if (input) input.value = '';
  if (typeof saveConfig === 'function') saveConfig();
  syncThemeStudioUI();
  if (typeof showToast === 'function') showToast(`Saved custom theme "${name}".`);
}

function applySavedCustomTheme(id) {
  const item = (config.customThemes || []).find(t => t.id === id);
  if (!item) return;
  config.themeSettings = normalizeThemeSettings(item.settings);
  applyThemeAndSyncUI({ persist: true });
  if (typeof showToast === 'function') showToast(`Applied "${item.name}".`);
}

function commitRenameCustomTheme(id, nextName) {
  const item = (config.customThemes || []).find(t => t.id === id);
  const clean = (nextName || '').trim();
  themeEditingCustomId = null;
  if (item && clean) {
    item.name = clean;
    item.updatedAt = Date.now();
    if (typeof saveConfig === 'function') saveConfig();
    if (typeof showToast === 'function') showToast(`Renamed theme to "${clean}".`);
  }
  syncThemeStudioUI();
}

function duplicateCustomTheme(id) {
  const item = (config.customThemes || []).find(t => t.id === id);
  if (!item) return;
  const copy = {
    id: 'ctheme_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    name: item.name + ' Copy',
    updatedAt: Date.now(),
    settings: Object.assign({}, item.settings)
  };
  config.customThemes.unshift(copy);
  if (typeof saveConfig === 'function') saveConfig();
  syncThemeStudioUI();
  if (typeof showToast === 'function') showToast(`Duplicated "${item.name}".`);
}

function deleteCustomTheme(id) {
  if (themeDeleteArmedId !== id) {
    themeDeleteArmedId = id;
    syncThemeStudioUI();
    setTimeout(() => {
      if (themeDeleteArmedId === id) {
        themeDeleteArmedId = null;
        syncThemeStudioUI();
      }
    }, 3200);
    return;
  }
  themeDeleteArmedId = null;
  config.customThemes = (config.customThemes || []).filter(t => t.id !== id);
  if (typeof saveConfig === 'function') saveConfig();
  syncThemeStudioUI();
  if (typeof showToast === 'function') showToast('Custom theme deleted.');
}

function resetThemeToDefault() {
  config.themeSettings = Object.assign({}, DEFAULT_THEME_SETTINGS);
  config.themePreset = DEFAULT_THEME_SETTINGS.presetId;
  applyThemeAndSyncUI({ persist: true });
  if (typeof showToast === 'function') showToast('Theme reset to Editorial Luxury default.');
}
