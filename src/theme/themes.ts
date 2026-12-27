export type ThemeId =
  | 'stadium-neon'
  | 'royal-cricket'
  | 'cyber-arena'
  | 'sunset-premier'
  | 'emerald-elite'
  | 'arctic-sport'
  | 'crimson-league'
  | 'cosmic-cricket'
  | 'ivory-championship'
  | 'obsidian-pro'
  | 'ocean-blue'
  | 'champions-gold';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  mode: 'dark' | 'light';
  swatches: [string, string, string, string];
  gradient: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'stadium-neon',
    name: 'Stadium Neon',
    subtitle: 'Black, electric green, neon accents',
    mode: 'dark',
    swatches: ['#060a0d', '#0d151a', '#84ff3b', '#10b981'],
    gradient: 'linear-gradient(135deg, #060a0d 0%, #0d2618 55%, #84ff3b 100%)',
  },
  {
    id: 'royal-cricket',
    name: 'Royal Cricket',
    subtitle: 'Deep navy, royal gold',
    mode: 'dark',
    swatches: ['#061028', '#0d1c42', '#f2c14e', '#3b82f6'],
    gradient: 'linear-gradient(135deg, #061028 0%, #102a63 55%, #f2c14e 100%)',
  },
  {
    id: 'cyber-arena',
    name: 'Cyber Arena',
    subtitle: 'Black, violet, electric blue',
    mode: 'dark',
    swatches: ['#07050f', '#120d26', '#8b5cf6', '#38bdf8'],
    gradient: 'linear-gradient(135deg, #07050f 0%, #2a145c 55%, #38bdf8 100%)',
  },
  {
    id: 'sunset-premier',
    name: 'Sunset Premier',
    subtitle: 'Orange, red, warm gradients',
    mode: 'dark',
    swatches: ['#170709', '#2b0f13', '#ff7b29', '#ef4444'],
    gradient: 'linear-gradient(135deg, #170709 0%, #6b1d14 55%, #ff7b29 100%)',
  },
  {
    id: 'emerald-elite',
    name: 'Emerald Elite',
    subtitle: 'Deep emerald, silver',
    mode: 'dark',
    swatches: ['#04130f', '#0a261e', '#10b981', '#d1d9e0'],
    gradient: 'linear-gradient(135deg, #04130f 0%, #0f4c3a 55%, #d1d9e0 100%)',
  },
  {
    id: 'arctic-sport',
    name: 'Arctic Sport',
    subtitle: 'Ice blue, white, dark navy',
    mode: 'light',
    swatches: ['#eef6fd', '#ffffff', '#0284c7', '#0f1c2e'],
    gradient: 'linear-gradient(135deg, #e0f2fe 0%, #ffffff 55%, #0284c7 100%)',
  },
  {
    id: 'crimson-league',
    name: 'Crimson League',
    subtitle: 'Burgundy, red, silver',
    mode: 'dark',
    swatches: ['#16060b', '#260c14', '#e11d48', '#cbd5e1'],
    gradient: 'linear-gradient(135deg, #16060b 0%, #5c0f24 55%, #e11d48 100%)',
  },
  {
    id: 'cosmic-cricket',
    name: 'Cosmic Cricket',
    subtitle: 'Deep purple, pink, cosmic gradients',
    mode: 'dark',
    swatches: ['#10061f', '#1d0d38', '#ec4899', '#a855f7'],
    gradient: 'linear-gradient(135deg, #10061f 0%, #4c1d95 52%, #ec4899 100%)',
  },
  {
    id: 'ivory-championship',
    name: 'Ivory Championship',
    subtitle: 'Cream, charcoal, gold',
    mode: 'light',
    swatches: ['#f8f4ea', '#fffdf8', '#1f2937', '#b5882c'],
    gradient: 'linear-gradient(135deg, #f8f4ea 0%, #e7dcc5 58%, #b5882c 100%)',
  },
  {
    id: 'obsidian-pro',
    name: 'Obsidian Pro',
    subtitle: 'Pure dark, graphite, metallic accents',
    mode: 'dark',
    swatches: ['#09090b', '#141518', '#a1a1aa', '#e4e4e7'],
    gradient: 'linear-gradient(135deg, #09090b 0%, #27272a 58%, #e4e4e7 100%)',
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Deep blue, vibrant cyan',
    mode: 'dark',
    swatches: ['#03101d', '#072038', '#06b6d4', '#3b82f6'],
    gradient: 'linear-gradient(135deg, #03101d 0%, #0b4a6e 55%, #06b6d4 100%)',
  },
  {
    id: 'champions-gold',
    name: 'Champions Gold',
    subtitle: 'Black, champagne gold',
    mode: 'dark',
    swatches: ['#0a0906', '#18140d', '#e5c168', '#b88b31'],
    gradient: 'linear-gradient(135deg, #0a0906 0%, #3b2d10 55%, #e5c168 100%)',
  },
];

export const THEME_MAP: Record<ThemeId, ThemeDefinition> = Object.fromEntries(
  THEMES.map((t) => [t.id, t])
) as Record<ThemeId, ThemeDefinition>;
