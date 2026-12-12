import { DefaultTheme, type Theme } from 'expo-router/react-navigation';

/** Salinan nilai src/global.css untuk tempat yang butuh warna JS (ikon, navigasi). Light saja. */
export const THEME = {
  background: 'hsl(0 0% 100%)',
  foreground: 'hsl(0 0% 3.9%)',
  card: 'hsl(0 0% 100%)',
  primary: 'hsl(142 72% 29%)',
  primaryForeground: 'hsl(138 76% 97%)',
  muted: 'hsl(0 0% 96.1%)',
  mutedForeground: 'hsl(0 0% 45.1%)',
  destructive: 'hsl(0 84.2% 60.2%)',
  border: 'hsl(0 0% 89.8%)',
};

export const NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: THEME.background,
    border: THEME.border,
    card: THEME.card,
    notification: THEME.destructive,
    primary: THEME.primary,
    text: THEME.foreground,
  },
};
