export const TAGS = ['training', 'diet', 'sick', 'quick', 'batch', 'freezer'] as const;
export type Tag = (typeof TAGS)[number];

export const TAG_EMOJI: Record<Tag, string> = {
  training: '💪',
  diet: '🥗',
  sick: '🤒',
  quick: '⚡',
  batch: '🍱',
  freezer: '❄️',
};

/** Fondo del chip (claro / oscuro). El texto siempre usa el color `text`. */
export const TAG_COLORS: Record<Tag, { light: string; dark: string }> = {
  training: { light: '#FCE3DC', dark: '#4A2A22' },
  diet: { light: '#DDF0E1', dark: '#1F3A28' },
  sick: { light: '#E4EAF8', dark: '#26304A' },
  quick: { light: '#FFF1CC', dark: '#3A2E10' },
  batch: { light: '#EADFF5', dark: '#35264A' },
  freezer: { light: '#D9EEF7', dark: '#1D3744' },
};

export function isTag(value: unknown): value is Tag {
  return typeof value === 'string' && (TAGS as readonly string[]).includes(value);
}
