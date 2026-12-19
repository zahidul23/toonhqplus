import { useState } from 'react';
import { createPortal } from 'react-dom';
import { gags as gagsConfig } from '../../gags';
import { staticUrl } from '../../calculatorAssets';
import { useCalculatorPortal } from '../CalculatorPortal';
import { DEFAULT_ONE_LINER_ORDER_LEVEL, ONE_LINERS, ONE_LINER_ORDER_LEVELS, PERCENT_STATS, getDefaultOneLiner, getEditableOneLinerStats } from '../../oneLiners';
import type { OneLinerOverrides, OneLinerStat } from '../../oneLiners';

const toDisplay = (stat: OneLinerStat, value = 0) => PERCENT_STATS.includes(stat) ? Math.round(value * 100) : value;

const ORDER_LEVEL_HINTS: Record<number, string> = {
  0: 'Before level 1 gags',
  5.5: 'Between level 5 and 6 gags',
  8: 'After level 7 gags',
};

function StatInput({ label, value, defaultValue, onCommit }: {
  label: string;
  value: number;
  defaultValue: number;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [synced, setSynced] = useState(value);
  // Follow outside changes (such as Reset) without fighting the user's typing.
  if (value !== synced) {
    setSynced(value);
    setText(String(value));
  }
  const modified = value !== defaultValue;
  return <label className="flex min-w-0 flex-col gap-1">
    {/* Bottom-aligned so a label that wraps doesn't misalign its row. */}
    <span className="flex flex-1 items-end text-[10px] font-black uppercase leading-tight tracking-wide text-white/50">{label}</span>
    <input type="number" inputMode="decimal" min={0} value={text}
      onChange={(event) => {
        setText(event.target.value);
        const parsed = Number(event.target.value);
        if (event.target.value.trim() !== '' && Number.isFinite(parsed)) onCommit(parsed);
      }}
      onBlur={() => setText(String(value))}
      className={`w-full rounded-lg border bg-[#04140c] px-2 py-1.5 text-sm font-bold tabular-nums text-white outline-none focus:border-emerald-500 ${modified ? 'border-amber-500' : 'border-white/15'}`} />
    <span className={`text-[10px] font-bold ${modified ? 'text-amber-300' : 'text-white/40'}`}>Default {defaultValue}</span>
  </label>;
}

export function OneLinerSettings({ overrides, onChange, orderLevel, onOrderLevelChange, lureBoostsTrap, onLureBoostsTrapChange, onClose, onHide }: {
  overrides: OneLinerOverrides;
  onChange: (overrides: OneLinerOverrides) => void;
  /** Where one-liners act within their track, as a gag level. */
  orderLevel: number;
  onOrderLevelChange: (level: number) => void;
  /** Whether the Pocket Watch's Defense Down boosts the Trap it springs. */
  lureBoostsTrap: boolean;
  onLureBoostsTrapChange: (enabled: boolean) => void;
  onClose: () => void;
  /** Hide one-liners from the gag picker. */
  onHide: () => void;
}) {
  const root = useCalculatorPortal();
  const setStat = (trackId: string, stat: OneLinerStat, display: number) => {
    const defaults = getDefaultOneLiner(trackId);
    if (!defaults) return;
    const clamped = Math.max(stat === 'rounds' ? 1 : 0, stat === 'accuracy' ? Math.min(100, display) : display);
    const value = PERCENT_STATS.includes(stat) ? clamped / 100 : stat === 'rounds' ? Math.round(clamped) : clamped;
    const stats = { ...overrides[trackId], [stat]: value };
    if (value === defaults[stat]) delete stats[stat];
    onChange({ ...overrides, [trackId]: stats });
  };
  const resetTrack = (trackId: string) => {
    onChange({ ...overrides, [trackId]: {} });
    if (trackId === 'lure') onLureBoostsTrapChange(false);
  };
  const isModified = (trackId: string) => Object.keys(overrides[trackId] ?? {}).length > 0
    || (trackId === 'lure' && lureBoostsTrap);

  return createPortal(
    <div className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Customize one-liners"
        className="gag-calculator-tooltip flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col rounded-xl border border-white/15 bg-[#082718] p-4 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
        <div className="mb-1 flex items-center justify-between gap-3">
          <h3 className="text-lg font-black text-white">Customize One-Liners</h3>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => { onChange({}); onOrderLevelChange(DEFAULT_ONE_LINER_ORDER_LEVEL); onLureBoostsTrapChange(false); }}
              disabled={!Object.keys(ONE_LINERS).some(isModified) && orderLevel === DEFAULT_ONE_LINER_ORDER_LEVEL}
              className="cursor-pointer rounded-lg bg-red-700 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-white/30">Reset All</button>
            <button type="button" onClick={onClose}
              className="cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-white/20">Close</button>
          </div>
        </div>
        <p className="mb-3 text-xs font-medium text-white/50">One-liners are unreleased, so try other stats here. Changes apply right away and are saved in this browser only.</p>
        <div className="custom-scrollbar flex min-h-0 flex-col gap-2 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-white/10 bg-[#0c3622] p-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black leading-tight text-white">Gag Order</div>
              <div className="text-[11px] font-bold text-white/50">The gag level one-liners act at within their track.
                <span className={orderLevel === DEFAULT_ONE_LINER_ORDER_LEVEL ? '' : 'text-amber-300'}> Default {DEFAULT_ONE_LINER_ORDER_LEVEL}</span>
              </div>
            </div>
            <div role="radiogroup" aria-label="One-liner gag order" className="flex gap-1">
              {ONE_LINER_ORDER_LEVELS.map((level) => {
                const isActive = level === orderLevel;
                return <button key={level} type="button" role="radio" aria-checked={isActive} title={ORDER_LEVEL_HINTS[level]}
                  onClick={() => onOrderLevelChange(level)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-black uppercase ${isActive
                    ? level === DEFAULT_ONE_LINER_ORDER_LEVEL ? 'bg-emerald-700 text-white' : 'bg-amber-700 text-white'
                    : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'}`}>
                  Level {level}
                </button>;
              })}
            </div>
          </div>
          {Object.values(ONE_LINERS).map((oneLiner) => {
            const defaults = getDefaultOneLiner(oneLiner.trackId)!;
            const track = gagsConfig.find((candidate) => candidate.id === oneLiner.trackId);
            // Narrow: name and Reset share the top line, stats wrap below.
            // Wider: name, stats, then Reset in one row.
            return <div key={oneLiner.trackId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-white/10 bg-[#0c3622] p-3 sm:flex-nowrap">
              <div className="order-1 flex shrink-0 items-center gap-2 sm:w-44">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: track?.color }}>
                  <img src={staticUrl(`/external/static/assets/gags/${oneLiner.image}`)} alt="" className="h-9 w-9 object-contain drop-shadow-md" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black leading-tight text-white">{oneLiner.name}</div>
                  <div className="text-[11px] font-bold" style={{ color: track?.color }}>{track?.name}</div>
                </div>
              </div>
              <div className="order-3 grid w-full grid-cols-3 gap-2 sm:order-2 sm:w-auto sm:min-w-0 sm:flex-1">
                {getEditableOneLinerStats(oneLiner.trackId).map(({ stat, label }) => (
                  <StatInput key={stat} label={label}
                    value={toDisplay(stat, oneLiner[stat])}
                    defaultValue={toDisplay(stat, defaults[stat])}
                    onCommit={(value) => setStat(oneLiner.trackId, stat, value)} />
                ))}
                {oneLiner.trackId === 'lure' && <div className="col-span-full flex flex-col gap-1">
                  <span className="text-[10px] font-black uppercase leading-tight tracking-wide text-white/50">Apply Defense Down to trap damage?</span>
                  <div role="radiogroup" aria-label="Pocket Watch Defense Down on Trap" className="flex gap-1">
                    {[true, false].map((enabled) => {
                      const isActive = enabled === lureBoostsTrap;
                      return <button key={String(enabled)} type="button" role="radio" aria-checked={isActive}
                        onClick={() => onLureBoostsTrapChange(enabled)}
                        className={`flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-xs font-black uppercase ${isActive
                          ? enabled ? 'bg-amber-700 text-white' : 'bg-emerald-700 text-white'
                          : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'}`}>
                        {enabled ? 'Yes' : 'No'}
                      </button>;
                    })}
                  </div>
                  <span className={`text-[10px] font-bold ${lureBoostsTrap ? 'text-amber-300' : 'text-white/40'}`}>Default No</span>
                </div>}
              </div>
              <button type="button" onClick={() => resetTrack(oneLiner.trackId)} disabled={!isModified(oneLiner.trackId)}
                className="order-2 ml-auto cursor-pointer rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-black uppercase text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-white/30 sm:order-3 sm:ml-0">Reset</button>
            </div>;
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-white/10 pt-3">
          <p className="text-xs font-medium text-white/50">Not testing one-liners? Take them out of the gag picker.</p>
          <button type="button" onClick={onHide}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-black uppercase text-white hover:bg-emerald-600">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
            </svg>
            Hide One-Liners
          </button>
        </div>
      </div>
    </div>,
    root,
  );
}
