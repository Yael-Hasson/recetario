const UNITS =
  'kg|g|gr|mg|l|ml|cl|dl|cucharadas?|cucharaditas?|cdas?|cdtas?|tazas?|vasos?|pizcas?|dientes?|ud|uds|unidades?|latas?|botes?|sobres?|ramas?|hojas?|trozos?|lonchas?';

/** Sugiere el nombre limpio de un ingrediente a partir de la línea libre. */
export function guessIngredientName(raw: string): string {
  let s = raw.trim();
  s = s.replace(/\(.*?\)/g, ' ');
  s = s.replace(/^[\d.,/½¼¾\s-]+/, '');
  s = s.replace(new RegExp(`^(${UNITS})\\b\\.?\\s*`, 'i'), '');
  s = s.replace(/^(de|del|la|el|los|las|un|una|unos|unas)\s+/i, '');
  s = s.replace(/^(de|del)\s+/i, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s || raw.trim();
}

/** Parte un texto pegado (varias líneas) en líneas no vacías, sin viñetas. */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}
