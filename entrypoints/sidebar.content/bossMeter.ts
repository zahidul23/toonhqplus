// The Boiler's health meter, as the game draws and animates it (the boss
// info panel for phase_5/models/gui/ttr_m_gui_bat_bossGUI.bam). Kept free of
// extensionless imports so tests can load it directly.

export type RGB = [number, number, number];

// Health layer thresholds, as fractions of max HP. 4 star Boilers use the
// second list. A layer holds HP above its lower threshold.
export const THRESHOLDS = [1, 0.85, 0.65, 0.3, 0.05, 0];
export const THRESHOLDS_4_STAR = [1, 0.9, 0.7, 0.45, 0.05, 0];

// The fill's color in each layer (green, yellow, orange, red, then empty),
// and the darker color the game shows behind it for the next layer.
export const FILL_COLORS: RGB[] = [[0, 255, 0], [255, 255, 0], [255, 127.5, 0], [255, 0, 0], [76.5, 76.5, 76.5]];
export const NEXT_COLORS: RGB[] = [[0, 178.5, 0], [178.5, 178.5, 0], [178.5, 89.25, 0], [178.5, 0, 0], [38.25, 38.25, 38.25]];
export const RED = 3;
/** Under 5%: the red fill blinks. */
export const BLINKING = 4;

// When damage lands, the meter drains over DRAIN_SECONDS. Reaching a new
// color pauses it: the color behind brightens to the new layer's color over
// FLASH_SECONDS, holds for HOLD_SECONDS, then a new drain starts from there.
export const DRAIN_SECONDS = 1.25;
export const FLASH_SECONDS = 0.5;
export const HOLD_SECONDS = 0.5;

/** The phase badge for `round`: its round type and the rounds left in that phase. */
export function getBoilerPhase<T extends string>(roundStats: { roundType: T }[], round: number) {
  const phase = roundStats[round]?.roundType;
  if (!phase || phase === 'neutral') return { phase: null, phaseTurns: 0 };
  let phaseTurns = 0;
  while (roundStats[round + phaseTurns]?.roundType === phase) phaseTurns++;
  return { phase, phaseTurns };
}

export function thresholdsForStars(stars: number) {
  return stars >= 4 ? THRESHOLDS_4_STAR : THRESHOLDS;
}

/** The game's health layer: 0 green to 3 red, 4 under 5%, 5 defeated. */
export function getHealthLayer(hp: number, max: number, thresholds: number[]) {
  if (max <= 0) return thresholds.length - 1;
  const index = thresholds.findIndex(threshold => hp / max > threshold);
  return index === -1 ? thresholds.length - 1 : index - 1;
}

export interface MeterFrame {
  hp: number;
  layer: number;
  /** How much of the meter the fill covers, 0 to 1. */
  fraction: number;
  fillColor: RGB;
  backColor: RGB;
}

/** The meter at rest at `hp`. */
export function meterFrame(hp: number, max: number, thresholds: number[]): MeterFrame {
  const safeHp = Math.max(0, Math.min(max, hp));
  const layer = getHealthLayer(safeHp, max, thresholds);
  // The red layer runs to 0 HP, and keeps going under 5%.
  const fillLayer = Math.min(layer, RED);
  const top = thresholds[fillLayer] * max;
  const bottom = fillLayer === RED ? 0 : thresholds[fillLayer + 1] * max;
  const fraction = top > bottom ? Math.max(0, Math.min(1, (safeHp - bottom) / (top - bottom))) : 0;
  return {
    hp: safeHp,
    layer,
    fraction,
    fillColor: FILL_COLORS[fillLayer],
    backColor: NEXT_COLORS[Math.min(layer + 1, BLINKING)],
  };
}

/** Panda3D's easeOut blend. */
export function easeOut(t: number) {
  return (3 * t - t * t * t) / 2;
}

function easeOutInverse(y: number) {
  let low = 0, high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (easeOut(mid) < y) low = mid; else high = mid;
  }
  return (low + high) / 2;
}

export type MeterSegment =
  | { kind: 'drain'; start: number; duration: number; from: number; to: number }
  | { kind: 'flash' | 'hold'; start: number; duration: number; hp: number; layer: number; newLayer: number };

/**
 * The meter's animation from `fromHp` to `toHp`. A drain segment's
 * `duration` can be cut short where it reaches a new color; its easing still
 * runs over the full DRAIN_SECONDS from `from` to `to`.
 */
export function buildMeterTimeline(fromHp: number, toHp: number, max: number, thresholds: number[]): MeterSegment[] {
  const segments: MeterSegment[] = [];
  if (fromHp === toHp) return segments;
  let hp = fromHp;
  let time = 0;
  while (toHp < hp) {
    const layer = getHealthLayer(hp, max, thresholds);
    const boundary = thresholds[layer + 1] * max;
    // Reaching the blinking or defeated layers doesn't pause the meter.
    if (layer + 1 >= BLINKING || toHp > boundary) break;
    const duration = easeOutInverse((hp - boundary) / (hp - toHp)) * DRAIN_SECONDS;
    segments.push({ kind: 'drain', start: time, duration, from: hp, to: toHp });
    time += duration;
    segments.push({ kind: 'flash', start: time, duration: FLASH_SECONDS, hp: boundary, layer, newLayer: layer + 1 });
    time += FLASH_SECONDS;
    segments.push({ kind: 'hold', start: time, duration: HOLD_SECONDS, hp: boundary, layer, newLayer: layer + 1 });
    time += HOLD_SECONDS;
    hp = boundary;
  }
  segments.push({ kind: 'drain', start: time, duration: DRAIN_SECONDS, from: hp, to: toHp });
  return segments;
}

export function timelineDuration(segments: MeterSegment[]) {
  const last = segments[segments.length - 1];
  return last ? last.start + last.duration : 0;
}

function mix(from: RGB, to: RGB, t: number): RGB {
  return [0, 1, 2].map(i => from[i] + (to[i] - from[i]) * t) as RGB;
}

/** The meter `time` seconds into the timeline. */
export function sampleMeterTimeline(segments: MeterSegment[], time: number, max: number, thresholds: number[]): MeterFrame {
  const segment = segments.find(s => time < s.start + s.duration) ?? segments[segments.length - 1];
  if (segment.kind === 'drain') {
    const t = Math.max(0, Math.min(1, (time - segment.start) / DRAIN_SECONDS));
    return meterFrame(segment.from + (segment.to - segment.from) * easeOut(t), max, thresholds);
  }
  // Paused on the old layer, emptied, while the color behind it brightens.
  const t = segment.kind === 'hold' ? 1 : Math.max(0, Math.min(1, (time - segment.start) / FLASH_SECONDS));
  return {
    hp: segment.hp,
    layer: segment.layer,
    fraction: 0,
    fillColor: FILL_COLORS[segment.layer],
    backColor: mix(NEXT_COLORS[segment.newLayer], FILL_COLORS[segment.newLayer], t),
  };
}
