import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  DEFAULT_GROUP_CARD_SETTINGS, GROUP_CARD_COLORS, GROUP_CARD_REWARDS, GROUP_CARD_STYLES, GROUP_CARDS_SETTING,
  normalizeGroupCardSettings, type GroupCardColors, type GroupCardOption, type GroupCardRewards, type GroupCardSettings as Settings,
} from '../../lib/groupCards/settings';
import { getSetting, setSetting } from '../db';

const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300';

const heading = 'text-xs font-bold text-white';
const hint = 'text-[10px] leading-tight text-green-200/50';

/** A row of choices, or a grid of them when each has a picture. */
function Choices<T extends string>({ label, choices, value, onChange, columns = choices.length, picture }: {
  label: string;
  choices: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
  columns?: number;
  picture?: (id: T) => ReactNode;
}) {
  const name = useId();
  return (
    <div
      className="flex flex-wrap justify-center gap-1 rounded-lg border border-white/10 bg-black/30 p-1"
      role="radiogroup"
      aria-label={label}
    >
      {choices.map(choice => (
        <label
          key={choice.id}
          style={{ width: `calc((100% - ${columns - 1} * 0.25rem) / ${columns})` }}
          className={`relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 text-center text-[10px] font-bold leading-tight transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-300 ${value === choice.id ? 'bg-emerald-600 text-white shadow' : 'text-green-100/60 hover:bg-white/5 hover:text-white'}`}
        >
          <input
            type="radio"
            name={name}
            checked={value === choice.id}
            onChange={() => onChange(choice.id)}
            className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
          />
          {picture?.(choice.id)}
          {choice.name}
        </label>
      ))}
    </div>
  );
}

const SWATCHES: Record<Exclude<GroupCardColors, 'auto'>, string> = {
  white: '#fcfcfc',
  // Sellbot, Cashbot, Lawbot and Bossbot.
  light: 'conic-gradient(#c7e9c3 25%, #c3d7f5 0 50%, #e3cbb3 0 75%, #e1c6ed 0)',
  dark: 'conic-gradient(#52754b 25%, #4d5e78 0 50%, #75644f 0 75%, #695076 0)',
};

function Swatch({ colors }: { colors: GroupCardColors }) {
  const background = colors === 'auto' ? 'linear-gradient(90deg, #fcfcfc 50%, #333 0)' : SWATCHES[colors];
  return <span className="h-4 w-4 rounded-full ring-1 ring-white/25" style={{ background }} aria-hidden="true" />;
}

/** A tiny card with the progress where it would be. */
function ProgressPicture({ rewards }: { rewards: GroupCardRewards }) {
  const text = (value: string) => (
    <>
      <text x="45" y="12" textAnchor="middle" fontSize="10" fontWeight="900" fill="#4ade80">{value}</text>
      <path d="M36 17h18" stroke="#fff" strokeOpacity=".25" strokeWidth="2.5" />
      <path d="M36 17h11" stroke="#4ade80" strokeWidth="2.5" />
    </>
  );
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-full max-w-15" fill="none" aria-hidden="true">
      <rect width="60" height="24" rx="4" fill="#0b2a1c" />
      <path d="M4 0h10v24H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z" fill="#fff" fillOpacity=".2" />
      <path d="M18 8h13M18 14h9" stroke="#fff" strokeOpacity=".4" strokeWidth="2.5" />
      {rewards === 'runs' && text('4')}
      {rewards === 'amount' && text('756')}
      {rewards === 'ring' && (
        <>
          <circle cx="46" cy="12" r="7" stroke="#fff" strokeOpacity=".25" strokeWidth="3" />
          <circle cx="46" cy="12" r="7" stroke="#4ade80" strokeWidth="3" pathLength="100" strokeDasharray="65 100" transform="rotate(-90 46 12)" />
        </>
      )}
      {rewards === 'bottom' && <><path d="M14 22.5h43" stroke="#fff" strokeOpacity=".25" strokeWidth="3" /><path d="M14 22.5h28" stroke="#4ade80" strokeWidth="3" /></>}
      {rewards === 'side' && <><path d="M55 4v16" stroke="#fff" strokeOpacity=".25" strokeWidth="4" /><path d="M55 9v11" stroke="#4ade80" strokeWidth="4" /></>}
    </svg>
  );
}

function Toggle({ id, label, description, on, onChange }: {
  id: string;
  label: string;
  description?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <div id={`${id}-label`} className={heading}>{label}</div>
        {description && <div id={`${id}-description`} className={`${hint} mt-0.5`}>{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={`${id}-label`}
        aria-describedby={description && `${id}-description`}
        onClick={() => onChange(!on)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ring-1 ring-white/10 ${focusRing} ${on ? 'bg-emerald-600' : 'bg-white/10'}`}
      >
        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

/** Picks the group card style, then shows the settings that style supports. */
export function GroupCardSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => {
    let closed = false;
    getSetting(GROUP_CARDS_SETTING)
      .then(saved => { if (!closed) setSettings(normalizeGroupCardSettings(saved)); })
      .catch(error => {
        console.error(error);
        if (!closed) setSettings(DEFAULT_GROUP_CARD_SETTINGS);
      });
    return () => { closed = true; };
  }, []);
  if (!settings) return null;

  const update = (change: Partial<Settings>) => {
    const next = { ...settings, ...change };
    setSettings(next);
    setSetting(GROUP_CARDS_SETTING, next).catch(console.error);
  };
  const style = GROUP_CARD_STYLES.find(({ id }) => id === settings.style)!;
  const supports = (option: GroupCardOption) => (style.options as readonly GroupCardOption[]).includes(option);

  return (
    <div className="flex flex-col gap-2.5 rounded-lg bg-black/20 p-2.5 border border-white/5">
      <div>
        <div className="text-sm font-bold text-white">Group Cards</div>
        <div className={`${hint} mt-0.5`}>{style.description}</div>
      </div>
      <Choices label="Group card style" choices={GROUP_CARD_STYLES} value={settings.style} onChange={id => update({ style: id })} />

      {supports('colors') && (
        <div className="flex flex-col gap-1.5">
          <div className={heading}>Colors</div>
          <Choices
            label="Group card colors"
            choices={GROUP_CARD_COLORS}
            value={settings.colors}
            onChange={colors => update({ colors })}
            picture={colors => <Swatch colors={colors} />}
          />
          {settings.colors === 'auto' && <div className={hint}>Light or Dark, to match Display Mode.</div>}
        </div>
      )}

      {supports('rewards') && (
        <div className="flex flex-col gap-1.5">
          <div className={heading}>Promotion Progress</div>
          <Choices
            label="Promotion progress on group cards"
            choices={GROUP_CARD_REWARDS}
            value={settings.rewards}
            onChange={rewards => update({ rewards })}
            columns={3}
            picture={rewards => <ProgressPicture rewards={rewards} />}
          />
          {settings.rewards !== 'off' && <div className={hint}>For the Toon selected in your Toon Tracker.</div>}
        </div>
      )}

      {supports('district') && (
        <Toggle id="group-cards-district" label="Show Districts" on={settings.district} onChange={district => update({ district })} />
      )}

      {supports('hideSetPlaces') && (
        <Toggle
          id="group-cards-set-places"
          label="Hide Set Locations"
          description="For bosses, facilities, racing and golf."
          on={settings.hideSetPlaces}
          onChange={hideSetPlaces => update({ hideSetPlaces })}
        />
      )}

      {supports('tight') && (
        <div className="flex items-center gap-2">
          <label htmlFor="group-cards-spacing" className={`${heading} mr-auto`}>Spacing</label>
          <span className={hint}>Roomy</span>
          <input
            id="group-cards-spacing"
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.tight}
            onChange={event => update({ tight: Number(event.target.value) })}
            aria-valuetext={`${settings.tight}% compact`}
            className="w-24 cursor-pointer accent-emerald-500"
          />
          <span className={hint}>Compact</span>
        </div>
      )}
    </div>
  );
}
