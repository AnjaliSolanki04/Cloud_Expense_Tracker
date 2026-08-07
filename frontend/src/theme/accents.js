/**
 * Selectable accent palettes.
 *
 * Each scale is stored as space-separated RGB triplets (not hex) because
 * that is the format Tailwind needs to apply opacity modifiers:
 *   rgb(var(--accent-500) / <alpha-value>)  ->  bg-accent-500/10 works.
 *
 * Adding a palette here is all that's needed - the picker, charts, and
 * every component pick it up automatically.
 */
export const ACCENTS = {
  violet: {
    label: 'Violet',
    preview: '#5a3fea',
    scale: {
      50: '242 243 255',
      100: '230 232 255',
      200: '208 211 255',
      300: '173 177 255',
      400: '135 133 252',
      500: '106 93 246',
      600: '90 63 234',
      700: '76 47 207',
      800: '64 41 167',
      900: '55 39 132',
      950: '34 23 77',
    },
  },
  blue: {
    label: 'Blue',
    preview: '#2563eb',
    scale: {
      50: '239 246 255',
      100: '219 234 254',
      200: '191 219 254',
      300: '147 197 253',
      400: '96 165 250',
      500: '59 130 246',
      600: '37 99 235',
      700: '29 78 216',
      800: '30 64 175',
      900: '30 58 138',
      950: '23 37 84',
    },
  },
  emerald: {
    label: 'Emerald',
    preview: '#059669',
    scale: {
      50: '236 253 245',
      100: '209 250 229',
      200: '167 243 208',
      300: '110 231 183',
      400: '52 211 153',
      500: '16 185 129',
      600: '5 150 105',
      700: '4 120 87',
      800: '6 95 70',
      900: '6 78 59',
      950: '2 44 34',
    },
  },
  amber: {
    label: 'Amber',
    preview: '#ea580c',
    scale: {
      50: '255 247 237',
      100: '255 237 213',
      200: '254 215 170',
      300: '253 186 116',
      400: '251 146 60',
      500: '249 115 22',
      600: '234 88 12',
      700: '194 65 12',
      800: '154 52 18',
      900: '124 45 18',
      950: '67 20 7',
    },
  },
  cyan: {
    label: 'Cyan',
    preview: '#0891b2',
    scale: {
      50: '236 254 255',
      100: '207 250 254',
      200: '165 243 252',
      300: '103 232 249',
      400: '34 211 238',
      500: '6 182 212',
      600: '8 145 178',
      700: '14 116 144',
      800: '21 94 117',
      900: '22 78 99',
      950: '8 51 68',
    },
  },
  rose: {
    label: 'Rose',
    preview: '#e11d48',
    scale: {
      50: '255 241 242',
      100: '255 228 230',
      200: '254 205 211',
      300: '253 164 175',
      400: '251 113 133',
      500: '244 63 94',
      600: '225 29 72',
      700: '190 18 60',
      800: '159 18 57',
      900: '136 19 55',
      950: '76 5 25',
    },
  },
  lime: {
    label: 'Lime',
    preview: '#65a30d',
    scale: {
      50: '247 254 231',
      100: '236 252 203',
      200: '217 249 157',
      300: '190 242 100',
      400: '163 230 53',
      500: '132 204 22',
      600: '101 163 13',
      700: '77 124 15',
      800: '63 98 18',
      900: '54 83 20',
      950: '26 46 5',
    },
  },
};

export const DEFAULT_ACCENT = 'violet';

/** Writes an accent scale onto :root as --accent-* custom properties. */
export function applyAccent(key) {
  const accent = ACCENTS[key] || ACCENTS[DEFAULT_ACCENT];
  const root = document.documentElement;
  for (const [step, rgb] of Object.entries(accent.scale)) {
    root.style.setProperty(`--accent-${step}`, rgb);
  }
  return accent;
}

/** "106 93 246" -> "rgb(106 93 246)", for canvas/Chart.js which can't read Tailwind classes. */
export const rgbVar = (step, alpha = 1) => {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--accent-${step}`).trim();
  return alpha === 1 ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
};
