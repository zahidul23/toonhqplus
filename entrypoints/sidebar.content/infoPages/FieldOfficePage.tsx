import { useState } from 'react';
import { FIELD_OFFICE, type StarSection } from './data';
import { Banner, InfoPage, Panel, RowName, tableClass } from './parts';

/** One column for each star, with the chosen one standing out. */
function StarTable({ section, star, onPick }: { section: StarSection; star: number; onPick: (star: number) => void }) {
  return (
    <table className={tableClass}>
      <thead>
        <tr>
          <th />
          {[1, 2, 3, 4].map(n => (
            <th key={n} className="w-16 p-0! text-center">
              <button type="button" onClick={() => onPick(n)} aria-label={`${n} star`} aria-pressed={n === star}
                className={`w-full rounded-t-md py-1.5 cursor-pointer ${n === star ? 'bg-[#24543f] text-yellow-300' : 'hover:text-white'}`}>{n}★</button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {section.rows.map(({ name, note, values, color = section.color }) => (
          <tr key={name}>
            <td className="pr-2"><RowName name={name.replace('-', '\u2011')} note={note} /></td>
            {values.map((value, i) => (
              <td key={i} className={`px-0! text-center ${color} ${i + 1 === star ? 'bg-[#24543f] font-black' : 'opacity-75'}`}>{value}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FieldOfficePage() {
  const [star, setStar] = useState(4);
  const [boiler, moves, jokes, ...minigames] = FIELD_OFFICE.sections;
  const panels = (sections: StarSection[]) => sections.map(section => (
    <Panel key={section.title} title={section.title} hint={section.hint} color={section.color}><StarTable section={section} star={star} onPick={setStar} /></Panel>
  ));

  return (
    <InfoPage dept="sell">
      <Banner
        image={FIELD_OFFICE.images[star - 1]}
        title="Sellbot Field Office"
        facts={(
          <div className="mt-2 flex gap-2 [text-shadow:none]" role="group" aria-label="Difficulty">
            {FIELD_OFFICE.merits.map((merits, i) => (
              <button
                key={merits}
                type="button"
                aria-pressed={star === i + 1}
                onClick={() => setStar(i + 1)}
                className={`rounded-lg px-3 py-1.5 text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${star === i + 1 ? 'bg-(--dept) text-black' : 'bg-[#3a2b43] hover:bg-[#2c2033]'}`}
              >
                <span className={`block text-xs leading-4 ${star === i + 1 ? '' : 'text-yellow-300'}`} aria-label={`${i + 1} star`}>{'★'.repeat(i + 1)}</span>
                <span className="block text-sm font-bold whitespace-nowrap">~{merits.toLocaleString()} Merits</span>
              </button>
            ))}
          </div>
        )}
      />
      <div className="grid items-start gap-4 @4xl:grid-cols-2">
        <div className="space-y-4">{panels([boiler, moves])}</div>
        <div className="space-y-4">{panels([jokes, ...minigames])}</div>
      </div>
    </InfoPage>
  );
}
