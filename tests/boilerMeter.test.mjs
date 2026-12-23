import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLINKING, DRAIN_SECONDS, FILL_COLORS, FLASH_SECONDS, HOLD_SECONDS, NEXT_COLORS, THRESHOLDS, THRESHOLDS_4_STAR,
  buildMeterTimeline, easeOut, getBoilerPhase, getHealthLayer, meterFrame, sampleMeterTimeline, timelineDuration,
} from '../entrypoints/sidebar.content/bossMeter.ts';

const MAX = 1000;

test('a layer holds HP above its lower threshold', () => {
  assert.equal(getHealthLayer(1000, MAX, THRESHOLDS), 0);
  assert.equal(getHealthLayer(851, MAX, THRESHOLDS), 0);
  assert.equal(getHealthLayer(850, MAX, THRESHOLDS), 1);
  assert.equal(getHealthLayer(300, MAX, THRESHOLDS), 3);
  assert.equal(getHealthLayer(50, MAX, THRESHOLDS), BLINKING);
  assert.equal(getHealthLayer(0, MAX, THRESHOLDS), 5);
  assert.equal(getHealthLayer(450, MAX, THRESHOLDS_4_STAR), 3);
});

test('the meter at rest fills its layer and shows the next color behind', () => {
  const frame = meterFrame(750, MAX, THRESHOLDS);
  assert.equal(frame.layer, 1);
  assert.ok(Math.abs(frame.fraction - 0.5) < 1e-9);
  assert.deepEqual(frame.fillColor, FILL_COLORS[1]);
  assert.deepEqual(frame.backColor, NEXT_COLORS[2]);
  // The red layer keeps draining under 5%, over a dark grey back.
  const low = meterFrame(30, MAX, THRESHOLDS);
  assert.equal(low.layer, BLINKING);
  assert.ok(Math.abs(low.fraction - 0.1) < 1e-9);
  assert.deepEqual(low.backColor, NEXT_COLORS[BLINKING]);
});

test('easeOut matches Panda3D', () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.equal(easeOut(0.5), (1.5 - 0.125) / 2);
});

test('damage through green, yellow and orange pauses at each new color', () => {
  const timeline = buildMeterTimeline(1000, 200, MAX, THRESHOLDS);
  assert.deepEqual(timeline.map(s => s.kind), [
    'drain', 'flash', 'hold', 'drain', 'flash', 'hold', 'drain', 'flash', 'hold', 'drain',
  ]);
  assert.deepEqual(timeline.filter(s => s.kind === 'flash').map(s => [s.hp, s.layer, s.newLayer]), [
    [850, 0, 1], [650, 1, 2], [300, 2, 3],
  ]);
  // Each drain eases toward the final HP and is cut off at the next color.
  const drains = timeline.filter(s => s.kind === 'drain');
  assert.deepEqual(drains.map(s => [s.from, s.to]), [[1000, 200], [850, 200], [650, 200], [300, 200]]);
  assert.equal(drains[3].duration, DRAIN_SECONDS);
  for (const drain of drains.slice(0, 3)) {
    const end = drain.from + (drain.to - drain.from) * easeOut(drain.duration / DRAIN_SECONDS);
    const next = timeline[timeline.indexOf(drain) + 1];
    assert.ok(Math.abs(end - next.hp) < 1e-6);
  }

  const duration = timelineDuration(timeline);
  assert.ok(Math.abs(duration - (drains.reduce((sum, s) => sum + s.duration, 0) + 3 * (FLASH_SECONDS + HOLD_SECONDS))) < 1e-9);
  assert.equal(sampleMeterTimeline(timeline, duration, MAX, THRESHOLDS).hp, 200);
  assert.equal(sampleMeterTimeline(timeline, 0, MAX, THRESHOLDS).hp, 1000);
});

test('the paused meter brightens the color behind it to the new layer', () => {
  const timeline = buildMeterTimeline(1000, 500, MAX, THRESHOLDS);
  const flash = timeline[1];
  const start = sampleMeterTimeline(timeline, flash.start, MAX, THRESHOLDS);
  assert.equal(start.layer, 0);
  assert.equal(start.fraction, 0);
  assert.deepEqual(start.backColor, NEXT_COLORS[1]);
  const middle = sampleMeterTimeline(timeline, flash.start + FLASH_SECONDS / 2, MAX, THRESHOLDS);
  assert.deepEqual(middle.backColor, [(178.5 + 255) / 2, (178.5 + 255) / 2, 0]);
  const hold = sampleMeterTimeline(timeline, timeline[2].start + 0.1, MAX, THRESHOLDS);
  assert.deepEqual(hold.backColor, FILL_COLORS[1]);
  // Then the yellow layer drains from full.
  const resumed = sampleMeterTimeline(timeline, timeline[3].start, MAX, THRESHOLDS);
  assert.equal(resumed.layer, 1);
  assert.equal(resumed.fraction, 1);
});

test('4 star Boilers pause at their own thresholds', () => {
  const timeline = buildMeterTimeline(1000, 400, MAX, THRESHOLDS_4_STAR);
  assert.deepEqual(timeline.filter(s => s.kind === 'flash').map(s => s.hp), [900, 700, 450]);
});

test('reaching 5% or defeating the Boiler does not pause', () => {
  assert.deepEqual(buildMeterTimeline(200, 20, MAX, THRESHOLDS).map(s => s.kind), ['drain']);
  assert.deepEqual(buildMeterTimeline(200, 0, MAX, THRESHOLDS).map(s => s.kind), ['drain']);
});

test('healing drains straight back up', () => {
  assert.deepEqual(buildMeterTimeline(200, 1000, MAX, THRESHOLDS).map(s => s.kind), ['drain']);
  assert.deepEqual(buildMeterTimeline(500, 500, MAX, THRESHOLDS), []);
});

test('the phase badge counts the rounds left in the current phase', () => {
  const rounds = ['neutral', 'neutral', 'fired_up', 'fired_up', 'fired_up', 'defense', 'defense', 'defense', 'meltdown']
    .map(roundType => ({ roundType }));
  assert.deepEqual(getBoilerPhase(rounds, 0), { phase: null, phaseTurns: 0 });
  assert.deepEqual(getBoilerPhase(rounds, 2), { phase: 'fired_up', phaseTurns: 3 });
  assert.deepEqual(getBoilerPhase(rounds, 4), { phase: 'fired_up', phaseTurns: 1 });
  assert.deepEqual(getBoilerPhase(rounds, 6), { phase: 'defense', phaseTurns: 2 });
  assert.deepEqual(getBoilerPhase(rounds, -1), { phase: null, phaseTurns: 0 });
});
