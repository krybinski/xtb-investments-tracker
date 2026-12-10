// Gain and loss colors. Color alone is not enough (accessibility), so they always accompany a sign.

export const GAIN_TONE = "text-emerald-700 dark:text-emerald-400";
export const LOSS_TONE = "text-red-600 dark:text-red-400";

export const toneClass = (value: number): string | false =>
  value > 0 ? GAIN_TONE : value < 0 && LOSS_TONE;
