import { averageText, payoutRun } from '../../lib/groupCards/payoutChart';
import { PayoutHint } from '../components/PayoutHint';
import { FACILITIES, type Facility } from './data';
import { Banner, HEALTH_COLOR, InfoPage, OverviewCard, Panel, RowName, tableClass, TYPE_COLORS } from './parts';
import { RewardPanel } from './RewardPanel';

const extensionUrl = (path: string) => browser.runtime.getURL(path as '/');

function FacilityCard({ facility, onOpen }: { facility: Facility; onOpen: () => void }) {
  return (
    <OverviewCard dept={facility.dept} title={facility.title} image={facility.image} portrait={extensionUrl(facility.bossImage)} onOpen={onOpen}>
      {facility.types.map(({ id, name, bossHealth }) => {
        const runs = [payoutRun(id), payoutRun(id, 'shorter')];
        return (
          <span key={id} className="flex items-baseline gap-3 py-1.5 text-sm not-first:border-t not-first:border-white/8 tabular-nums">
            <span className="flex-1 font-semibold">{name}</span>
            <PayoutHint runs={runs} focusable={false} className="font-bold text-(--dept)">
              {averageText(facility.dept === 'sell' ? runs : runs.slice(0, 1))} {facility.rewardLabel}
            </PayoutHint>
            <span className={`w-24 text-right font-semibold ${HEALTH_COLOR}`}>{bossHealth.toLocaleString()} HP</span>
          </span>
        );
      })}
    </OverviewCard>
  );
}

function FacilityDetails({ facility, onBack }: { facility: Facility; onBack: () => void }) {
  return (
    <InfoPage dept={facility.dept}>
      <Banner
        image={facility.image}
        portrait={extensionUrl(facility.bossImage)}
        title={facility.title}
        onBack={onBack}
        backTo="Facilities"
        facts={(
          <p className="text-sm">
            <b>{facility.bossName}</b>
            {facility.types.map(({ shortName, bossHealth }) => <span key={shortName} className="ml-4">{shortName} <b>{bossHealth.toLocaleString()} HP</b></span>)}
          </p>
        )}
      />
      <div className="grid items-start gap-4 @3xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Panel title="Attacks" hint={facility.attackHint}>
            <table className={tableClass}>
              <thead>
                <tr><th>Damage</th>{facility.types.map(({ shortName }, i) => <th key={shortName} className={`w-28 text-center ${TYPE_COLORS[i]}`}>{shortName}</th>)}</tr>
              </thead>
              <tbody>
                {facility.attacks.map(({ name, note, damage }) => (
                  <tr key={name}>
                    <td><RowName name={name} note={note} /></td>
                    {damage.map((amount, i) => <td key={i} className={`text-center font-bold ${TYPE_COLORS[i]}`}>{amount}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel title="Special Moves">
            <table className={tableClass}>
              <tbody>
                {facility.specialMoves.map(({ name, effect, note }) => (
                  <tr key={name} className="first:border-t-0!">
                    <td className="w-px whitespace-nowrap font-semibold">{name}</td>
                    <td className="w-px"><span className="inline-block whitespace-nowrap rounded-md bg-(--banner) px-2 py-0.5 text-xs font-bold text-(--dept)">{effect}</span></td>
                    <td className="text-white/85">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
        {/* Above the attacks when there is one column. */}
        <div className="order-first @3xl:order-none"><RewardPanel key={facility.id} facility={facility} /></div>
      </div>
    </InfoPage>
  );
}

export function FacilityPages({ active, onOpen }: { active: number | null; onOpen: (index: number | null) => void }) {
  if (active !== null) return <FacilityDetails facility={FACILITIES[active]} onBack={() => onOpen(null)} />;
  return (
    <div className="@container mx-auto max-w-6xl">
      <div className="grid gap-4 @3xl:grid-cols-2">
        {FACILITIES.map((facility, index) => <FacilityCard key={facility.id} facility={facility} onOpen={() => onOpen(index)} />)}
      </div>
    </div>
  );
}
