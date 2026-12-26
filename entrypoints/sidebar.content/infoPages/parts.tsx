// The building blocks every info page shares, so they all look alike.
import type { CSSProperties, ReactNode } from 'react';
import type { PayoutDepartment } from '../../lib/groupCards/payoutChart';

/** Each department's light accent and dark banner, as in the reward tooltips. */
const DEPARTMENT_COLORS: Record<PayoutDepartment, [accent: string, banner: string]> = {
  sell: ['#e1c6ed', '#695076'],
  cash: ['#c7ecc2', '#56754f'],
  law: ['#c2d7f4', '#505f75'],
  boss: ['#e1ccb3', '#76654f'],
};

/** The colors for a page or card. The names are the ones the payout graph uses. */
export function departmentStyle(dept: PayoutDepartment): CSSProperties {
  const [accent, banner] = DEPARTMENT_COLORS[dept];
  return { '--dept': accent, '--banner': banner, '--card': '#0a2417', '--ink': '#fff', '--soft': '#c3d3ca' } as CSSProperties;
}

export function InfoPage({ dept, children }: { dept: PayoutDepartment; children: ReactNode }) {
  return <div className="@container mx-auto max-w-6xl space-y-4 text-white" style={departmentStyle(dept)}>{children}</div>;
}

/** The band across the top of a page: portrait, title and facts, fading into a picture of the place. */
export function Banner({ image, portrait, title, facts, onBack, backTo }: {
  image: string;
  portrait?: string;
  title: ReactNode;
  facts?: ReactNode;
  onBack?: () => void;
  backTo?: string;
}) {
  return (
    <header className="relative flex min-h-36 items-stretch overflow-hidden rounded-xl bg-(--banner)">
      <div className="absolute inset-y-0 right-0 w-2/5 @3xl:w-3/5" style={{ maskImage: 'linear-gradient(90deg, transparent, #000 45%)' }}>
        <img key={image} src={image} alt="" className="h-full w-full object-cover" />
      </div>
      {portrait && <img src={portrait} alt="" className="relative w-36 shrink-0 object-cover" />}
      <div className="relative flex flex-col justify-center gap-1 px-5 py-4 [text-shadow:0_1px_3px_rgb(0_0_0/0.45)]">
        {onBack && (
          <button type="button" onClick={onBack} className="-ml-1 self-start rounded px-1 text-sm font-semibold text-(--dept) hover:text-white cursor-pointer">
            ‹ {backTo}
          </button>
        )}
        <h4 className="text-2xl font-black">{title}</h4>
        {facts}
      </div>
    </header>
  );
}

export function Panel({ title, hint, color = 'text-(--dept)', children }: { title: string; hint?: string; color?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-(--card) px-4 pt-3.5 pb-2">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h5 className={`text-base font-bold ${color}`}>{title}</h5>
        {hint && <p className="text-xs text-white/65">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export const tableClass = 'w-full text-left text-sm [&_tbody_tr]:border-t [&_tbody_tr]:border-white/8 [&_th]:py-1.5 [&_th]:text-xs [&_th]:font-semibold [&_thead]:text-white/65 [&_td]:py-2 [&_tr>*+*]:pl-3 [&_tbody_tr:nth-child(odd)]:bg-[#143526] [&_tbody_tr:hover]:bg-[#1f4a37] [&_tr>*:first-child]:pl-3 [&_tr>*:last-child]:pr-3 tabular-nums';

/** The easier version of a facility, then the harder one. */
export const TYPE_COLORS = ['text-emerald-300', 'text-orange-300'];
export const HEALTH_COLOR = 'text-rose-300';

/** A row's name, with what it means below it. */
export function RowName({ name, note }: { name: string; note?: string }) {
  return (
    <>
      <span className="font-semibold">{name}</span>
      {note && <span className="block text-xs text-white/65">{note}</span>}
    </>
  );
}

/** A card on an overview page. It's a button if there is more to see. */
export function OverviewCard({ dept, title, image, portrait, onOpen, children }: {
  dept: PayoutDepartment;
  title: string;
  image: string;
  portrait: string;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      type={onOpen ? 'button' : undefined}
      onClick={onOpen}
      style={departmentStyle(dept)}
      className={`group flex w-full flex-col overflow-hidden rounded-xl bg-(--card) text-left text-white ${onOpen ? 'cursor-pointer transition-shadow hover:shadow-[0_0_0_2px_var(--dept)] focus-visible:shadow-[0_0_0_2px_var(--dept)] focus:outline-none' : ''}`}
    >
      <span className="flex h-40 w-full">
        <img src={image} alt="" className="min-w-0 flex-1 object-cover" />
        <img src={portrait} alt="" className="w-40 shrink-0 object-cover" />
      </span>
      <span className="flex items-center justify-between gap-3 bg-(--banner) px-4 py-2">
        <span className="text-base font-bold">{title}</span>
        {onOpen && <span className="text-sm font-semibold text-(--dept) group-hover:text-white">Details ›</span>}
      </span>
      <span className="block w-full px-4 py-1.5">{children}</span>
    </Tag>
  );
}
