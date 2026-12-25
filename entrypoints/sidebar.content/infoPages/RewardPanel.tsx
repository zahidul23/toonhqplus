import { useEffect, useRef, useState } from 'react';
import { averageText, payoutChart, payoutRun, type PayoutRun } from '../../lib/groupCards/payoutChart';
import { handlePayoutChartKey, watchPayoutCharts } from '../../lib/groupCards/payoutChartInput';
import type { Facility } from './data';
import { Panel, tableClass, TYPE_COLORS } from './parts';

/** What the rows of the table stand for. Only Factories have battles that can be skipped one by one. */
const rowsFor = (facility: Facility): { label: string; battles: Parameters<typeof payoutRun>[1] }[] => facility.dept === 'sell'
  ? [
    { label: 'Long', battles: 'full' },
    ...[1, 2, 3, 4, 5].map(skips => ({ label: `${skips} skip${skips === 1 ? '' : 's'}`, battles: 6 - skips })),
    { label: 'Short', battles: 'shorter' },
  ]
  : [{ label: 'Full', battles: 'full' }, { label: 'Minimal', battles: 'shorter' }];

function PayoutGraph({ run }: { run: PayoutRun }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) watchPayoutCharts(box.current); }, []);
  return (
    <div
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={`How often a ${run.name} gives each amount. Use the arrow keys to read it.`}
      onKeyDown={event => { if (box.current) handlePayoutChartKey(box.current, event.nativeEvent); }}
      className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-(--dept)"
      dangerouslySetInnerHTML={{ __html: payoutChart(run.payout) }}
    />
  );
}

/** Average rewards, with a graph of the run that is picked or pointed at. */
export function RewardPanel({ facility }: { facility: Facility }) {
  const rows = rowsFor(facility).map(({ label, battles }) => ({ label, runs: facility.types.map(({ id }) => payoutRun(id, battles)) }));
  const [picked, setPicked] = useState([0, 1]);
  const [pointed, setPointed] = useState<number[] | null>(null);
  const [row, column] = pointed ?? picked;
  const run = rows[row].runs[column];

  return (
    <Panel title={facility.rewardLabel} hint="Pick an amount to see its graph">
      <table className={tableClass} onMouseLeave={() => setPointed(null)}>
        <thead>
          <tr><th>Average</th>{facility.types.map(({ shortName }, i) => <th key={shortName} className={`w-28 text-center ${TYPE_COLORS[i]}`}>{shortName}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(({ label, runs }, r) => (
            <tr key={label}>
              <td className="py-1! font-semibold">{label}</td>
              {runs.map((option, c) => (
                <td key={option.name} className="py-1!">
                  <button
                    type="button"
                    aria-pressed={picked[0] === r && picked[1] === c}
                    aria-label={`${option.name}: ${averageText([option])} ${facility.rewardLabel}`}
                    onClick={() => setPicked([r, c])}
                    onMouseEnter={() => setPointed([r, c])}
                    className={`w-full rounded-md py-1 text-center text-base font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${picked[0] === r && picked[1] === c ? 'bg-(--dept) text-black' : `${TYPE_COLORS[c]} hover:bg-white/10`}`}
                  >
                    {averageText([option])}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 border-t border-white/8 pt-3 pb-1.5">
        <h6 className="text-sm font-bold">{run.name}</h6>
        <PayoutGraph run={run} />
      </div>
    </Panel>
  );
}
