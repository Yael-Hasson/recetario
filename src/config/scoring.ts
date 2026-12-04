/** Pesos del recomendador. Ajustables sin tocar la lógica. */
export const SCORING = {
  goalTraining: 3,
  goalLoseFat: 3,
  loseFatLongPenalty: -1,
  loseFatLongMinutes: 60,
  halfMarathonTrainingDay: 3,
  halfMarathonRestDayLight: 2,
  quickWeekday: 2,
  cookedWithin7Days: -4,
  cookedWithin14Days: -2,
  neverCooked: 1,
  favorite: 2,
  draft: -2,
  weekdayVeryLongPenalty: -2,
  weekdayVeryLongMinutes: 90,
  /** Margen mínimo del muestreo ponderado para que nada tenga probabilidad 0. */
  sampleFloor: 0.5,
  /** Cuántas candidatas mejor puntuadas entran en el sorteo. */
  poolSize: 6,
  quickMinutes: 25,
} as const;
