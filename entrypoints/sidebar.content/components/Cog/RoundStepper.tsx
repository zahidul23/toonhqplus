import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { COG_CHOICES, getSkelecogImage } from '../../CogCalculator';
import { DAMAGE_BONUS_KINDS, getDamageBonusKind } from '../../damageBonusKinds';
import type { CogStepEvent, SelectedGag, SimStep } from '../../CogCalculator';
import { staticUrl } from '../../calculatorAssets';
import { isClubPresident } from '../../facilityDamage';
import { useCalculatorPortal } from '../CalculatorPortal';

export type StepperGagInfo = { name: string; image: string; color: string; imageStyle?: CSSProperties };
export type StepperRound = {
  roundIndex: number;
  steps: SimStep[];
};

const percent = (value: number) => `${Math.round(value * 100)}%`;
// Toon #1 is the rightmost laff meter, which is the last gag slot.
const TOON_SLOTS = 4;
const SUPERVISOR_COLOR = '#f59e0b';

function StatusChip({ icon, label, className }: { icon?: string; label: string; className: string }) {
  return <span className={`flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-black uppercase leading-none text-white ${className}`}>
    {icon && <img src={staticUrl(`/images/statuses/${icon}`)} alt="" className="h-3 w-3 object-contain" />}
    {label}
  </span>;
}

type StepPosition = { round: number; step: number };

const getRemoteHits = (step: SimStep) => step.cogs.flatMap((cog, idx) => cog.landed > 0 ? [idx] : []);
const getLureEnds = (before: SimStep | undefined, end: SimStep) =>
  end.cogs.flatMap((cog, idx) => before?.cogs[idx]?.isLured && !cog.isLured && !cog.isDead ? [idx] : []);

/** One line per kind of event, naming every Cog it happened to. Trap springs show as gag rows instead. */
const EVENT_TEXT: Array<[CogStepEvent, (names: string) => string]> = [
  ['trapCancelled', (names) => `Traps cancel out on ${names}.`],
  ['trapNotSet', (names) => `Trap can't be set on ${names}: already lured or trapped.`],
  ['lureNoEffect', (names) => `Lure has no effect on ${names}: already lured.`],
  ['miss', (names) => `Drop misses ${names}.`],
  ['instaKill', (names) => `Pink Slip fires ${names}.`],
  ['immune', (names) => `${names}: immune (Witness Protection), no damage.`],
  ['remoteExpired', (names) => `Remote runs out on ${names} and hurts it.`],
  ['remoteWoke', (names) => `Remote wakes ${names} from Lure.`],
  ['immunityStart', (names) => `${names} gains Witness Protection: immune until a supporting Cog is defeated.`],
  ['immunityEnd', (names) => `${names} loses Witness Protection.`],
  ['firedUpEnd', (names) => `Fired Up wears off ${names}.`],
  ['attentiveEnd', (names) => `Attentive wears off ${names}.`],
];

/** What a step changes that its damage and statuses don't explain on their own. */
function getStepNotes(before: SimStep | undefined, step: SimStep, cogName: (idx: number) => string): string[] {
  const notes: string[] = [];
  if (step.kind === 'remote') {
    const hits = getRemoteHits(step);
    if (hits.length) notes.push(`Remotes deal damage to ${hits.map(cogName).join(', ')}.`);
  }
  EVENT_TEXT.forEach(([event, text]) => {
    const names = step.cogs.flatMap((cog, idx) => cog.events.includes(event) ? [cogName(idx)] : []);
    if (names.length) notes.push(text(names.join(', ')));
  });
  if (step.kind === 'gag' && before) {
    step.cogs.forEach((cog, idx) => {
      if (!isClubPresident(cog.cogId)) return;
      const supportFell = step.cogs.some((other, otherIdx) => otherIdx !== idx && other.isDead && !before.cogs[otherIdx]?.isDead);
      if (cog.isDead && !before.cogs[idx]?.isDead) notes.push(`${cogName(idx)} is Off Limits: she can't be hit.`);
      else if (!cog.isDead && supportFell && cog.defenseDown > (before.cogs[idx]?.defenseDown ?? 0)) {
        notes.push(`A supporting Cog fell: ${cogName(idx)}'s Defense Down rises to ${percent(cog.defenseDown)}.`);
      }
    });
  }
  // Attentive Cogs wake before the supervisor moves; a move's own target says so in its line.
  if (step.kind === 'supervisor') {
    const lureEnds = getLureEnds(before, step).filter((idx) => !step.cogs[idx].isHit);
    if (lureEnds.length) notes.push(`Lure wears off for ${lureEnds.map(cogName).join(', ')}.`);
  }
  if (step.kind === 'end') {
    const lureEnds = getLureEnds(before, step);
    if (lureEnds.length) notes.push(`Lure wears off for ${lureEnds.map(cogName).join(', ')}.`);
    if (step.bullMarketNext !== undefined && step.bullMarketNext !== step.bullMarket) {
      notes.push(step.bullMarketNext > 0
        ? `Bull Market: every Cog gets Defense Down ${percent(step.bullMarketNext)} next round.`
        : 'Bull Market ends next round.');
    }
  }
  return notes;
}

const stepCogName = (step: SimStep) => (idx: number) =>
  step.cogs[idx] ? getStepCogLabel(step.cogs[idx].cogId, step.cogs[idx].isV2) : `Cog ${idx + 1}`;

/** Whether a step past the gags shows anything happening. */
function hasEvents(before: SimStep | undefined, step: SimStep) {
  if (step.kind === 'supervisor' && step.actions?.length) return true;
  return getStepNotes(before, step, stepCogName(step)).length > 0;
}

type VisibleRound = StepperRound & {
  /** The simulation step before each shown step, for describing the round end. */
  previous: Array<SimStep | undefined>;
};

/**
 * Leave out steps that show nothing new: a round's start repeats the previous
 * round's end, so only the first round keeps it, and Remotes, the supervisor
 * and the round's end are shown only when something happens. A round with
 * nothing at all keeps its start.
 */
function getVisibleRounds(rounds: StepperRound[]): VisibleRound[] {
  return rounds.map((round, roundPos) => {
    const shown: Array<{ step: SimStep; previous: SimStep | undefined }> = round.steps.flatMap((step, idx) => {
      const previous = round.steps[idx - 1];
      const keep = step.kind === 'gag'
        || (step.kind === 'start' && roundPos === 0)
        || (step.kind !== 'start' && hasEvents(previous, step));
      return keep ? [{ step, previous }] : [];
    });
    if (!shown.length && round.steps[0]) shown.push({ step: round.steps[0], previous: undefined });
    return { ...round, steps: shown.map((entry) => entry.step), previous: shown.map((entry) => entry.previous) };
  });
}

/** One step forward or back; Next and Prev carry on into the neighbouring round. */
function stepBy(rounds: StepperRound[], current: StepPosition, delta: 1 | -1): StepPosition {
  const lastStep = (rounds[current.round]?.steps.length ?? 1) - 1;
  if (delta === 1) {
    if (current.step < lastStep) return { ...current, step: current.step + 1 };
    return current.round < rounds.length - 1 ? { round: current.round + 1, step: 0 } : current;
  }
  if (current.step > 0) return { ...current, step: current.step - 1 };
  return current.round > 0 ? { round: current.round - 1, step: rounds[current.round - 1].steps.length - 1 } : current;
}

const STEP_TITLES = { start: 'Start of round', remote: 'Remotes', end: 'End of round' };

const START_TEXT = 'Cogs as the round begins. Gags follow in game order: by track, then lower gags first, then the rightmost Toon first.';

/** A Cog's name, matching the simulation's action text. */
function getStepCogLabel(cogId: string, isV2: boolean) {
  const choice = COG_CHOICES.find((candidate) => candidate.id === cogId);
  if (!choice) return 'Cog';
  return choice.type === 'normal' ? `Level ${choice.id}${isV2 ? ' 2.0' : ''}` : choice.label;
}

const getCogImage = (cogId: string, activePreset: string | null) => {
  const choice = COG_CHOICES.find((candidate) => candidate.id === cogId);
  return (choice?.type === 'normal' ? getSkelecogImage(activePreset) : choice?.img) as string | undefined;
};

/**
 * Steps through the facility simulation round by round: the first round's
 * start, each round's gags in game order (gags whose damage lands together
 * share a step), then Remotes, the supervisor's move and the end of a round
 * when something happens there.
 */
export function RoundStepper({ rounds: allRounds, initialRound, activePreset, getHealthColor, getGagInfo, onClose }: {
  rounds: StepperRound[];
  /** Position in `rounds` to open at. */
  initialRound: number;
  activePreset: string | null;
  getHealthColor: (percentage: number) => string;
  getGagInfo: (gag: NonNullable<SelectedGag>) => StepperGagInfo | null;
  onClose: () => void;
}) {
  const root = useCalculatorPortal();
  const [position, setPosition] = useState<StepPosition>({ round: initialRound, step: 0 });
  const rounds = useMemo(() => getVisibleRounds(allRounds), [allRounds]);

  useEffect(() => {
    // On the document, so Escape closes only this view and not the Shticker Book.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
      else if (event.key === 'ArrowLeft') setPosition((current) => stepBy(rounds, current, -1));
      else if (event.key === 'ArrowRight') setPosition((current) => stepBy(rounds, current, 1));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [rounds, onClose]);

  const round = rounds[position.round];
  const step = round?.steps[position.step];
  if (!round || !step) return null;
  const { roundIndex, steps, previous } = round;
  const hasGags = steps.some((candidate) => candidate.kind === 'gag');
  const stepIdx = position.step;
  const isFirst = position.round === 0 && stepIdx === 0;
  const isLast = position.round === rounds.length - 1 && stepIdx === steps.length - 1;
  const crossesRound = stepIdx === steps.length - 1 && !isLast;
  const stepGags = step.gags.flatMap(({ gag, slot }) => {
    const info = getGagInfo(gag);
    return info ? [{ gag, slot, info }] : [];
  });
  // Gags in one step share a track, so its color marks the Cogs they hit.
  const hitColor = step.kind === 'supervisor' ? SUPERVISOR_COLOR : stepGags[0]?.info.color;
  const cogName = stepCogName(step);
  const notes = step.kind === 'start' ? [] : getStepNotes(previous[stepIdx], step, cogName);
  // Traps the step's Lure springs, shown like the gags that act.
  const sprungTraps = step.kind === 'gag' ? step.cogs.flatMap((cog, idx) => cog.events.includes('trapSprung')
    ? [{ idx, info: cog.trapGag ? getGagInfo(cog.trapGag) : null }] : []) : [];

  return createPortal(
    <div className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div role="dialog" aria-label={`Round ${roundIndex + 1} step by step`}
        className="gag-calculator-tooltip flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-xl border border-white/15 bg-[#082718] p-4 shadow-2xl"
        onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-black text-white">Round {roundIndex + 1}
            <span className="ml-2 text-xs font-bold text-white/50">Step {stepIdx + 1} of {steps.length}</span>
          </h3>
          <button type="button" onClick={onClose}
            className="cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-white/20">Close</button>
        </div>

        {/* Round tabs, then the round's steps; the steps take their own line when narrow. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {rounds.length > 1 && <div className="flex flex-wrap gap-1">
          {rounds.map((candidate, idx) => (
            <button key={candidate.roundIndex} type="button" onClick={() => setPosition({ round: idx, step: 0 })}
              aria-current={idx === position.round ? 'step' : undefined}
              className={`cursor-pointer rounded-md px-2 py-1 text-[10px] font-black uppercase ${idx === position.round
                ? 'bg-emerald-700 text-white'
                : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'}`}>
              Round {candidate.roundIndex + 1}
            </button>
          ))}
        </div>}
          <div className="flex flex-wrap items-center gap-1.5 px-0.5">
            {steps.map((candidate, idx) => {
              const color = candidate.kind === 'supervisor' ? SUPERVISOR_COLOR : candidate.gags[0] ? getGagInfo(candidate.gags[0].gag)?.color : undefined;
              return <button key={idx} type="button" onClick={() => setPosition({ round: position.round, step: idx })} aria-label={`Step ${idx + 1}`} aria-current={idx === stepIdx ? 'step' : undefined}
                className={`h-2.5 w-2.5 cursor-pointer rounded-full transition-transform ${idx === stepIdx ? 'scale-125 ring-2 ring-white' : 'opacity-60 hover:opacity-100'}`}
                style={{ backgroundColor: color ?? '#94a3b8' }} />;
            })}
          </div>
        </div>

        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-white/10 bg-[#0c3622] p-2">
          {step.kind === 'gag' && stepGags.length ? (
            <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex min-w-0 flex-wrap gap-x-4 gap-y-2">
              {stepGags.map(({ gag, slot, info }) => (
                <div key={slot} className="flex min-w-0 items-center gap-2">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: info.color }}>
                    <img src={info.image} alt="" className="h-10 w-10 object-contain drop-shadow-md" style={info.imageStyle} />
                    {gag.variant === 'organic' && (
                      <img src={staticUrl('/external/static/assets/gags/ttr/organic.webp')} alt="Organic"
                        className="absolute -right-2 -top-2 z-10 h-5 w-5 object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,1)]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">{info.name}</div>
                    <div className="truncate text-[11px] font-bold text-white/70">
                      <span className="text-white/50">Toon {TOON_SLOTS - slot}</span> → {gag.target === 'all' ? 'All Cogs' : cogName(gag.targetIdx ?? 0)}
                    </div>
                  </div>
                </div>
              ))}
              {sprungTraps.map(({ idx, info }) => (
                <div key={`trap-${idx}`} className="flex min-w-0 items-center gap-2">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: info?.color ?? '#c2410c' }}>
                    <img src={info?.image ?? staticUrl('/images/statuses/Statuseffect_trapped.webp')} alt="" className="h-10 w-10 object-contain drop-shadow-md" style={info?.imageStyle} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">{info?.name ?? 'Trap'}
                      <span className="ml-2 text-[11px] font-bold text-white/50">Trap springs</span>
                    </div>
                    <div className="truncate text-[11px] font-bold text-white/70">
                      → {cogName(idx)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {notes.map((note) => <div key={note} className="text-[11px] font-bold text-orange-300">{note}</div>)}
            </div>
          ) : step.kind === 'supervisor' ? (
            <div className="flex min-w-0 flex-col gap-2">
              {step.actions?.map((action, idx) => {
                const image = getCogImage(action.cogId, activePreset);
                return (
                  <div key={idx} className={`flex min-w-0 items-center gap-2 ${action.blocked ? 'opacity-60' : ''}`}>
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2" style={{ borderColor: SUPERVISOR_COLOR }}>
                      {image && <img src={image} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white">{action.name}
                        <span className="ml-2 text-[11px] font-bold text-white/50">{getStepCogLabel(action.cogId, false)}</span>
                      </div>
                      <div className={`text-[11px] font-bold ${action.blocked ? 'text-white/50' : 'text-amber-300'}`}>{action.detail}</div>
                    </div>
                  </div>
                );
              })}
              {notes.map((note) => <div key={note} className="text-[11px] font-bold text-orange-300">{note}</div>)}
            </div>
          ) : (
            <div>
              <div className="text-sm font-black text-white">{STEP_TITLES[step.kind as keyof typeof STEP_TITLES]}</div>
              {step.kind === 'start'
                ? <div className="text-[11px] font-bold text-white/50">{hasGags ? START_TEXT : 'No gags are used and nothing else happens this round.'}</div>
                : (notes.length ? notes : ['Nothing else happens this round.']).map((note) => <div key={note} className="text-[11px] font-bold text-white/70">{note}</div>)}
            </div>
          )}
          {step.damageUp > 0 && <span className="ml-auto shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black uppercase text-white" style={{ backgroundColor: DAMAGE_BONUS_KINDS[4].color }}>
            Damage Up {percent(step.damageUp)}
          </span>}
        </div>

        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${step.cogs.length}, minmax(0, 1fr))` }}>
          {step.cogs.map((stepCog, idx) => {
            const cogImage = getCogImage(stepCog.cogId, activePreset);
            const isPresident = isClubPresident(stepCog.cogId);
            const maxHp = stepCog.maxHp || 1;
            const outerHp = stepCog.isV2 ? Math.max(0, stepCog.remainingHp - maxHp) : 0;
            const innerHp = Math.min(maxHp, stepCog.remainingHp);
            const showOuter = stepCog.isV2 && outerHp > 0;
            const hpPercent = ((showOuter ? outerHp : innerHp) / maxHp) * 100;
            const bonusTotal = stepCog.bonuses.reduce((sum, bonus) => sum + bonus.amount, 0);
            return (
              <div key={idx} className="flex min-w-0 flex-col gap-1">
                <div className={`relative aspect-square w-full overflow-hidden rounded-lg border bg-black/40 transition-shadow ${stepCog.isHit ? 'border-transparent' : 'border-white/10'} ${stepCog.isDead ? 'grayscale opacity-40' : ''}`}
                  style={stepCog.isHit && hitColor ? { boxShadow: `0 0 0 3px ${hitColor}` } : undefined}>
                  {cogImage && <img src={cogImage} alt="" className="absolute inset-0 h-full w-full object-cover"
                    style={stepCog.isSummoned ? { filter: 'sepia(1) saturate(5.5) hue-rotate(-45deg) brightness(0.92)' } : undefined} />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
                  {stepCog.isV2 && <div className="absolute right-0 top-0 rounded-bl bg-fuchsia-600 px-1 py-0.5 text-[7px] font-black uppercase tracking-widest text-white">v2.0</div>}
                  {stepCog.isDead && <div className="absolute inset-0 flex items-center justify-center">
                    {/* At 0 health the Club President stays in battle but can't be targeted (Presidential Protection). */}
                    <span className={`text-xs font-black uppercase ${isPresident ? 'text-amber-400' : 'text-red-500'} [text-shadow:_0_1px_4px_rgb(0_0_0_/_100%)]`}>{isPresident ? 'Off Limits' : 'Defeated'}</span>
                  </div>}
                  <span className="absolute inset-x-0 bottom-0 truncate px-1 py-1 text-center text-[11px] font-black text-white">{cogName(idx)}</span>
                </div>
                <div className="flex h-5 items-baseline justify-center gap-1 tabular-nums">
                  {stepCog.landed > 0 && <span className="text-sm font-black text-red-500">-{stepCog.landed}</span>}
                  {!!stepCog.healed && <span className="text-sm font-black text-lime-400">+{stepCog.healed}</span>}
                </div>
                <div className="relative h-4 w-full overflow-hidden rounded bg-white/5">
                  <div className={`absolute inset-y-0 left-0 transition-[width] duration-300 ${showOuter ? 'bg-fuchsia-500' : getHealthColor(hpPercent)}`} style={{ width: `${hpPercent}%` }} />
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black tabular-nums text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                    {showOuter ? outerHp : innerHp} / {maxHp}
                  </span>
                </div>
                {bonusTotal > 0 && <div className="flex flex-wrap justify-center gap-x-1 text-[9px] font-bold tabular-nums">
                  <span className="text-white/65">{stepCog.landed - bonusTotal}</span>
                  {[...stepCog.bonuses]
                    .sort((a, b) => DAMAGE_BONUS_KINDS.indexOf(getDamageBonusKind(a.label)) - DAMAGE_BONUS_KINDS.indexOf(getDamageBonusKind(b.label)))
                    .map((bonus) => <span key={bonus.label} title={bonus.label} style={{ color: getDamageBonusKind(bonus.label).color }}>+{bonus.amount}</span>)}
                </div>}
                <div className="flex min-h-4 flex-wrap justify-center gap-0.5">
                  {stepCog.isLured && <StatusChip icon="Statuseffect_lured.webp" label="Lured" className="bg-emerald-700" />}
                  {stepCog.isTrapped && <StatusChip icon="Statuseffect_trapped.webp" label="Trapped" className="bg-orange-700" />}
                  {stepCog.isImmune && <StatusChip icon="Statuseffect_immunity.webp" label="Immune" className="bg-gray-600" />}
                  {stepCog.isAttentive && <StatusChip icon="Statuseffect_attentive.webp" label="Attentive" className="bg-blue-700" />}
                  {stepCog.hasRemote && <StatusChip icon="Statuseffect_remotedmg.webp" label="Remote" className="bg-violet-700" />}
                  {stepCog.defenseDown > 0 && <StatusChip icon="Statuseffect_defensedown.webp" label={percent(stepCog.defenseDown)} className="bg-red-800" />}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setPosition((current) => stepBy(rounds, current, -1))} disabled={isFirst}
            className="cursor-pointer whitespace-nowrap rounded-lg bg-white/10 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-white/30">◀ Prev</button>
          <button type="button" onClick={() => setPosition((current) => stepBy(rounds, current, 1))} disabled={isLast}
            className="cursor-pointer whitespace-nowrap rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-white/30">
            {crossesRound ? `Round ${rounds[position.round + 1].roundIndex + 1} ▶` : 'Next ▶'}
          </button>
        </div>
      </div>
    </div>,
    root,
  );
}
