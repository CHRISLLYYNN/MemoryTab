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
  },
  wonderland: {
    label: 'Pastel Wonderland (Comfortaa + Space Grotesk)',
    serif: "'Comfortaa', 'Fredoka', sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  cartoon: {
    label: 'Cartoon Doodle (Baloo 2 + Caveat)',
    serif: "'Baloo 2', 'Fredoka', sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Caveat', 'Courier Prime', cursive"
  },
  kawaii: {
    label: 'Kawaii Party (Fredoka + Comfortaa)',
    serif: "'Fredoka', 'Comfortaa', sans-serif",
    sans: "'Comfortaa', 'Space Grotesk', sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  adventure: {
    label: 'Little Adventure (Fredoka + Space Grotesk)',
    serif: "'Fredoka', 'Space Grotesk', sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  storybook: {
    label: 'Storybook Classic (Playfair + Caveat)',
    serif: "'Playfair Display', Georgia, serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Caveat', 'Courier Prime', cursive"
  },
  retro_cartoon: {
    label: 'Retro Cartoon (Righteous + Space Grotesk)',
    serif: "'Righteous', 'Baloo 2', sans-serif",
    sans: "'Space Grotesk', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Courier Prime', SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  },
  fairytale: {
    label: 'Princess & Fairytale (Cinzel + Dancing Script)',
    serif: "'Cinzel', Georgia, serif",
    sans: "'Montserrat', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'Dancing Script', cursive"
  },
  unicorn: {
    label: 'Rainbow & Unicorn (Pacifico + Fredoka)',
    serif: "'Pacifico', 'Fredoka', cursive",
    sans: "'Fredoka', 'Space Grotesk', sans-serif",
    mono: "'Comfortaa', sans-serif"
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

const WELCOME_PARTY_PRESETS = [
  {
    id: 'pastel_wonderland',
    name: 'Pastel Wonderland',
    desc: 'Dreamy lavender clouds, blush & soft sparkle',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'wonderland',
    ctaDefaults: { style: 'gradient', anim: 'pulse', font: 'comfortaa' },
    light: {
      bg: '#FBF5FF', surface: '#FFFFFF', subtle: '#F3E8FF', sidebar: '#EFE2FC',
      accent: '#B85CE6', accentAlt: '#FF8FAB', text: '#3B2854', sub: '#5C437A', muted: '#7C6799',
      border: '#E6D4FA', borderLight: '#F2E7FE', inputBg: '#FDFBFF', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 15% 12%, #FFE5F1 0%, transparent 45%), radial-gradient(circle at 86% 18%, #E0F2FE 0%, transparent 45%), linear-gradient(155deg, #FBF5FF 0%, #FFF2F8 52%, #EEF7FF 100%)'
    },
    dark: {
      bg: '#1C1427', surface: '#261C34', subtle: '#322544', sidebar: '#150F1E',
      accent: '#DF9BFF', accentAlt: '#FF9EBB', text: '#FAF5FF', sub: '#DECFF2', muted: '#B59ED1',
      border: '#44335C', borderLight: '#36284A', inputBg: '#20182C', onAccent: '#1C1427',
      bgImage: 'radial-gradient(circle at 15% 15%, rgba(255,143,171,0.16) 0%, transparent 45%), linear-gradient(155deg, #1C1427 0%, #221730 55%, #171D30 100%)'
    }
  },
  {
    id: 'cartoon_doodle',
    name: 'Cartoon Doodle',
    desc: 'Sketchbook paper, bold ink & comic doodles',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'cartoon',
    ctaDefaults: { style: 'doodle', anim: 'bounce', font: 'baloo' },
    light: {
      bg: '#FFFDF5', surface: '#FFFFFF', subtle: '#FEF3C7', sidebar: '#FDECC8',
      accent: '#CF2B15', accentAlt: '#2563EB', text: '#1E1B18', sub: '#453F37', muted: '#6B655D',
      border: '#28231F', borderLight: '#E5DEC9', inputBg: '#FFFDF9', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(#D8CFB8 1.4px, transparent 1.4px)',
      bgSize: '22px 22px'
    },
    dark: {
      bg: '#191714', surface: '#24211D', subtle: '#302B24', sidebar: '#12100E',
      accent: '#FF6B57', accentAlt: '#60A5FA', text: '#FFFDF5', sub: '#DED6C8', muted: '#B0A696',
      border: '#575046', borderLight: '#3D3730', inputBg: '#1F1C18', onAccent: '#191714',
      bgImage: 'radial-gradient(rgba(255,253,245,0.12) 1.3px, transparent 1.3px)',
      bgSize: '22px 22px'
    }
  },
  {
    id: 'kawaii_party',
    name: 'Kawaii Party',
    desc: 'Strawberry pink, mint cream & cheerful charms',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'kawaii',
    ctaDefaults: { style: 'sticker', anim: 'bounce', font: 'fredoka' },
    light: {
      bg: '#FFF2F7', surface: '#FFFFFF', subtle: '#FFE0EC', sidebar: '#FFD6E6',
      accent: '#E6407E', accentAlt: '#4CC3AE', text: '#4A2033', sub: '#6E3951', muted: '#936377',
      border: '#F7C5D8', borderLight: '#FCE1EC', inputBg: '#FFF9FB', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 85% 12%, #D7F7EE 0%, transparent 40%), linear-gradient(155deg, #FFF2F7 0%, #FFE4F0 58%, #F2FCFA 100%)'
    },
    dark: {
      bg: '#24131C', surface: '#311B27', subtle: '#402333', sidebar: '#1B0E15',
      accent: '#FF85B3', accentAlt: '#6FE3CE', text: '#FFF5F9', sub: '#EAC8D7', muted: '#C294A8',
      border: '#573145', borderLight: '#452636', inputBg: '#2A1721', onAccent: '#24131C',
      bgImage: 'radial-gradient(circle at 85% 12%, rgba(111,227,206,0.14) 0%, transparent 42%), linear-gradient(155deg, #24131C 0%, #2C1622 60%, #1B2428 100%)'
    }
  },
  {
    id: 'little_adventure',
    name: 'Little Adventure',
    desc: 'Sky-trail sage, honey gold & explorer bunting',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'adventure',
    ctaDefaults: { style: 'pill', anim: 'pulse', font: 'fredoka' },
    light: {
      bg: '#F4F8F2', surface: '#FFFFFF', subtle: '#E4EFE2', sidebar: '#DDEBD9',
      accent: '#2A7255', accentAlt: '#E08D35', text: '#1F3329', sub: '#3E574A', muted: '#5E7568',
      border: '#C8DBC7', borderLight: '#E1ECE0', inputBg: '#FAFDF9', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 12% 14%, #E3F2FD 0%, transparent 45%), linear-gradient(160deg, #F4F8F2 0%, #EDF4EC 55%, #FDF6E8 100%)'
    },
    dark: {
      bg: '#121D17', surface: '#1B2A22', subtle: '#24372D', sidebar: '#0D1511',
      accent: '#6CD4A4', accentAlt: '#F3AD5C', text: '#F0F7F2', sub: '#C4D9CB', muted: '#8CA897',
      border: '#334D3F', borderLight: '#283D32', inputBg: '#16231C', onAccent: '#121D17',
      bgImage: 'linear-gradient(160deg, #121D17 0%, #16241E 60%, #1E2016 100%)'
    }
  },
  {
    id: 'storybook',
    name: 'Storybook',
    desc: 'Illustrated cream pages, forest teal & warm ochre',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'storybook',
    ctaDefaults: { style: 'doodle', anim: 'glow', font: 'playfair' },
    light: {
      bg: '#FBF5E9', surface: '#FFFDF8', subtle: '#F1E6D2', sidebar: '#EDE0CA',
      accent: '#35665B', accentAlt: '#C97A3E', text: '#2D241C', sub: '#524436', muted: '#756555',
      border: '#DFCEB4', borderLight: '#EDE1CE', inputBg: '#FFFDF9', onAccent: '#FFFDF8',
      bgImage: 'linear-gradient(160deg, #FBF5E9 0%, #F4EBD7 55%, #EFE4CE 100%)'
    },
    dark: {
      bg: '#191612', surface: '#24201A', subtle: '#302A22', sidebar: '#13110E',
      accent: '#7EC4B3', accentAlt: '#E69F67', text: '#FBF5E9', sub: '#D8CEBE', muted: '#A89B89',
      border: '#443C31', borderLight: '#352E26', inputBg: '#1E1A16', onAccent: '#191612',
      bgImage: 'linear-gradient(160deg, #191612 0%, #201C16 60%, #181F1D 100%)'
    }
  },
  {
    id: 'retro_cartoon',
    name: 'Retro Cartoon',
    desc: 'Vintage animation cream, tangerine & ink navy',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'retro_cartoon',
    ctaDefaults: { style: 'sticker', anim: 'pulse', font: 'righteous' },
    light: {
      bg: '#FDF3DB', surface: '#FFFBF0', subtle: '#F9E2B6', sidebar: '#F6DBA6',
      accent: '#BF3718', accentAlt: '#234078', text: '#231E18', sub: '#493F33', muted: '#706251',
      border: '#2B241D', borderLight: '#E8D5AF', inputBg: '#FFFDF6', onAccent: '#FFFBF0',
      bgImage: 'radial-gradient(rgba(217,72,38,0.09) 1.5px, transparent 1.5px)',
      bgSize: '18px 18px'
    },
    dark: {
      bg: '#1B1712', surface: '#262018', subtle: '#332B20', sidebar: '#14110D',
      accent: '#FF7D59', accentAlt: '#82A9FF', text: '#FDF3DB', sub: '#DDD0B4', muted: '#AE9F82',
      border: '#5A4D3B', borderLight: '#3E3529', inputBg: '#201B14', onAccent: '#1B1712',
      bgImage: 'radial-gradient(rgba(253,243,219,0.09) 1.4px, transparent 1.4px)',
      bgSize: '18px 18px'
    }
  },
  {
    id: 'princess_fairytale',
    name: 'Princess & Fairytale',
    desc: 'Rose-petal mist, royal plum & champagne gold',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'fairytale',
    ctaDefaults: { style: 'gradient', anim: 'glow', font: 'dancing' },
    light: {
      bg: '#FDF3F7', surface: '#FFFDFD', subtle: '#F8E1EB', sidebar: '#F4D8E5',
      accent: '#9D3B6C', accentAlt: '#C99A49', text: '#3E1F31', sub: '#623951', muted: '#855E74',
      border: '#E9C7D8', borderLight: '#F4DDE8', inputBg: '#FFFAFC', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 20% 10%, #FFF7DC 0%, transparent 45%), linear-gradient(155deg, #FDF3F7 0%, #FBE6EF 55%, #F8ECF7 100%)'
    },
    dark: {
      bg: '#1E1219', surface: '#2A1923', subtle: '#37212E', sidebar: '#160D12',
      accent: '#EC8FBC', accentAlt: '#E7C178', text: '#FDF3F7', sub: '#DFC4D2', muted: '#B391A4',
      border: '#4D2F40', borderLight: '#3C2432', inputBg: '#23151D', onAccent: '#1E1219',
      bgImage: 'radial-gradient(circle at 20% 12%, rgba(231,193,120,0.14) 0%, transparent 45%), linear-gradient(155deg, #1E1219 0%, #281622 60%, #1F1729 100%)'
    }
  },
  {
    id: 'dinosaur_party',
    name: 'Dinosaur Party',
    desc: 'Prehistoric fern green, terracotta & sunlit meadow',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'cartoon',
    ctaDefaults: { style: 'sticker', anim: 'bounce', font: 'baloo' },
    light: {
      bg: '#F1F6EC', surface: '#FCFDF9', subtle: '#DFECDA', sidebar: '#D5E5CE',
      accent: '#346B40', accentAlt: '#D66B2F', text: '#1F2E22', sub: '#3E5342', muted: '#5C705F',
      border: '#C4D8C1', borderLight: '#DCE9D9', inputBg: '#F9FCF6', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 88% 15%, #FDE8D4 0%, transparent 42%), linear-gradient(160deg, #F1F6EC 0%, #E6F0DF 55%, #F5F2E4 100%)'
    },
    dark: {
      bg: '#111A13', surface: '#1A271D', subtle: '#233427', sidebar: '#0C130E',
      accent: '#7BD18B', accentAlt: '#F2975E', text: '#EEF5EC', sub: '#C2D5C1', muted: '#8EA690',
      border: '#314736', borderLight: '#253729', inputBg: '#152018', onAccent: '#111A13',
      bgImage: 'radial-gradient(circle at 85% 15%, rgba(242,151,94,0.14) 0%, transparent 42%), linear-gradient(160deg, #111A13 0%, #18251B 60%, #1D1E14 100%)'
    }
  },
  {
    id: 'space_explorer',
    name: 'Space Explorer',
    desc: 'Deep cosmos nebula, starlight cyan & solar gold',
    group: 'Welcome & Party',
    defaultMode: 'dark',
    fontCombo: 'retro_cartoon',
    ctaDefaults: { style: 'neon', anim: 'glow', font: 'righteous' },
    light: {
      bg: '#EEF3FF', surface: '#FFFFFF', subtle: '#DFE8FD', sidebar: '#D6E2FC',
      accent: '#2845B8', accentAlt: '#D97706', text: '#141D42', sub: '#344173', muted: '#596799',
      border: '#C3D1F5', borderLight: '#DCE4FA', inputBg: '#F7F9FF', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 82% 14%, #FEF3C7 0%, transparent 40%), linear-gradient(160deg, #EEF3FF 0%, #E1EBFF 60%, #EFE8FF 100%)'
    },
    dark: {
      bg: '#0D1326', surface: '#161E3A', subtle: '#1F2A4D', sidebar: '#090E1C',
      accent: '#4CC9F0', accentAlt: '#FFD166', text: '#F1F5FF', sub: '#CBD6F5', muted: '#9EADD4',
      border: '#2F3E6E', borderLight: '#243056', inputBg: '#121933', onAccent: '#0B1120',
      bgImage: 'radial-gradient(circle at 18% 18%, rgba(124,77,255,0.26) 0%, transparent 45%), radial-gradient(circle at 84% 20%, rgba(76,201,240,0.18) 0%, transparent 42%), linear-gradient(160deg, #0D1326 0%, #111834 55%, #1A1438 100%)'
    }
  },
  {
    id: 'under_the_sea',
    name: 'Under the Sea',
    desc: 'Sunlit seafoam aqua, ocean teal & coral reef',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'kawaii',
    ctaDefaults: { style: 'gradient', anim: 'pulse', font: 'fredoka' },
    light: {
      bg: '#ECF9FB', surface: '#FFFFFF', subtle: '#D7F1F5', sidebar: '#CBEBF0',
      accent: '#0F7487', accentAlt: '#E66A5A', text: '#12343D', sub: '#2F5B66', muted: '#517882',
      border: '#BCE2EA', borderLight: '#D8EFF4', inputBg: '#F6FCFD', onAccent: '#FFFFFF',
      bgImage: 'radial-gradient(circle at 16% 18%, #FFEAE5 0%, transparent 40%), linear-gradient(165deg, #ECF9FB 0%, #D9F2F7 55%, #E4F5EE 100%)'
    },
    dark: {
      bg: '#0C1E24', surface: '#132B33', subtle: '#1A3944', sidebar: '#08161B',
      accent: '#5ED3E6', accentAlt: '#FF8D7D', text: '#EBF9FC', sub: '#BBDCE3', muted: '#85B2BC',
      border: '#264E5C', borderLight: '#1E3F4A', inputBg: '#10242B', onAccent: '#0C1E24',
      bgImage: 'radial-gradient(circle at 80% 18%, rgba(255,141,125,0.14) 0%, transparent 42%), linear-gradient(165deg, #0C1E24 0%, #102A34 55%, #0F2626 100%)'
    }
  },
  {
    id: 'safari_animals',
    name: 'Safari Animals',
    desc: 'Savanna cream, burnt sienna & wild foliage',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'adventure',
    ctaDefaults: { style: 'pill', anim: 'pulse', font: 'fredoka' },
    light: {
      bg: '#FAF3E4', surface: '#FFFDF7', subtle: '#EFE2C8', sidebar: '#E8D9BA',
      accent: '#7B4E23', accentAlt: '#4C7A47', text: '#2F2316', sub: '#52402C', muted: '#75614C',
      border: '#D9C6A3', borderLight: '#EAE0CA', inputBg: '#FEFBF4', onAccent: '#FFFDF7',
      bgImage: 'radial-gradient(circle at 84% 12%, #E5EFE0 0%, transparent 42%), linear-gradient(160deg, #FAF3E4 0%, #F2E6CE 58%, #EAEFD9 100%)'
    },
    dark: {
      bg: '#1A150E', surface: '#251E14', subtle: '#32291C', sidebar: '#130F0A',
      accent: '#DDA15E', accentAlt: '#82B87A', text: '#FAF3E4', sub: '#D9CCB5', muted: '#A8977D',
      border: '#473A28', borderLight: '#362C1E', inputBg: '#1F1910', onAccent: '#1A150E',
      bgImage: 'linear-gradient(160deg, #1A150E 0%, #241C12 60%, #182016 100%)'
    }
  },
  {
    id: 'rainbow_unicorn',
    name: 'Rainbow & Unicorn',
    desc: 'Iridescent rainbow wash, violet & star magic',
    group: 'Welcome & Party',
    defaultMode: 'light',
    fontCombo: 'unicorn',
    ctaDefaults: { style: 'gradient', anim: 'bounce', font: 'pacifico' },
    light: {
      bg: '#F9F4FF', surface: '#FFFFFF', subtle: '#F1E6FF', sidebar: '#EADCFB',
      accent: '#7E3AF2', accentAlt: '#EC4899', text: '#2E1C4A', sub: '#513778', muted: '#715B91',
      border: '#E1D0FA', borderLight: '#EFE5FD', inputBg: '#FCF9FF', onAccent: '#FFFFFF',
      bgImage: 'linear-gradient(135deg, #FFE4F1 0%, #FFF7D6 34%, #E1FAEE 68%, #E6E8FF 100%)'
    },
    dark: {
      bg: '#181226', surface: '#221A34', subtle: '#2D2245', sidebar: '#120D1D',
      accent: '#C084FC', accentAlt: '#F472B6', text: '#FAF5FF', sub: '#D8CAEE', muted: '#A996C7',
      border: '#3F3161', borderLight: '#31264B', inputBg: '#1C152B', onAccent: '#181226',
      bgImage: 'radial-gradient(circle at 18% 16%, rgba(244,114,182,0.18) 0%, transparent 44%), radial-gradient(circle at 82% 20%, rgba(96,165,250,0.18) 0%, transparent 44%), linear-gradient(155deg, #181226 0%, #201733 55%, #161F33 100%)'
    }
  }
];

const ALL_STUDIO_PRESETS = STUDIO_THEME_PRESETS.concat(WELCOME_PARTY_PRESETS);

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
  return ALL_STUDIO_PRESETS.find(p => p.id === key) || null;
}

function isWelcomePartyPreset(id) {
  return WELCOME_PARTY_PRESETS.some(p => p.id === id);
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

/* ---------- Welcome Screen Celebration Banner & Decorative Illustrations ---------- */

function formatAgeBadge(rawAge) {
  const raw = String(rawAge || '').trim();
  if (!raw) return '';
  if (/^\d+$/.test(raw)) {
    const n = parseInt(raw, 10);
    const mod100 = n % 100;
    let suf = 'TH';
    if (mod100 < 11 || mod100 > 13) {
      if (n % 10 === 1) suf = 'ST';
      else if (n % 10 === 2) suf = 'ND';
      else if (n % 10 === 3) suf = 'RD';
    }
    return `${n}${suf} BIRTHDAY`;
  }
  return raw.toUpperCase();
}

function formatCelebrationBannerText(name, age) {
  const cleanName = String(name || '').trim();
  const ageLabel = formatAgeBadge(age);
  if (cleanName && ageLabel) {
    const possessive = /s$/i.test(cleanName) ? `${cleanName}'` : `${cleanName}'s`;
    return `${possessive} ${ageLabel}`;
  }
  if (cleanName) return `Celebrating ${cleanName}`;
  if (ageLabel) return `${ageLabel} Edition`;
  return '';
}

function buildWelcomeThemeDecorSvg(presetId, pal) {
  const a = pal.accent || '#B85CE6';
  const b = pal.accentAlt || '#FF8FAB';
  const c = pal.border || '#D8D1C5';
  const s = pal.surface || '#FFFFFF';

  const wrap = (leftSvg, rightSvg) => ({ left: leftSvg, right: rightSvg });

  switch (presetId) {
    case 'pastel_wonderland':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M18 70c-9 0-15-6-15-14 0-7 5-13 12-14 3-11 14-18 26-18 11 0 20 6 24 15 8 1 14 7 14 15 0 9-7 16-16 16H18z" fill="${s}" stroke="${a}" stroke-width="2.4"/><path d="M92 22l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${b}"/><circle cx="24" cy="20" r="5" fill="${a}" opacity=".45"/><path d="M68 88c14-12 28-10 38 4" stroke="${b}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="4 5"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M84 36a20 20 0 1 1-22-22 15 15 0 0 0 22 22z" fill="${b}" opacity=".85" stroke="${a}" stroke-width="2"/><path d="M34 52l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${a}"/><path d="M40 90c-10 0-17-6-17-14 0-7 6-13 13-14 4-10 14-16 25-16 12 0 22 8 24 19 6 1 11 6 11 12 0 7-6 13-13 13H40z" fill="${s}" stroke="${b}" stroke-width="2.4"/></svg>`
      );
    case 'cartoon_doodle':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><rect x="14" y="28" width="54" height="40" rx="8" transform="rotate(-8 14 28)" fill="${s}" stroke="${c}" stroke-width="3.2"/><circle cx="43" cy="46" r="11" fill="${b}" opacity=".28" stroke="${c}" stroke-width="2.8"/><rect x="26" y="20" width="18" height="8" rx="3" transform="rotate(-8 26 20)" fill="${a}" stroke="${c}" stroke-width="2.4"/><path d="M82 22l12-10-4 14 14-2-12 10 8 10-14-3-4 13-4-13-13 3 8-11-11-9 13 2z" fill="#FFD166" stroke="${c}" stroke-width="2.2"/><path d="M18 88c14-9 26 8 40-1s24 8 36 0" stroke="${a}" stroke-width="3" stroke-linecap="round"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M52 24c0-10 10-16 22-16h18c13 0 22 8 22 18s-9 18-22 18H80l-14 12 3-12c-10-2-17-10-17-20z" fill="${s}" stroke="${c}" stroke-width="3"/><path d="M77 21c2-4 8-4 10 0 2-4 8-4 10 0 2 5-3 11-10 15-7-4-12-10-10-15z" fill="${a}" stroke="${c}" stroke-width="2"/><path d="M22 68l6 14 14 6-14 6-6 14-6-14-14-6 14-6 6-14z" fill="${b}" stroke="${c}" stroke-width="2.2"/></svg>`
      );
    case 'kawaii_party':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M46 16l8 16 18 3-13 12 3 18-16-8-16 8 3-18-13-12 18-3 8-16z" fill="#FFE08A" stroke="${a}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="40" cy="40" r="2.2" fill="#4A2033"/><circle cx="52" cy="40" r="2.2" fill="#4A2033"/><path d="M43 45c2 2.5 4 2.5 6 0" stroke="#4A2033" stroke-width="2" stroke-linecap="round"/><path d="M84 62c4-7 14-7 18 0 4 8-4 18-18 25-14-7-22-17-18-25 4-7 14-7 18 0z" fill="${b}" stroke="${a}" stroke-width="2.2"/><circle cx="20" cy="82" r="6" fill="${a}" opacity=".35"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M72 28c-14-12-28 2-18 14 10 12 18 0 18 0s8 12 18 0c10-12-4-26-18-14z" fill="${a}" opacity=".88" stroke="${s}" stroke-width="2"/><circle cx="72" cy="34" r="6" fill="${b}" stroke="${s}" stroke-width="2"/><path d="M30 62l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${b}"/><path d="M90 72l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6z" fill="${a}"/></svg>`
      );
    case 'little_adventure':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M12 36l68-20-26 52-14-16-28-16zm68-20L40 52l2 18" fill="${s}" stroke="${a}" stroke-width="2.5" stroke-linejoin="round"/><path d="M16 86c16-10 30-10 46 0s28 10 42 0" stroke="${b}" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/><path d="M92 24l4 8 8 4-8 4-4 8-4-8-8-4 8-4 4-8z" fill="${b}"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M16 20c28 10 56 12 88 2" stroke="${a}" stroke-width="2.4"/><path d="M24 23l8 18 10-14-18-4zm24 5l9 18 10-16-19-2zm24 1l10 17 9-17H72z" fill="${b}" stroke="${a}" stroke-width="1.8"/><circle cx="84" cy="76" r="18" fill="${s}" stroke="${a}" stroke-width="2.5"/><path d="M84 62l5 12 11 2-11 2-5 12-5-12-11-2 11-2 5-12z" fill="${a}"/></svg>`
      );
    case 'storybook':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M18 34c16-6 30-2 42 8 12-10 26-14 42-8v44c-16-6-30-2-42 6-12-8-26-12-42-6V34z" fill="${s}" stroke="${a}" stroke-width="2.6" stroke-linejoin="round"/><path d="M60 42v42" stroke="${a}" stroke-width="2.2"/><path d="M30 48c7-2 14-1 20 3M30 58c7-2 14-1 20 3M70 51c6-4 13-5 20-3M70 61c6-4 13-5 20-3" stroke="${b}" stroke-width="2" stroke-linecap="round"/><path d="M44 18l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6z" fill="${b}"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M82 22a16 16 0 1 0 16 24 12 12 0 0 1-16-24z" fill="${b}" opacity=".9"/><path d="M24 88c14-18 34-34 62-42" stroke="${a}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="44" cy="64" rx="10" ry="5" transform="rotate(-35 44 64)" fill="${a}" opacity=".8"/><ellipse cx="64" cy="52" rx="10" ry="5" transform="rotate(-25 64 52)" fill="${b}" opacity=".85"/><ellipse cx="56" cy="76" rx="10" ry="5" transform="rotate(20 56 76)" fill="${a}" opacity=".65"/></svg>`
      );
    case 'retro_cartoon':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M46 12l7 20 21-6-13 17 17 13-21 4 4 21-15-15-15 15 4-21-21-4 17-13-13-17 21 6 7-20z" fill="#FBBF24" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="46" cy="44" r="10" fill="${s}" stroke="${c}" stroke-width="2.2"/><path d="M86 68l5 12 12 5-12 5-5 12-5-12-12-5 12-5 5-12z" fill="${a}" stroke="${c}" stroke-width="2"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><circle cx="72" cy="46" r="28" fill="${s}" stroke="${c}" stroke-width="3"/><circle cx="72" cy="46" r="7" fill="${a}" stroke="${c}" stroke-width="2"/><circle cx="72" cy="28" r="5" fill="${b}"/><circle cx="72" cy="64" r="5" fill="${b}"/><circle cx="54" cy="46" r="5" fill="${b}"/><circle cx="90" cy="46" r="5" fill="${b}"/><path d="M22 76c14-12 22 6 34-4" stroke="${a}" stroke-width="3" stroke-linecap="round"/></svg>`
      );
    case 'princess_fairytale':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M22 68L14 34l24 16 14-26 14 26 24-16-8 34H22z" fill="#FDE68A" stroke="${a}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="52" cy="20" r="4" fill="${b}"/><circle cx="14" cy="30" r="3.5" fill="${a}"/><circle cx="90" cy="30" r="3.5" fill="${a}"/><path d="M24 76h56" stroke="${b}" stroke-width="3" stroke-linecap="round"/><path d="M90 66l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${a}"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M34 84L84 26" stroke="${b}" stroke-width="3" stroke-linecap="round"/><path d="M84 14l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2 5-10z" fill="#FDE68A" stroke="${a}" stroke-width="2.2"/><path d="M38 42l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${a}" opacity=".85"/><circle cx="64" cy="78" r="5" fill="${b}" opacity=".6"/></svg>`
      );
    case 'dinosaur_party':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M22 86V56c0-18 12-30 26-30 8 0 14 5 14 13v20c14 0 28 8 32 22v5H78v-9H62v9H46v-9H34v9H22z" fill="${a}" opacity=".9" stroke="${b}" stroke-width="2"/><circle cx="42" cy="37" r="2.6" fill="${s}"/><circle cx="52" cy="54" r="4" fill="${b}" opacity=".75"/><circle cx="66" cy="64" r="5" fill="${b}" opacity=".75"/><path d="M84 24c8 8 10 20 2 30-10-4-16-14-14-24l12-6z" fill="${b}" opacity=".8"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M62 88c0-26 14-48 36-58-4 24-12 42-36 58z" fill="${a}" opacity=".85"/><path d="M58 84c-14-18-30-26-44-24 6 16 20 24 44 24z" fill="${b}" opacity=".8"/><circle cx="44" cy="32" r="5" fill="${a}" opacity=".75"/><circle cx="34" cy="24" r="2.4" fill="${a}"/><circle cx="43" cy="20" r="2.4" fill="${a}"/><circle cx="52" cy="23" r="2.4" fill="${a}"/></svg>`
      );
    case 'space_explorer':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><circle cx="56" cy="52" r="22" fill="${b}" opacity=".92"/><ellipse cx="56" cy="52" rx="40" ry="11" transform="rotate(-22 56 52)" stroke="${a}" stroke-width="3.2" fill="none"/><path d="M22 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="#FFFFFF"/><circle cx="96" cy="82" r="3" fill="${a}"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M74 16c12 10 18 28 14 48l-14 6-14-6c-4-20 2-38 14-48z" fill="${s}" stroke="${a}" stroke-width="2.6"/><circle cx="74" cy="40" r="7" fill="${a}"/><path d="M60 54l-12 14 12-2v-12zm28 0l12 14-12-2v-12z" fill="${b}"/><path d="M68 74l6 14 6-14h-12z" fill="${b}"/><path d="M26 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${b}"/></svg>`
      );
    case 'under_the_sea':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M36 86V48c0-10-12-14-14-24M36 62c12-4 18-16 14-28M36 72c-12-4-16-14-12-22" stroke="${b}" stroke-width="4.5" stroke-linecap="round"/><circle cx="74" cy="36" r="8" stroke="${a}" stroke-width="2.4" fill="${s}" opacity=".75"/><circle cx="90" cy="22" r="5" stroke="${a}" stroke-width="2.2" fill="${s}" opacity=".75"/><circle cx="88" cy="54" r="4" fill="${a}" opacity=".5"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M76 26l6 15 16 2-12 11 3 16-13-8-13 8 3-16-12-11 16-2 6-15z" fill="${b}" stroke="${a}" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 84c14-10 26-10 40 0s26 10 42 0" stroke="${a}" stroke-width="2.8" stroke-linecap="round"/><circle cx="34" cy="30" r="6" stroke="${a}" stroke-width="2.2" fill="${s}"/></svg>`
      );
    case 'safari_animals':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><circle cx="44" cy="44" r="18" fill="#FBBF24" opacity=".88" stroke="${a}" stroke-width="2.2"/><path d="M44 14v8M44 66v8M14 44h8M66 44h8M23 23l6 6M59 59l6 6M65 23l-6 6M29 59l-6 6" stroke="${a}" stroke-width="2.4" stroke-linecap="round"/><path d="M22 90c14-10 34-10 52 0" stroke="${b}" stroke-width="3" stroke-linecap="round"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M62 88c2-24 14-44 38-54-6 22-16 40-38 54z" fill="${b}" opacity=".85"/><ellipse cx="44" cy="44" rx="8" ry="10" fill="${a}" opacity=".82"/><circle cx="32" cy="28" r="4" fill="${a}" opacity=".82"/><circle cx="44" cy="24" r="4" fill="${a}" opacity=".82"/><circle cx="56" cy="28" r="4" fill="${a}" opacity=".82"/></svg>`
      );
    case 'rainbow_unicorn':
      return wrap(
        `<svg viewBox="0 0 120 110" fill="none"><path d="M18 72a36 36 0 0 1 72 0" stroke="#F472B6" stroke-width="7" stroke-linecap="round"/><path d="M26 72a28 28 0 0 1 56 0" stroke="#FBBF24" stroke-width="7" stroke-linecap="round"/><path d="M34 72a20 20 0 0 1 40 0" stroke="#34D399" stroke-width="7" stroke-linecap="round"/><path d="M42 72a12 12 0 0 1 24 0" stroke="#60A5FA" stroke-width="7" stroke-linecap="round"/><circle cx="20" cy="74" r="10" fill="${s}" stroke="${a}" stroke-width="2"/><circle cx="88" cy="74" r="10" fill="${s}" stroke="${a}" stroke-width="2"/></svg>`,
        `<svg viewBox="0 0 120 110" fill="none"><path d="M78 18l12 38-24-6 12-32z" fill="#FDE68A" stroke="${a}" stroke-width="2.4" stroke-linejoin="round"/><path d="M71 36l13 5M68 45l17 6" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><path d="M34 32l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${b}"/><path d="M44 74l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${a}"/></svg>`
      );
    default:
      return null;
  }
}

const WELCOME_SCENE_MAP = {
  // Editorial Luxury
  editorial_luxury: 'editorial-luxury',
  seoul_minimal: 'editorial-luxury',
  botanical: 'editorial-luxury',
  memorytab: 'editorial-luxury',
  minimalWhite: 'editorial-luxury',
  minimalSand: 'editorial-luxury',
  minimalSage: 'editorial-luxury',

  // Children's Birthday
  pastel_wonderland: 'childrens-birthday',
  cartoon_doodle: 'childrens-birthday',
  kawaii_party: 'childrens-birthday',
  little_adventure: 'childrens-birthday',
  storybook: 'childrens-birthday',
  retro_cartoon: 'childrens-birthday',
  princess_fairytale: 'childrens-birthday',
  dinosaur_party: 'childrens-birthday',
  space_explorer: 'childrens-birthday',
  under_the_sea: 'childrens-birthday',
  safari_animals: 'childrens-birthday',
  rainbow_unicorn: 'childrens-birthday',
  doodle: 'childrens-birthday',

  // Retro Film
  analog_archive: 'retro-film',
  vintage: 'retro-film',
  retro: 'retro-film',

  // Y2K
  cyber: 'y2k',
  moonlight: 'y2k',
  midnight: 'y2k',
  cottonCandy: 'y2k',
  lavender: 'y2k',

  // Wedding
  rose: 'wedding',
  sakura: 'wedding',
  soft_studio: 'wedding',
  peach: 'wedding',

  // Scrapbook
  matcha: 'scrapbook',
  ocean: 'scrapbook',
  summerEnergy: 'scrapbook',

  // Modern Studio
  midnight_studio: 'modern-studio',
  swiss_modern: 'modern-studio',
  monochrome: 'modern-studio',
  minimal: 'modern-studio',
  minimalBlack: 'modern-studio'
};

function resolveWelcomeSceneType(presetId) {
  const key = String(presetId || 'editorial_luxury').trim();
  if (Object.prototype.hasOwnProperty.call(WELCOME_SCENE_MAP, key)) {
    return WELCOME_SCENE_MAP[key];
  }
  if (isWelcomePartyPreset(key)) return 'childrens-birthday';
  return 'editorial-luxury';
}

function escapeHtmlAttr(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildWelcomeSceneLayers(sceneType, presetId, pal, customIllust) {
  const a = pal.accent || '#28231F';
  const b = pal.accentAlt || '#C2A676';
  const s = pal.surface || '#FFFFFF';
  const t = pal.text || '#28231F';
  const brd = pal.border || '#D8D1C5';

  const customImgsHtml = customIllust
    ? `<img src="${escapeHtmlAttr(customIllust)}" alt="" class="start-theme-decor-img is-left is-animated-buddy" />` +
      `<img src="${escapeHtmlAttr(customIllust)}" alt="" class="start-theme-decor-img is-right is-animated-buddy" />`
    : '';

  if (sceneType === 'childrens-birthday') {
    const svgPair = customIllust ? null : buildWelcomeThemeDecorSvg(presetId, pal);
    const balloonColors = [a, b, '#FFD166', '#6FE3CE'];
    const balloonsHtml = [
      { cls: 'b1', color: balloonColors[0] },
      { cls: 'b2', color: balloonColors[1] },
      { cls: 'b3', color: balloonColors[2] },
      { cls: 'b4', color: balloonColors[3] }
    ].map(item =>
      `<svg class="ws-bday-balloon ${item.cls}" viewBox="0 0 64 112" fill="none">` +
        `<ellipse cx="32" cy="30" rx="22" ry="26" fill="${item.color}" opacity="0.88"/>` +
        `<ellipse cx="24" cy="21" rx="5.5" ry="9" transform="rotate(-18 24 21)" fill="#FFFFFF" opacity="0.45"/>` +
        `<path d="M29 55l6 0-3 5z" fill="${item.color}"/>` +
        `<path d="M32 60c-5 12 6 20-2 32-4 6-2 12 2 16" stroke="${b}" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>` +
      `</svg>`
    ).join('');

    const starsHtml = ['s1', 's2', 's3', 's4', 's5'].map((cls, idx) =>
      `<svg class="ws-bday-star ${cls}" viewBox="0 0 28 28" fill="none">` +
        `<path d="M14 2l2.8 8.2L25 13l-8.2 2.8L14 24l-2.8-8.2L3 13l8.2-2.8L14 2z" fill="${idx % 2 === 0 ? b : '#FFD166'}"/>` +
      `</svg>`
    ).join('');

    const confettiHtml = [1, 2, 3, 4, 5, 6, 7, 8].map(i =>
      `<span class="ws-bday-confetti c${i}"></span>`
    ).join('');

    const cardContent = customIllust
      ? customImgsHtml
      : (svgPair
        ? `<div class="start-theme-decor-svg is-left is-animated-buddy">${svgPair.left}</div>` +
          `<div class="start-theme-decor-svg is-right is-animated-buddy">${svgPair.right}</div>`
        : '');

    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-birthday">` +
          balloonsHtml + starsHtml + confettiHtml +
        `</div>`,
      cardOverlayHtml:
        cardContent +
        `<span class="ws-card-sparkle sp-tl"></span><span class="ws-card-sparkle sp-br"></span>`
    };
  }

  if (sceneType === 'retro-film') {
    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-retro-film">` +
          `<div class="ws-film-rail is-left"><div class="ws-film-track"></div></div>` +
          `<div class="ws-film-rail is-right"><div class="ws-film-track"></div></div>` +
          `<div class="ws-film-grain"></div>` +
          `<div class="ws-film-vignette"></div>` +
        `</div>`,
      cardOverlayHtml:
        (customIllust ? customImgsHtml : '') +
        `<div class="ws-retro-shutter-badge" aria-hidden="true">` +
          `<svg viewBox="0 0 64 64" fill="none">` +
            `<circle cx="32" cy="32" r="26" stroke="${a}" stroke-width="2" opacity="0.68"/>` +
            `<circle cx="32" cy="32" r="19" stroke="${b}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.72"/>` +
            `<g class="ws-shutter-blades">` +
              `<path d="M32 13L42 29H24L32 13z" fill="${a}" opacity="0.22"/>` +
              `<path d="M51 32L35 42V24L51 32z" fill="${a}" opacity="0.22"/>` +
              `<path d="M32 51L22 35H40L32 51z" fill="${a}" opacity="0.22"/>` +
              `<path d="M13 32L29 22V40L13 32z" fill="${a}" opacity="0.22"/>` +
            `</g>` +
            `<circle cx="32" cy="32" r="6" stroke="${a}" stroke-width="2"/>` +
          `</svg>` +
        `</div>` +
        `<div class="ws-retro-timecode">35MM &middot; EXP 24A</div>` +
        `<div class="ws-film-shutter-blink"></div>`
    };
  }

  if (sceneType === 'y2k') {
    const stars = ['y1', 'y2', 'y3', 'y4'].map((cls, idx) =>
      `<svg class="ws-y2k-star ${cls}" viewBox="0 0 36 36" fill="none">` +
        `<path d="M18 1C19.5 13 23 16.5 35 18C23 19.5 19.5 23 18 35C16.5 23 13 19.5 1 18C13 16.5 16.5 13 18 1Z" fill="${idx % 2 === 0 ? a : b}" opacity="0.88"/>` +
      `</svg>`
    ).join('');

    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-y2k">` +
          `<div class="ws-y2k-holo-orb o1"></div>` +
          `<div class="ws-y2k-holo-orb o2"></div>` +
          `<div class="ws-y2k-gloss-beam"></div>` +
          stars +
        `</div>`,
      cardOverlayHtml:
        (customIllust ? customImgsHtml : '') +
        `<div class="ws-y2k-card-sheen"></div>` +
        `<svg class="ws-y2k-orbit is-tl" viewBox="0 0 90 90" fill="none">` +
          `<ellipse cx="45" cy="45" rx="34" ry="12" transform="rotate(-24 45 45)" stroke="${a}" stroke-width="1.8" opacity="0.72"/>` +
          `<path d="M68 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z" fill="${b}"/>` +
        `</svg>` +
        `<svg class="ws-y2k-orbit is-br" viewBox="0 0 90 90" fill="none">` +
          `<ellipse cx="45" cy="45" rx="30" ry="10" transform="rotate(20 45 45)" stroke="${b}" stroke-width="1.8" opacity="0.72"/>` +
          `<circle cx="24" cy="64" r="4" fill="${a}" opacity="0.8"/>` +
        `</svg>`
    };
  }

  if (sceneType === 'wedding') {
    const petals = [1, 2, 3, 4, 5, 6, 7].map(i =>
      `<svg class="ws-wed-petal p${i}" viewBox="0 0 32 38" fill="none">` +
        `<path d="M16 3C24 8 28 18 22 29C18 35 10 34 7 26C3 16 8 8 16 3Z" fill="${i % 2 === 0 ? b : s}" stroke="${a}" stroke-opacity="0.28" stroke-width="1.1"/>` +
      `</svg>`
    ).join('');
    const bokeh = [1, 2, 3, 4].map(i => `<span class="ws-wed-bokeh k${i}"></span>`).join('');

    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-wedding">` +
          bokeh + petals +
        `</div>`,
      cardOverlayHtml:
        (customIllust ? customImgsHtml : '') +
        `<svg class="ws-wed-flourish is-tl" viewBox="0 0 110 90" fill="none">` +
          `<path d="M14 70C14 34 38 16 82 16" stroke="${b}" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>` +
          `<path d="M26 52C32 38 46 28 66 26" stroke="${a}" stroke-width="1.1" stroke-dasharray="3 4" opacity="0.55"/>` +
          `<ellipse cx="34" cy="36" rx="7" ry="3.5" transform="rotate(-38 34 36)" fill="${b}" opacity="0.55"/>` +
          `<ellipse cx="52" cy="22" rx="6" ry="3" transform="rotate(-14 52 22)" fill="${a}" opacity="0.45"/>` +
        `</svg>` +
        `<svg class="ws-wed-flourish is-br" viewBox="0 0 110 90" fill="none">` +
          `<path d="M96 20C96 56 72 74 28 74" stroke="${b}" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>` +
          `<ellipse cx="76" cy="54" rx="7" ry="3.5" transform="rotate(142 76 54)" fill="${b}" opacity="0.55"/>` +
          `<ellipse cx="58" cy="68" rx="6" ry="3" transform="rotate(166 58 68)" fill="${a}" opacity="0.45"/>` +
        `</svg>`
    };
  }

  if (sceneType === 'scrapbook') {
    const polaroids = [
      { cls: 'sp1', label: 'SMILE!' },
      { cls: 'sp2', label: 'SNAP' },
      { cls: 'sp3', label: 'MEMORY' }
    ].map(item =>
      `<div class="ws-scrap-polaroid ${item.cls}">` +
        `<span class="ws-scrap-tape"></span>` +
        `<span class="ws-scrap-photo"></span>` +
        `<span class="ws-scrap-cap">${item.label}</span>` +
      `</div>`
    ).join('');

    const doodles =
      `<svg class="ws-scrap-doodle sd1" viewBox="0 0 56 48" fill="none">` +
        `<rect x="6" y="12" width="44" height="30" rx="6" fill="${s}" stroke="${t}" stroke-width="2.2"/>` +
        `<circle cx="28" cy="27" r="8" stroke="${a}" stroke-width="2.2"/>` +
        `<rect x="18" y="6" width="14" height="6" rx="2" fill="${b}" stroke="${t}" stroke-width="1.8"/>` +
      `</svg>` +
      `<svg class="ws-scrap-doodle sd2" viewBox="0 0 48 48" fill="none">` +
        `<path d="M24 38C12 30 8 22 10 15C12 10 19 10 24 16C29 10 36 10 38 15C40 22 36 30 24 38Z" fill="${b}" opacity="0.82" stroke="${t}" stroke-width="2"/>` +
      `</svg>` +
      `<svg class="ws-scrap-doodle sd3" viewBox="0 0 64 42" fill="none">` +
        `<path d="M6 28C18 12 32 34 48 16" stroke="${a}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 4"/>` +
        `<path d="M44 10l9 5-4 9" stroke="${a}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `</svg>`;

    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-scrapbook">` +
          polaroids + doodles +
        `</div>`,
      cardOverlayHtml:
        (customIllust ? customImgsHtml : '') +
        `<span class="ws-card-washi is-tl"></span>` +
        `<span class="ws-card-washi is-br"></span>` +
        `<svg class="ws-scrap-sticker is-tr" viewBox="0 0 48 48" fill="none">` +
          `<circle cx="24" cy="24" r="19" fill="${s}" stroke="${brd}" stroke-width="2"/>` +
          `<path d="M24 11l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8z" fill="${b}"/>` +
        `</svg>`
    };
  }

  if (sceneType === 'modern-studio') {
    return {
      backdropHtml:
        `<div class="ws-layer ws-layer-modern-studio">` +
          `<div class="ws-mod-spotlight"></div>` +
          `<div class="ws-mod-rim-glow"></div>` +
          `<div class="ws-mod-mono-wash"></div>` +
        `</div>`,
      cardOverlayHtml:
        (customIllust ? customImgsHtml : '') +
        `<span class="ws-af-bracket tl"></span>` +
        `<span class="ws-af-bracket tr"></span>` +
        `<span class="ws-af-bracket bl"></span>` +
        `<span class="ws-af-bracket br"></span>` +
        `<span class="ws-af-center" aria-hidden="true">AF-C</span>`
    };
  }

  // Default: Editorial Luxury ('editorial-luxury')
  return {
    backdropHtml:
      `<div class="ws-layer ws-layer-editorial-luxury">` +
        `<div class="ws-edlux-line-h"></div>` +
        `<div class="ws-edlux-line-v"></div>` +
        `<div class="ws-edlux-flash-ambient"></div>` +
      `</div>`,
    cardOverlayHtml:
      (customIllust ? customImgsHtml : '') +
      `<div class="ws-edlux-card-sheen"></div>` +
      `<span class="ws-edlux-hairline is-top"></span>` +
      `<span class="ws-edlux-hairline is-bottom"></span>` +
      `<svg class="ws-edlux-corner is-tl" viewBox="0 0 44 44" fill="none">` +
        `<path d="M2 28V2h26" stroke="${b}" stroke-width="1.35" opacity="0.72"/>` +
      `</svg>` +
      `<svg class="ws-edlux-corner is-br" viewBox="0 0 44 44" fill="none">` +
        `<path d="M42 16v26H16" stroke="${b}" stroke-width="1.35" opacity="0.72"/>` +
      `</svg>`
  };
}

function renderWelcomeThemeDecor(resolved) {
  if (typeof document === 'undefined') return;
  const r = resolved || resolveThemePalette(ensureThemeConfigState());
  const presetId = r.settings.presetId;
  const pal = r.palette;
  const sceneType = resolveWelcomeSceneType(presetId);

  const root = document.documentElement;
  const body = document.body;
  const pageStart = document.getElementById('page-start');
  if (root) root.setAttribute('data-welcome-scene', sceneType);
  if (body) body.setAttribute('data-welcome-scene', sceneType);
  if (pageStart) pageStart.setAttribute('data-welcome-scene', sceneType);

  // Celebration banner (Child Name & Birthday Age) on Classic & Editorial start views
  const cfgName = typeof config !== 'undefined' ? config.celebrationName : '';
  const cfgAge = typeof config !== 'undefined' ? config.celebrationAge : '';
  const celebText = formatCelebrationBannerText(cfgName, cfgAge);

  const classicWrap = document.getElementById('start-celebration-banner');
  const classicPill = document.getElementById('start-celebration-pill');
  if (classicWrap && classicPill) {
    classicPill.textContent = celebText;
    classicWrap.hidden = !celebText;
  }
  const edWrap = document.getElementById('ed-celebration-banner');
  const edPill = document.getElementById('ed-celebration-pill');
  if (edWrap && edPill) {
    edPill.textContent = celebText;
    edWrap.hidden = !celebText;
  }

  // Colored & Receipt mode readiness pill on Welcome card
  const modePill = document.getElementById('start-mode-kicker');
  if (modePill && typeof config !== 'undefined') {
    const colorOn = config.enableColorPhoto !== false;
    const rcptOn = config.enableReceiptStrip !== false;
    if (colorOn && rcptOn) modePill.textContent = '4×6 COLOR & 80MM RECEIPT STUDIO';
    else if (colorOn) modePill.textContent = '4×6 COLOR PHOTO STUDIO';
    else modePill.textContent = '80MM THERMAL RECEIPT STUDIO';
  }

  const customIllust = (typeof config !== 'undefined' && config.startIllustrationData) ? config.startIllustrationData : '';
  const svgPair = customIllust ? null : buildWelcomeThemeDecorSvg(presetId, pal);
  const customImgCleanMode = hasCustomWelcomeImage();
  const sceneLayers = customImgCleanMode
    ? { backdropHtml: '', cardOverlayHtml: '' }
    : buildWelcomeSceneLayers(sceneType, presetId, pal, customIllust);

  const sceneStage = document.getElementById('start-scene-stage');
  if (sceneStage) {
    sceneStage.setAttribute('data-scene', sceneType);
    sceneStage.innerHTML = sceneLayers.backdropHtml;
  }

  const mountDecor = (hostEl) => {
    if (!hostEl) return;
    hostEl.setAttribute('data-scene', sceneType);
    if (sceneLayers.cardOverlayHtml) {
      hostEl.hidden = false;
      hostEl.innerHTML = sceneLayers.cardOverlayHtml;
    } else {
      hostEl.hidden = true;
      hostEl.innerHTML = '';
    }
  };

  mountDecor(document.getElementById('start-theme-decor'));
  mountDecor(document.getElementById('ed-theme-decor'));

  // Mirror Welcome preview accents into the Theme Studio's Live App Preview card
  const liveCeleb = document.getElementById('theme-live-celebration');
  if (liveCeleb) {
    liveCeleb.textContent = celebText || r.presetName;
    liveCeleb.hidden = !celebText && !isWelcomePartyPreset(presetId);
  }
  const liveDecor = document.getElementById('theme-live-decor');
  if (liveDecor) {
    if (customIllust) {
      liveDecor.hidden = false;
      liveDecor.innerHTML = `<img src="${escapeHtmlAttr(customIllust)}" alt="" class="theme-live-decor-img" />`;
    } else if (svgPair) {
      liveDecor.hidden = false;
      liveDecor.innerHTML = `<span class="theme-live-decor-svg">${svgPair.left}</span>`;
    } else {
      liveDecor.hidden = true;
      liveDecor.innerHTML = '';
    }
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
  renderWelcomeThemeDecor(resolved);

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

/* ---------- Theme Studio UI Rendering, Animated Picker & Preview Actions ---------- */

let themeEditingCustomId = null;
let themeDeleteArmedId = null;
let themeStagedPresetId = null;
let themePreviewPlaying = true;

const SCENE_DISPLAY_META = {
  'editorial-luxury':   { tag: 'Editorial Luxury',    animLabel: 'Logo Reveal · Flash & Fine Lines',   badge: 'EDITORIAL' },
  'childrens-birthday': { tag: "Children's Birthday", animLabel: 'Balloons · Buddies & Confetti',      badge: 'PARTY' },
  'retro-film':         { tag: 'Retro Film',          animLabel: 'Film Strips · Shutter & Grain',      badge: '35MM FILM' },
  'y2k':                { tag: 'Y2K Chrome',          animLabel: 'Chrome Logo · Holo & Gloss',         badge: 'Y2K HOLO' },
  'wedding':            { tag: 'Wedding Romance',     animLabel: 'Petals · Soft Light & Script',       badge: 'WEDDING' },
  'scrapbook':          { tag: 'Scrapbook',           animLabel: 'Polaroids · Stickers & Doodles',     badge: 'SCRAPBOOK' },
  'modern-studio':      { tag: 'Modern Studio',       animLabel: 'Spotlight · Focus Brackets & Mono',  badge: 'STUDIO AF' }
};

const LEGACY_PICKER_GROUPS = [
  {
    title: 'Retro Film, Y2K, Wedding & Scrapbook',
    keys: [
      'vintage', 'retro',
      'cyber', 'moonlight', 'midnight', 'cottonCandy', 'lavender',
      'rose', 'sakura', 'peach',
      'matcha', 'ocean', 'summerEnergy'
    ]
  },
  {
    title: 'Minimalist Themes',
    keys: ['minimalWhite', 'minimalSand', 'minimalSage', 'minimalBlack', 'minimal']
  }
];

function getLegacyFontCombo(id) {
  if (id === 'vintage' || id === 'retro') return 'archive';
  if (id === 'cyber' || id === 'midnight') return 'bold';
  if (id === 'moonlight' || id === 'rose' || id === 'sakura') return 'editorial';
  if (id === 'cottonCandy' || id === 'lavender' || id === 'peach' || id === 'matcha' || id === 'ocean' || id === 'summerEnergy') return 'soft';
  if (id === 'doodle') return 'cartoon';
  return 'seoul';
}

function buildLegacyPickerPreset(id) {
  if (typeof THEMES === 'undefined' || !THEMES[id]) return null;
  const legacy = THEMES[id];
  const rawLabel = String(legacy.label || id);
  const parenIdx = rawLabel.indexOf('(');
  const cleanName = parenIdx > 0 ? rawLabel.slice(0, parenIdx).trim() : rawLabel;
  const parenNote = parenIdx > 0 ? rawLabel.slice(parenIdx + 1, rawLabel.lastIndexOf(')') > parenIdx ? rawLabel.lastIndexOf(')') : undefined).trim() : '';
  const sceneType = resolveWelcomeSceneType(id);
  const sceneMeta = SCENE_DISPLAY_META[sceneType] || SCENE_DISPLAY_META['editorial-luxury'];
  const isDarkDefault = themeLuminance(legacy.bg || '#FFFFFF') < 0.35;
  return {
    id,
    name: cleanName,
    desc: parenNote || sceneMeta.animLabel,
    defaultMode: isDarkDefault ? 'dark' : 'light',
    fontCombo: getLegacyFontCombo(id),
    light: buildLegacyModePalette(legacy, false),
    dark: buildLegacyModePalette(legacy, true)
  };
}

function getPickerPresetDescriptor(id) {
  const norm = (id === 'memorytab' || !id) ? 'editorial_luxury' : id;
  return getStudioThemePreset(norm) || buildLegacyPickerPreset(norm);
}

function getAllPickerThemeGroups() {
  const doodlePreset = buildLegacyPickerPreset('doodle');
  const groups = [
    {
      title: 'Editorial & Studio Themes',
      presets: STUDIO_THEME_PRESETS.slice()
    },
    {
      title: "Children's Birthday & Party Themes",
      presets: WELCOME_PARTY_PRESETS.concat(doodlePreset ? [doodlePreset] : [])
    }
  ];
  LEGACY_PICKER_GROUPS.forEach(g => {
    const list = g.keys.map(k => buildLegacyPickerPreset(k)).filter(Boolean);
    if (list.length) groups.push({ title: g.title, presets: list });
  });
  return groups;
}

function buildMiniSceneFxHtml(sceneType, sw) {
  const a = sw.accent || '#28231F';
  const b = sw.accentAlt || a;
  if (sceneType === 'childrens-birthday') {
    return (
      `<span class="wpm-fx wpm-fx-bday" aria-hidden="true">` +
        `<span class="wpm-bday-b1" style="background:${a}"></span>` +
        `<span class="wpm-bday-b2" style="background:${b}"></span>` +
        `<span class="wpm-bday-star" style="color:${b}">✦</span>` +
      `</span>`
    );
  }
  if (sceneType === 'retro-film') {
    return (
      `<span class="wpm-fx wpm-fx-retro" aria-hidden="true">` +
        `<span class="wpm-film-rail is-l" style="border-color:${sw.text}"></span>` +
        `<span class="wpm-film-rail is-r" style="border-color:${sw.text}"></span>` +
        `<span class="wpm-film-dot" style="background:${a}"></span>` +
      `</span>`
    );
  }
  if (sceneType === 'y2k') {
    return (
      `<span class="wpm-fx wpm-fx-y2k" aria-hidden="true">` +
        `<span class="wpm-y2k-sheen"></span>` +
        `<span class="wpm-y2k-spark" style="color:${a}">✦</span>` +
        `<span class="wpm-y2k-spark is-b" style="color:${b}">✧</span>` +
      `</span>`
    );
  }
  if (sceneType === 'wedding') {
    return (
      `<span class="wpm-fx wpm-fx-wedding" aria-hidden="true">` +
        `<span class="wpm-wed-p1" style="background:${b}"></span>` +
        `<span class="wpm-wed-p2" style="background:${a}"></span>` +
      `</span>`
    );
  }
  if (sceneType === 'scrapbook') {
    return (
      `<span class="wpm-fx wpm-fx-scrapbook" aria-hidden="true">` +
        `<span class="wpm-scrap-pol"><span style="background:${a}"></span></span>` +
        `<span class="wpm-scrap-doodle" style="color:${b}">★</span>` +
      `</span>`
    );
  }
  if (sceneType === 'modern-studio') {
    return (
      `<span class="wpm-fx wpm-fx-modern" aria-hidden="true">` +
        `<span class="wpm-mod-spot"></span>` +
        `<span class="wpm-mod-af is-tl" style="border-color:${a}"></span>` +
        `<span class="wpm-mod-af is-br" style="border-color:${a}"></span>` +
      `</span>`
    );
  }
  return (
    `<span class="wpm-fx wpm-fx-edlux" aria-hidden="true">` +
      `<span class="wpm-edlux-line" style="background:${b}"></span>` +
      `<span class="wpm-edlux-flash"></span>` +
    `</span>`
  );
}

function buildPresetCardNode(preset, s, effectiveMode) {
  const sw = effectiveMode === 'dark' ? preset.dark : preset.light;
  const activeId = (s.presetId === 'memorytab' || !s.presetId) ? 'editorial_luxury' : s.presetId;
  const isActive = activeId === preset.id;
  const stagedId = themeStagedPresetId || activeId;
  const isPreviewing = stagedId === preset.id && stagedId !== activeId;
  const sceneType = resolveWelcomeSceneType(preset.id);
  const sceneMeta = SCENE_DISPLAY_META[sceneType] || SCENE_DISPLAY_META['editorial-luxury'];
  const fontKey = preset.fontCombo || 'editorial';
  const fonts = THEME_FONT_COMBOS[fontKey] || THEME_FONT_COMBOS.editorial;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-preset-card' + (isActive ? ' active' : '') + (isPreviewing ? ' is-previewing' : '');
  btn.setAttribute('data-preset-id', preset.id);
  btn.setAttribute('data-welcome-scene', sceneType);
  btn.setAttribute('aria-pressed', (isActive || isPreviewing) ? 'true' : 'false');
  btn.onclick = () => previewStudioPreset(preset.id);

  const miniStage = document.createElement('div');
  miniStage.className = 'ws-picker-mini';
  miniStage.setAttribute('data-scene', sceneType);
  miniStage.style.background = sw.bgImage || sw.bg;
  miniStage.style.borderColor = sw.border;
  miniStage.style.setProperty('--mini-accent', sw.accent);
  miniStage.style.setProperty('--mini-alt', sw.accentAlt || sw.accent);

  const miniCard = document.createElement('span');
  miniCard.className = 'wpm-card';
  miniCard.style.background = sw.surface;
  miniCard.style.borderColor = sw.border;

  const miniTitle = document.createElement('span');
  miniTitle.className = 'wpm-title';
  miniTitle.style.color = sw.text;
  miniTitle.style.fontFamily = fonts.serif;
  miniTitle.textContent = preset.name;

  const miniCta = document.createElement('span');
  miniCta.className = 'wpm-cta';
  miniCta.style.background = sw.accent;
  miniCta.style.color = sw.onAccent || '#FFFFFF';
  miniCta.textContent = 'START';

  miniCard.append(miniTitle, miniCta);
  miniStage.innerHTML = buildMiniSceneFxHtml(sceneType, sw);
  miniStage.appendChild(miniCard);

  if (isPreviewing || isActive) {
    const statusPill = document.createElement('span');
    statusPill.className = 'wpm-status-tag ' + (isPreviewing ? 'is-preview' : 'is-active');
    statusPill.textContent = isPreviewing ? 'PREVIEW' : 'ACTIVE';
    miniStage.appendChild(statusPill);
  } else {
    const sceneBadge = document.createElement('span');
    sceneBadge.className = 'wpm-scene-tag';
    sceneBadge.textContent = sceneMeta.badge;
    miniStage.appendChild(sceneBadge);
  }

  const info = document.createElement('div');
  info.className = 'theme-preset-info';
  const title = document.createElement('strong');
  title.textContent = preset.name;
  const sub = document.createElement('span');
  sub.textContent = sceneMeta.animLabel;
  info.append(title, sub);

  btn.append(miniStage, info);
  return btn;
}

function renderThemePresetCards(resolved) {
  const grid = document.getElementById('theme-preset-grid');
  if (!grid) return;
  const s = resolved.settings;
  const effectiveMode = resolved.effectiveMode;

  grid.innerHTML = '';
  getAllPickerThemeGroups().forEach(group => {
    const hdr = document.createElement('div');
    hdr.className = 'theme-preset-group-label';
    hdr.textContent = group.title;
    grid.appendChild(hdr);
    group.presets.forEach(preset => grid.appendChild(buildPresetCardNode(preset, s, effectiveMode)));
  });
}

function buildStagedPreviewResolved(activeResolved) {
  const base = activeResolved || resolveThemePalette(ensureThemeConfigState());
  const activeId = (base.settings.presetId === 'memorytab' || !base.settings.presetId) ? 'editorial_luxury' : base.settings.presetId;
  const previewId = themeStagedPresetId || activeId;
  if (!themeStagedPresetId || themeStagedPresetId === activeId) {
    return { resolved: base, presetId: activeId, isStagedDiff: false };
  }
  const preset = getPickerPresetDescriptor(previewId);
  const stagedSettings = Object.assign({}, base.settings, {
    presetId: previewId,
    fontCombo: 'preset',
    customAccent: '',
    customBg: '',
    customSidebar: ''
  });
  if (preset && stagedSettings.colorMode !== 'system') {
    stagedSettings.colorMode = preset.defaultMode || 'light';
  }
  return {
    resolved: resolveThemePalette(stagedSettings),
    presetId: previewId,
    isStagedDiff: true
  };
}

function renderWelcomePreviewStage(activeResolved) {
  const stage = document.getElementById('theme-welcome-preview-stage');
  if (!stage) return;

  const { resolved: pr, presetId, isStagedDiff } = buildStagedPreviewResolved(activeResolved);
  const pal = pr.palette;
  const fonts = pr.fonts;
  const radii = pr.radii;
  const ps = pr.settings;
  const sceneType = resolveWelcomeSceneType(presetId);
  const sceneMeta = SCENE_DISPLAY_META[sceneType] || SCENE_DISPLAY_META['editorial-luxury'];
  const preset = getPickerPresetDescriptor(presetId);

  // Scope tokens strictly to preview container so active booth tokens stay untouched until confirmed
  stage.style.setProperty('--bg-color', pal.bg);
  stage.style.setProperty('--bg-surface', pal.surface);
  stage.style.setProperty('--bg-subtle', pal.subtle);
  stage.style.setProperty('--accent-color', pal.accent);
  stage.style.setProperty('--accent-alt', pal.accentAlt);
  stage.style.setProperty('--accent-gold', pal.accentGold);
  stage.style.setProperty('--text-main', pal.text);
  stage.style.setProperty('--text-sub', pal.sub);
  stage.style.setProperty('--text-muted', pal.muted);
  stage.style.setProperty('--border-color', pal.border);
  stage.style.setProperty('--border-light', pal.borderLight);
  stage.style.setProperty('--on-accent', pal.onAccent);
  stage.style.setProperty('--shadow-card', pal.shadowCard);
  stage.style.setProperty('--font-serif', fonts.serif);
  stage.style.setProperty('--font-sans', fonts.sans);
  stage.style.setProperty('--font-mono', fonts.mono);
  stage.style.setProperty('--radius-sm', radii.sm);
  stage.style.setProperty('--radius-md', radii.md);
  stage.style.setProperty('--radius-lg', radii.lg);
  stage.style.setProperty('--btn-radius', radii.btn);

  stage.style.background = pal.bgImage || pal.bg;
  stage.style.backgroundSize = pal.bgSize || '';
  stage.style.backgroundRepeat = pal.bgSize ? 'repeat' : '';

  stage.setAttribute('data-welcome-scene', sceneType);
  stage.setAttribute('data-theme-mode', pr.effectiveMode);
  stage.setAttribute('data-theme-preset', presetId);
  stage.setAttribute('data-btn-style', ps.buttonStyle);
  stage.setAttribute('data-motion', ps.motion);

  const shouldAnimate = themePreviewPlaying && ps.motion !== 'none';
  stage.classList.toggle('is-playing', shouldAnimate);
  stage.classList.toggle('is-paused', !shouldAnimate);
  const layoutSelEl = document.getElementById('cfg-start-layout');
  const startLayout = (layoutSelEl && layoutSelEl.value)
    ? layoutSelEl.value
    : ((typeof config !== 'undefined' && config.startLayout) ? config.startLayout : 'classic');
  stage.setAttribute('data-start-layout', startLayout);
  stage.classList.toggle('is-editorial-preview', startLayout === 'editorial' || startLayout === 'strip');
  stage.classList.toggle('is-showcase-preview', isShowcaseLayoutId(startLayout));

  const titleEl = document.getElementById('twp-title');
  if (titleEl) {
    titleEl.textContent = (typeof config !== 'undefined' && config.eventTitle) ? config.eventTitle : 'Memory Tab';
  }

  const kickerEl = document.getElementById('twp-mode-kicker');
  if (kickerEl && typeof config !== 'undefined') {
    const colorOn = config.enableColorPhoto !== false;
    const rcptOn = config.enableReceiptStrip !== false;
    if (colorOn && rcptOn) kickerEl.textContent = '4×6 COLOR & 80MM RECEIPT STUDIO';
    else if (colorOn) kickerEl.textContent = '4×6 COLOR PHOTO STUDIO';
    else kickerEl.textContent = '80MM THERMAL RECEIPT STUDIO';
  }

  const photoImg = document.getElementById('twp-photo-img');
  if (photoImg) {
    photoImg.src = (typeof config !== 'undefined' && config.startPhotoData)
      ? config.startPhotoData
      : 'assets/images/memorytab_booth_stage.svg';
  }

  const ctaEl = document.getElementById('twp-cta');
  if (ctaEl) {
    const ctaText = (typeof config !== 'undefined' && config.ctaText) ? config.ctaText : 'BEGIN SESSION';
    const ctaDefaults = (preset && preset.ctaDefaults) ? preset.ctaDefaults : null;
    const ctaStyle = ctaDefaults ? ctaDefaults.style : ((typeof config !== 'undefined' && config.ctaStyle) || 'pill');
    const ctaAnim = ctaDefaults ? ctaDefaults.anim : ((typeof config !== 'undefined' && config.ctaAnim) || 'none');
    const ctaFont = ctaDefaults ? ctaDefaults.font : ((typeof config !== 'undefined' && config.ctaFont) || '');
    const ctaColor = ctaDefaults ? '' : ((typeof config !== 'undefined' && config.ctaColor) || '');
    if (typeof styleCtaElement === 'function') {
      styleCtaElement(ctaEl, ctaText, {
        style: ctaStyle,
        anim: ctaAnim,
        font: ctaFont,
        color: ctaColor,
        theme: {
          accent: pal.accent,
          alt: pal.accentAlt,
          text: pal.text,
          onAccent: pal.onAccent
        }
      });
      ctaEl.classList.add('twp-cta');
    } else {
      ctaEl.textContent = ctaText;
    }
  }

  const celebEl = document.getElementById('theme-live-celebration');
  if (celebEl) {
    const cfgName = typeof config !== 'undefined' ? config.celebrationName : '';
    const cfgAge = typeof config !== 'undefined' ? config.celebrationAge : '';
    const celebText = formatCelebrationBannerText(cfgName, cfgAge);
    celebEl.textContent = celebText || pr.presetName;
    celebEl.hidden = !celebText && !isWelcomePartyPreset(presetId);
  }

  const customIllust = (typeof config !== 'undefined' && config.startIllustrationData) ? config.startIllustrationData : '';
  const svgPair = customIllust ? null : buildWelcomeThemeDecorSvg(presetId, pal);
  const sceneLayers = buildWelcomeSceneLayers(sceneType, presetId, pal, customIllust);

  const backdropEl = document.getElementById('twp-backdrop');
  if (backdropEl) {
    backdropEl.setAttribute('data-scene', sceneType);
    backdropEl.innerHTML = sceneLayers.backdropHtml;
  }

  let twpShowcaseEl = document.getElementById('twp-showcase');
  if (isShowcaseLayoutId(startLayout)) {
    if (!twpShowcaseEl && typeof document.createElement === 'function') {
      twpShowcaseEl = document.createElement('div');
      twpShowcaseEl.id = 'twp-showcase';
      twpShowcaseEl.className = 'start-showcase twp-showcase';
      if (typeof stage.appendChild === 'function') stage.appendChild(twpShowcaseEl);
    }
    if (twpShowcaseEl) {
      twpShowcaseEl.hidden = false;
      twpShowcaseEl.setAttribute('data-showcase-layout', startLayout);
      twpShowcaseEl.innerHTML = buildStartShowcaseMarkup(startLayout, pr, { isPreview: true });
    }
  } else if (twpShowcaseEl) {
    twpShowcaseEl.hidden = true;
    twpShowcaseEl.innerHTML = '';
  }

  const cardDecorEl = document.getElementById('twp-card-decor');
  if (cardDecorEl) {
    cardDecorEl.setAttribute('data-scene', sceneType);
    if (sceneLayers.cardOverlayHtml) {
      cardDecorEl.hidden = false;
      cardDecorEl.innerHTML = sceneLayers.cardOverlayHtml;
    } else {
      cardDecorEl.hidden = true;
      cardDecorEl.innerHTML = '';
    }
  }

  const liveDecor = document.getElementById('theme-live-decor');
  if (liveDecor) {
    if (customIllust) {
      liveDecor.hidden = false;
      liveDecor.innerHTML = `<img src="${escapeHtmlAttr(customIllust)}" alt="" class="theme-live-decor-img" />`;
    } else if (svgPair) {
      liveDecor.hidden = false;
      liveDecor.innerHTML = `<span class="theme-live-decor-svg">${svgPair.left}</span>`;
    } else {
      liveDecor.hidden = true;
      liveDecor.innerHTML = '';
    }
  }

  const sceneLabelEl = document.getElementById('theme-preview-scene-label');
  if (sceneLabelEl) {
    const scMeta = SHOWCASE_START_LAYOUTS[startLayout];
    sceneLabelEl.textContent = scMeta
      ? `${scMeta.name} · ${pr.presetName}`
      : `${sceneMeta.tag} · ${sceneMeta.animLabel}`;
  }

  const statusEl = document.getElementById('theme-preview-status');
  if (statusEl) {
    statusEl.classList.toggle('is-confirmed', !isStagedDiff);
    statusEl.classList.toggle('is-staged', isStagedDiff);
    statusEl.textContent = isStagedDiff ? `Previewing: ${pr.presetName}` : `Active: ${pr.presetName}`;
  }

  const playBtn = document.getElementById('theme-preview-play-btn');
  if (playBtn) {
    playBtn.setAttribute('aria-pressed', shouldAnimate ? 'true' : 'false');
    playBtn.classList.toggle('active', shouldAnimate);
    playBtn.textContent = shouldAnimate ? '⏸ Pause Preview' : '▶ Play Preview';
  }

  const confirmBtn = document.getElementById('theme-preview-confirm-btn');
  if (confirmBtn) {
    confirmBtn.disabled = !isStagedDiff;
    confirmBtn.textContent = isStagedDiff ? `✓ Apply "${pr.presetName}"` : '✓ Active Welcome Design';
  }

  const cancelBtn = document.getElementById('theme-preview-cancel-btn');
  if (cancelBtn) {
    cancelBtn.hidden = !isStagedDiff;
  }
}

function previewStudioPreset(presetId) {
  const s = ensureThemeConfigState();
  const activeId = (s.presetId === 'memorytab' || !s.presetId) ? 'editorial_luxury' : s.presetId;
  const targetId = (presetId === 'memorytab' || !presetId) ? 'editorial_luxury' : presetId;
  themeStagedPresetId = targetId === activeId ? null : targetId;
  themePreviewPlaying = true;
  const activeResolved = resolveThemePalette(s);
  syncThemeStudioUI(activeResolved);
  replayThemePreviewAnimation();
}

function toggleThemePreviewPlayback() {
  themePreviewPlaying = !themePreviewPlaying;
  renderWelcomePreviewStage();
}

function replayThemePreviewAnimation() {
  themePreviewPlaying = true;
  const stage = document.getElementById('theme-welcome-preview-stage');
  if (!stage) return;
  stage.classList.remove('is-playing', 'is-paused');
  stage.removeAttribute('data-welcome-scene');
  void stage.offsetWidth;
  renderWelcomePreviewStage();
}

function confirmStagedThemePreset() {
  const s = ensureThemeConfigState();
  const activeId = (s.presetId === 'memorytab' || !s.presetId) ? 'editorial_luxury' : s.presetId;
  const targetId = themeStagedPresetId || activeId;
  themeStagedPresetId = null;
  themePreviewPlaying = true;
  selectStudioPreset(targetId);
  const preset = getPickerPresetDescriptor(targetId);
  if (typeof showToast === 'function' && preset) {
    showToast(`Applied "${preset.name}" animated welcome screen.`);
  }
}

function cancelStagedThemePreview() {
  themeStagedPresetId = null;
  syncThemeStudioUI();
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
      const pObj = getPickerPresetDescriptor(st.presetId);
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
  renderWelcomePreviewStage(r);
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
  themeStagedPresetId = null;
  const s = ensureThemeConfigState();
  const normId = (presetId === 'memorytab' || !presetId) ? 'editorial_luxury' : presetId;
  const preset = getPickerPresetDescriptor(normId);
  s.presetId = preset ? preset.id : normId;
  if (preset && s.colorMode !== 'system') {
    s.colorMode = preset.defaultMode || 'light';
  }
  // Clear manual overrides when picking a curated preset so its typography, colors, and illustrations shine faithfully
  s.fontCombo = 'preset';
  s.customAccent = '';
  s.customBg = '';
  s.customSidebar = '';

  // For Welcome & Party themes, automatically match the START button styling & font
  if (preset && preset.ctaDefaults && typeof config !== 'undefined') {
    config.ctaStyle = preset.ctaDefaults.style || 'pill';
    config.ctaAnim = preset.ctaDefaults.anim || 'pulse';
    config.ctaFont = preset.ctaDefaults.font || '';
    config.ctaColor = '';
    const ctaStyleSel = document.getElementById('cfg-cta-style');
    const ctaAnimSel = document.getElementById('cfg-cta-anim');
    const ctaFontSel = document.getElementById('cfg-cta-font');
    if (ctaStyleSel) ctaStyleSel.value = config.ctaStyle;
    if (ctaAnimSel) ctaAnimSel.value = config.ctaAnim;
    if (ctaFontSel) ctaFontSel.value = config.ctaFont;
    if (typeof setCtaColor === 'function') {
      setCtaColor('');
    } else {
      if (typeof adminCtaColor !== 'undefined') adminCtaColor = '';
      if (typeof highlightCtaSwatch === 'function') highlightCtaSwatch();
      if (typeof previewCtaStyle === 'function') previewCtaStyle();
    }
  }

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
  const preset = getPickerPresetDescriptor(s.presetId);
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
  themeStagedPresetId = null;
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
  themeStagedPresetId = null;
  config.themeSettings = Object.assign({}, DEFAULT_THEME_SETTINGS);
  config.themePreset = DEFAULT_THEME_SETTINGS.presetId;
  applyThemeAndSyncUI({ persist: true });
  if (typeof showToast === 'function') showToast('Theme reset to Editorial Luxury default.');
}

/* =========================================================
   SHOWCASE START SCREEN LAYOUTS (Admin > Start Screen Layout)
   - editorial-reveal
   - photo-strip-unfold
   - colorful-shape-play
   ========================================================= */

const SHOWCASE_START_LAYOUTS = {
  'editorial-reveal': {
    id: 'editorial-reveal',
    name: 'Editorial Reveal'
  },
  'photo-strip-unfold': {
    id: 'photo-strip-unfold',
    name: 'Photo Strip Unfold'
  },
  'colorful-shape-play': {
    id: 'colorful-shape-play',
    name: 'Colorful Shape Play'
  }
};

function isShowcaseLayoutId(id) {
  return !!Object.prototype.hasOwnProperty.call(SHOWCASE_START_LAYOUTS, id);
}

function hasCustomWelcomeImage() {
  if (typeof config === 'undefined' || !config) return false;
  return !!(
    (config.startPhotoData && String(config.startPhotoData).trim())
    || (config.startBgLandscape && String(config.startBgLandscape).trim())
    || (config.startBgPortrait && String(config.startBgPortrait).trim())
  );
}

function buildColorfulPlayPalette(pal) {
  const p = pal || {};
  const accent = themeNormalizeHex(p.accent || '#28231F', '#28231F');
  const alt = themeNormalizeHex(p.accentAlt || themeMixHex(accent, '#E8735A', 0.45), '#E8735A');
  const gold = themeNormalizeHex(p.accentGold || '#E8B85B', '#E8B85B');
  const isDark = themeLuminance(p.bg || '#F5F2EB') < 0.35;
  const rgb = themeHexToRgb(accent);
  const isWarm = rgb.r >= rgb.b;
  const popCool = isWarm
    ? themeMixHex(accent, isDark ? '#5CE1CF' : '#3E9C94', 0.62)
    : themeMixHex(accent, isDark ? '#FF9A76' : '#E07A5F', 0.62);
  const popSoft = isWarm
    ? themeMixHex(alt, isDark ? '#8AB4FF' : '#7B9CE2', 0.48)
    : themeMixHex(alt, isDark ? '#FFD166' : '#F2B866', 0.48);
  return { c1: accent, c2: alt, c3: gold, c4: popCool, c5: popSoft };
}

function getShowcaseBrandParts() {
  const rawTitle = (typeof config !== 'undefined' && config && config.eventTitle)
    ? String(config.eventTitle).trim()
    : 'Memory Tab';
  const title = rawTitle || 'Memory Tab';
  const logoSrc = (typeof config !== 'undefined' && config && config.brandLogoData)
    ? String(config.brandLogoData).trim()
    : '';
  const photoSrc = (typeof config !== 'undefined' && config && config.startPhotoData)
    ? String(config.startPhotoData).trim()
    : '';
  const words = title.split(/\s+/).filter(Boolean);
  const monogram = words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : title.slice(0, 2).toUpperCase();
  const ctaText = (typeof config !== 'undefined' && config && config.ctaText)
    ? String(config.ctaText).trim()
    : 'BEGIN SESSION';
  return {
    title,
    logoSrc,
    photoSrc,
    words: words.length ? words : [title],
    monogram: monogram || 'MT',
    ctaText: ctaText || 'BEGIN SESSION'
  };
}

function buildStartShowcaseMarkup(layoutId, resolved, opts) {
  const o = opts || {};
  const r = resolved || resolveThemePalette(ensureThemeConfigState());
  const pal = r.palette;
  const brand = getShowcaseBrandParts();
  const safeTitle = escapeHtmlAttr(brand.title);
  const safeMonogram = escapeHtmlAttr(brand.monogram);
  const safeCta = escapeHtmlAttr(brand.ctaText);
  const ctaAttr = o.isPreview ? 'aria-hidden="true"' : 'id="showcase-cta-btn"';

  // Custom uploaded welcome image displays cleanly without extra overlays or animation
  if (brand.photoSrc && !o.ignoreCustomPhoto) {
    return (
      `<div class="sc-scene sc-custom-image">` +
        `<img src="${escapeHtmlAttr(brand.photoSrc)}" alt="${safeTitle}" class="sc-custom-photo" />` +
        `<div class="sc-custom-cta-wrap">` +
          `<div class="cta-btn cta-pill sc-cta" ${ctaAttr}>${safeCta}</div>` +
        `</div>` +
      `</div>`
    );
  }

  if (layoutId === 'editorial-reveal') {
    const logoHtml = brand.logoSrc
      ? `<img src="${escapeHtmlAttr(brand.logoSrc)}" alt="${safeTitle}" class="sc-er-logo-img" />`
      : `<span class="sc-er-monogram" aria-hidden="true">${safeMonogram}</span>`;
    return (
      `<div class="sc-scene sc-editorial-reveal">` +
        `<div class="sc-er-grain" aria-hidden="true"></div>` +
        `<span class="sc-er-rule is-top" aria-hidden="true"></span>` +
        `<span class="sc-er-rule is-bottom" aria-hidden="true"></span>` +
        `<span class="sc-er-rule is-left" aria-hidden="true"></span>` +
        `<span class="sc-er-rule is-right" aria-hidden="true"></span>` +
        `<div class="sc-er-content">` +
          `<div class="sc-er-logo-wrap">${logoHtml}</div>` +
          `<span class="sc-er-kicker">FINE ART PHOTOBOOTH STUDIO</span>` +
          `<h2 class="sc-er-title">${safeTitle}</h2>` +
          `<span class="sc-er-divider" aria-hidden="true"></span>` +
          `<div class="cta-btn cta-pill sc-cta sc-er-cta" ${ctaAttr}>${safeCta}</div>` +
          `<span class="sc-er-sub">CAPTURE &middot; PRINT &middot; KEEP FOREVER</span>` +
        `</div>` +
      `</div>`
    );
  }

  if (layoutId === 'photo-strip-unfold') {
    const frames = ['01', '02', '03', '04'].map((num, idx) =>
      `<div class="sc-ps-frame f${idx + 1}">` +
        `<span class="sc-ps-frame-art a${idx + 1}" aria-hidden="true"></span>` +
        `<span class="sc-ps-frame-num">${num}</span>` +
      `</div>`
    ).join('');
    return (
      `<div class="sc-scene sc-photo-strip-unfold">` +
        `<div class="sc-ps-stage">` +
          `<div class="sc-ps-strip-wrap">` +
            `<div class="sc-ps-strip" aria-hidden="true">` +
              `<div class="sc-ps-strip-head"><span>${safeTitle}</span><span>4-CUT</span></div>` +
              `<div class="sc-ps-frames">${frames}</div>` +
              `<div class="sc-ps-strip-foot"><span>SERIES 2026</span><span>STUDIO</span></div>` +
            `</div>` +
          `</div>` +
          `<div class="sc-ps-copy">` +
            `<span class="sc-ps-kicker">INSTANT KEEPSAKE STRIP</span>` +
            `<h2 class="sc-ps-title">${safeTitle}</h2>` +
            `<div class="cta-btn cta-pill sc-cta sc-ps-cta" ${ctaAttr}>${safeCta}</div>` +
          `</div>` +
        `</div>` +
      `</div>`
    );
  }

  if (layoutId === 'colorful-shape-play') {
    const csp = buildColorfulPlayPalette(pal);
    const wordSpans = brand.words.slice(0, 4).map((w, idx) =>
      `<span class="sc-cs-word w${idx + 1}">${escapeHtmlAttr(w)}</span>`
    ).join(' ');
    const styleVars = `--csp-c1:${csp.c1};--csp-c2:${csp.c2};--csp-c3:${csp.c3};--csp-c4:${csp.c4};--csp-c5:${csp.c5};`;
    return (
      `<div class="sc-scene sc-colorful-shape-play" style="${styleVars}">` +
        `<div class="sc-cs-shapes" aria-hidden="true">` +
          `<span class="sc-cs-shape s-arch"></span>` +
          `<span class="sc-cs-shape s-pill"></span>` +
          `<span class="sc-cs-shape s-circle"></span>` +
          `<span class="sc-cs-shape s-square"></span>` +
          `<span class="sc-cs-shape s-diamond"></span>` +
          `<span class="sc-cs-shape s-ring"></span>` +
        `</div>` +
        `<div class="sc-cs-copy">` +
          `<span class="sc-cs-kicker">SMILE &middot; STRIKE A POSE</span>` +
          `<h2 class="sc-cs-title">${wordSpans}</h2>` +
          `<span class="sc-cs-dot-row" aria-hidden="true"><span></span><span></span><span></span></span>` +
          `<div class="cta-btn cta-pill sc-cta sc-cs-cta" ${ctaAttr}>${safeCta}</div>` +
        `</div>` +
      `</div>`
    );
  }

  return '';
}

function syncStartShowcase(layoutId, replay) {
  if (typeof document === 'undefined') return;
  const host = document.getElementById('start-showcase');
  if (!host) return;
  const activeId = layoutId || (typeof config !== 'undefined' && config.startLayout) || 'classic';
  if (!isShowcaseLayoutId(activeId)) {
    host.hidden = true;
    host.classList.remove('is-playing');
    host.removeAttribute('data-showcase-layout');
    host.innerHTML = '';
    return;
  }
  const resolved = resolveThemePalette(ensureThemeConfigState());
  if (replay || host.getAttribute('data-showcase-layout') !== activeId || !host.innerHTML) {
    host.innerHTML = buildStartShowcaseMarkup(activeId, resolved, { isPreview: false });
  } else {
    host.innerHTML = buildStartShowcaseMarkup(activeId, resolved, { isPreview: false });
  }
  host.setAttribute('data-showcase-layout', activeId);
  host.hidden = false;
  host.classList.remove('is-playing');
  void host.offsetWidth;
  host.classList.add('is-playing');
  if (typeof styleCtaElement === 'function' && typeof config !== 'undefined') {
    const btn = document.getElementById('showcase-cta-btn');
    if (btn) {
      styleCtaElement(btn, config.ctaText, {
        style: config.ctaStyle,
        anim: config.ctaAnim,
        font: config.ctaFont,
        color: config.ctaColor,
        theme: {
          accent: resolved.palette.accent,
          alt: resolved.palette.accentAlt,
          text: resolved.palette.text,
          onAccent: resolved.palette.onAccent
        }
      });
      btn.classList.add('sc-cta');
    }
  }
}
