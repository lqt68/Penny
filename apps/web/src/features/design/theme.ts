import type { DesignTheme } from '@penny/shared';
import type { CSSProperties } from 'react';

export const FONT_STACKS: Record<DesignTheme['font'], string> = {
  sans: "ui-sans-serif, system-ui, 'Segoe UI', Roboto, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'JetBrains Mono', Menlo, monospace",
  display: "Impact, 'Arial Narrow Bold', 'Roboto Condensed', sans-serif",
};

export const RADIUS: Record<DesignTheme['radius'], string> = { none: '0px', md: '0.5rem', xl: '1.25rem' };

export const FONT_LABELS: Record<DesignTheme['font'], string> = { sans: 'Без засічок', serif: 'З засічками', mono: 'Моноширинний', display: 'Акцидентний' };
export const RADIUS_LABELS: Record<DesignTheme['radius'], string> = { none: 'Гострі', md: 'Середні', xl: 'Округлі' };

export function themeVars(theme: DesignTheme): CSSProperties {
  return {
    background: theme.backgroundImage ? `${theme.colors.background} url(${theme.backgroundImage}) center/cover fixed` : theme.colors.background,
    color: theme.colors.text,
    fontFamily: FONT_STACKS[theme.font],
  };
}

export function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}
