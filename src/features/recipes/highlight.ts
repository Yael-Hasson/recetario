/** Cantidades, tiempos y temperaturas que se resaltan en el modo cocina. */
const NUMBERS =
  /(\d+(?:[.,]\d+)?(?:\s?[-–]\s?\d+)?\s?(?:min|h|g|kg|ml|°C|l)(?![\p{L}]))/gu;

export type TextPart = { text: string; strong: boolean };

/** Divide un paso en trozos normales y resaltados (nunca solo color: va en negrita). */
export function splitHighlights(text: string): TextPart[] {
  return text
    .split(NUMBERS)
    .map((part, i) => ({ text: part, strong: i % 2 === 1 }))
    .filter((p) => p.text.length > 0);
}
