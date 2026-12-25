import { useEffect, useState } from 'react';
import {
  DEFAULT_GROUP_CARD_SETTINGS, GROUP_CARD_COLORS, GROUP_CARD_STYLES, GROUP_CARDS_SETTING,
  normalizeGroupCardSettings, type GroupCardOption, type GroupCardSettings as Settings,
} from '../../lib/groupCards/settings';
import { getSetting, setSetting } from '../db';

const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300';

function Choices<T extends string>({ label, choices, value, onChange }: {
  label: string;
  choices: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex w-full flex-wrap gap-0.5 rounded-lg border border-white/10 bg-black/30 p-0.5" role="radiogroup" aria-label={label}>
      {choices.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={`min-w-0 flex-1 cursor-pointer rounded-md px-1.5 py-1.5 text-[10px] font-bold transition-all ${focusRing} ${value === id ? 'bg-emerald-600 text-white shadow' : 'text-green-100/60 hover:bg-white/5 hover:text-white'}`}
        >
          {name}
        </button>
      ))}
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
      <div className="flex flex-col">
        <div className="text-sm font-bold text-white">Group Cards</div>
        <div className="text-[10px] text-green-200/50 leading-tight mt-0.5">{style.description}</div>
      </div>
      <Choices label="Group card style" choices={GROUP_CARD_STYLES} value={settings.style} onChange={id => update({ style: id })} />

      {supports('colors') && (
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-bold text-white">Colors</div>
          <Choices label="Group card colors" choices={GROUP_CARD_COLORS} value={settings.colors} onChange={colors => update({ colors })} />
          <div className="text-[10px] text-green-200/50 leading-tight">Light and Dark use each department's colors. Auto follows Display Mode.</div>
        </div>
      )}

      {supports('district') && (
        <div className="flex items-center justify-between">
          <div id="group-cards-district-label" className="text-xs font-bold text-white">Show Districts</div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.district}
            aria-labelledby="group-cards-district-label"
            onClick={() => update({ district: !settings.district })}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ring-1 ring-white/10 ${focusRing} ${settings.district ? 'bg-emerald-600' : 'bg-white/10'}`}
          >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.district ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
        </div>
      )}

      {supports('tight') && (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-white">Tightness: {settings.tight}%</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={settings.tight}
            onChange={event => update({ tight: Number(event.target.value) })}
            className="w-full cursor-pointer accent-emerald-500"
          />
        </label>
      )}
    </div>
  );
}
