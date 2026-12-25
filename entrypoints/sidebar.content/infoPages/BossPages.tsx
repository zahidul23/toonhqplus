import { BOSSES, type Boss, type BossTiers } from './data';
import { Banner, InfoPage, OverviewCard, Panel, tableClass } from './parts';

/** Keeps a Cog's name and level, or a range of levels, on one line. */
const unbroken = (text: string) => text.replace(/ (?=\d)/g, '\u00a0').replace(/(?<=\d)–(?=\d)/g, '\u2060–\u2060');

function BossDetails({ boss, tiers, onBack }: { boss: Boss; tiers: BossTiers; onBack: () => void }) {
  return (
    <InfoPage dept={boss.dept}>
      <Banner image={boss.image} portrait={boss.bossImage} title={boss.fullName} onBack={onBack} backTo="Bosses"
        facts={<p className="text-sm">Rewards <b>{boss.rewardLabel}</b><span className="ml-4"><b>{tiers.rows.length}</b> difficulty tiers</span></p>} />
      <Panel title="Difficulty Tiers" hint="Set by the group's average Cog disguise">
        <table className={tableClass}>
          <thead>
            <tr>
              <th className="w-12">Tier</th>
              <th colSpan={2}>Average Disguise</th>
              {tiers.columns.map(({ name }) => <th key={name} className="text-center">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {tiers.rows.map(({ suits, disguise, values }, i) => (
              <tr key={suits}>
                <td className="font-black text-(--dept)">{i + 1}</td>
                <td className="w-14 whitespace-nowrap text-white/65">{suits}</td>
                <td className="font-semibold">{unbroken(disguise)}</td>
                {values.map((value, column) => (
                  <td key={tiers.columns[column].name} className={`text-center ${column === 0 ? 'text-base font-black' : 'font-bold'} ${value === 'No' ? 'text-white/55' : tiers.columns[column].color}`}>{unbroken(String(value))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </InfoPage>
  );
}

export function BossPages({ active, onOpen }: { active: number | null; onOpen: (index: number | null) => void }) {
  const open = active === null ? null : BOSSES[active];
  if (open?.tiers) return <BossDetails boss={open} tiers={open.tiers} onBack={() => onOpen(null)} />;
  return (
    <div className="@container mx-auto max-w-6xl">
      <div className="grid gap-4 @3xl:grid-cols-2">
        {BOSSES.map((boss, index) => (
          <OverviewCard key={boss.id} dept={boss.dept} title={`${boss.fullName} (${boss.shortName})`} image={boss.image} portrait={boss.bossImage} onOpen={boss.tiers && (() => onOpen(index))}>
            <span className="flex justify-between gap-3 py-1.5 text-sm">
              <span className="font-bold text-(--dept)">{boss.rewardLabel}</span>
              <span className="text-white/75">{boss.tiers ? `${boss.tiers.rows.length} difficulty tiers` : 'No difficulty tiers'}</span>
            </span>
          </OverviewCard>
        ))}
      </div>
    </div>
  );
}
