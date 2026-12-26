// The Drawer card style: the group on the card, a tab above it for status and
// district, and a drawer that slides out with who is in it.
import { esc, TOONHQ_ASSETS } from '../html.ts';
import { departmentName, pluralCog } from '../model.ts';
import type { GroupCardContext, GroupCardModel, GroupCardStyle, PromotionProgress, ToonPicture } from '../types.ts';
import { amount, pointsLeft, promotionTip, runsLeft } from './drawerTip.ts';
import cardCss from './drawer.css?inline';
import invasionCss from './drawer-invasions.css?inline';
import tipCss from './drawer-tip.css?inline';
import chartCss from '../payout-chart.css?inline';

const svg = (box: string, body: string) => `<svg class="tcl-i" viewBox="${box}" aria-hidden="true">${body}</svg>`;
const ICON = {
  chat: svg('0 0 20 20', '<path d="M3 3h14a1.500 1.500 0 0 1 1.500 1.500v8A1.500 1.500 0 0 1 17 14H9l-4.500 4v-4H3a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 3 3z" fill="currentColor"/>'),
  unsync: svg('0 0 24 24', '<path d="M19.800 10A8.200 8.200 0 0 0 5.500 6.800M4.200 14A8.200 8.200 0 0 0 18.500 17.200" fill="none" stroke="currentColor" stroke-width="2.600"/><path d="M4 2.500V9h6.500zM20 21.500V15h-6.500z" fill="currentColor"/><path d="M3 21L21 3" stroke="var(--under, #444)" stroke-width="7"/><path d="M3.500 20.500l17-17" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'),
  mute: svg('0 0 24 24', '<path fill="currentColor" d="M11 5 6 9H2v6h4l5 4V5Zm8.1 7 2.45-2.45-1.4-1.4L17.7 10.6l-2.45-2.45-1.4 1.4L16.3 12l-2.45 2.45 1.4 1.4 2.45-2.45 2.45 2.45 1.4-1.4L19.1 12Z"/>'),
  heart: svg('0 0 20 20', '<path d="M10 17S2 12.200 2 7.200A4.200 4.200 0 0 1 10 5.300 4.200 4.200 0 0 1 18 7.200C18 12.200 10 17 10 17z" fill="currentColor"/>'),
  note: svg('0 0 20 20', '<path d="M3 2h14v11l-5 5H3z" fill="currentColor"/><path d="M6 6.500h8M6 10h5" stroke="var(--tray)" stroke-width="1.800"/>'),
  ban: svg('0 0 20 20', '<circle cx="10" cy="10" r="7.500" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M5 15L15 5" stroke="currentColor" stroke-width="2.200"/>'),
};

const label = (text: string) => `<span>${text}</span>`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const joinLabel = (players: number) => players <= 1 ? 'Join' : `Join +${players - 1}`;
/** Groups without a limit show this many toons before "+3". */
const SHOWN_WITHOUT_LIMIT = 5;

// --- Pictures -------------------------------------------------------------------

// A toon without a picture shows its species on its own colour, or a faded
// animal when nothing is known. Which animal is random, but a seat keeps the
// same one until the page is loaded again.
const luck = Math.floor(Math.random() * 1e6);
function mysteryAnimal(seat: string, { species }: GroupCardContext): string {
  const animals = Object.values(species).filter(animal => animal?.image && animal.game === 1);
  let hash = luck;
  for (const c of seat) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0;
  return animals.length ? animals[(hash >>> 7) % animals.length].image : 'rabbit.png';
}

function noPicture(toon: ToonPicture | null, seat: string, context: GroupCardContext): string {
  const known = toon?.species != null ? context.species[toon.species] : undefined;
  const look = known ? ` style="opacity:1;background:${esc(toon?.color || '#cacaca')}"` : '';
  return `<img class="tcl-nopic" src="${TOONHQ_ASSETS}species/${esc(known?.image ?? mysteryAnimal(seat, context))}" alt=""${look}>`;
}

/** Your own toon, cheering once you're in. */
function yourPicture(toon: ToonPicture | null, happy: boolean, seat: string, context: GroupCardContext): string {
  if (!toon?.photo) return noPicture(toon, seat, context);
  const photo = happy ? toon.photo.replace(/\/portrait(-[a-z]+)?\//, '/portrait-delighted/') : toon.photo;
  return `<img src="${esc(photo)}" data-plain="${esc(toon.photo)}" alt="">`;
}

// --- The drawer -----------------------------------------------------------------

function seats(m: GroupCardModel, context: GroupCardContext): string {
  const animal = (seat: number) => `${m.id}:${seat}`;
  let yours = 0;
  const taken = (m.max ? m.seats : m.seats.slice(0, SHOWN_WITHOUT_LIMIT)).map((seat, i) => {
    const under = `<small>${seat.guest ? '+1' : seat.laff || ''}</small>`;
    if (seat.you) {
      const picture = seat.guest ? noPicture(null, animal(i), context) : yourPicture(seat, true, animal(i), context);
      return `<span class="tcl-who${m.justJoined ? ' is-new' : ''}" style="--n:${++yours}">`
        + `<span class="tcl-seat is-you" title="${seat.guest ? 'Your guest' : esc(seat.name)}"><span class="tcl-me">${picture}</span></span>${under}</span>`;
    }
    const picture = seat.photo ? `<img src="${esc(seat.photo)}" alt="" loading="lazy">` : noPicture(seat.guest ? null : seat, animal(i), context);
    const title = seat.guest ? `Guest of ${seat.name}`
      : `${seat.mark ? `${seat.mark === 'toony' ? 'Toony' : 'Stinky'} Toon: ` : ''}${seat.name}${seat.laff ? `, ${seat.laff} laff` : ''}`;
    const mark = seat.mark ? `<em>${seat.mark === 'toony' ? ICON.heart : ICON.ban}</em>` : '';
    return `<span class="tcl-who${seat.mark ? ` is-${seat.mark}` : ''}" title="${esc(title)}">`
      + `<span class="tcl-seat ${seat.guest ? 'is-guest' : 'is-toon'}">${picture}</span>${mark}${under}</span>`;
  });
  if (!m.max && m.seats.length > SHOWN_WITHOUT_LIMIT) {
    taken.push(`<span class="tcl-seat is-more" title="${m.seats.length} toons here">+${m.seats.length - SHOWN_WITHOUT_LIMIT}</span>`);
  }
  const canJoin = !m.member && !m.elsewhere;
  const free = Array.from({ length: m.max ? m.open : canJoin ? 2 : 1 }, (_, i) => {
    if (!canJoin) return '<span class="tcl-seat is-open"></span>';
    // Waiting inside each free seat, to pop up when you point at it: you first, then your guests.
    const seat = animal(m.seats.length + i);
    const picture = i === 0 ? yourPicture(context.me, false, seat, context) : noPicture(null, seat, context);
    return `<button type="button" class="tcl-seat is-open" data-seats="${i + 1}" aria-label="${joinLabel(i + 1)}"${m.busy ? ' disabled' : ''}>`
      + `<span class="tcl-me" style="--n:${i + 1}">${picture}</span><small>${i === 0 ? context.me?.laff || '' : '+1'}</small></button>`;
  });
  return `<span class="tcl-seats${m.seats.length + m.open > 5 ? ' is-big' : ''}">${taken.join('')}${free.join('')}</span>`;
}

function mainButton(m: GroupCardModel): string {
  const button = (act: string, words: string, className = '') =>
    `<button type="button" class="tcl-btn ${className}" data-act="${act}"${m.busy ? ' disabled' : ''}>${label(words)}</button>`;
  // Leaving your own group closes it for everyone, so that stays in ToonHQ's window.
  if (m.owner) return button('open', 'Open', 'is-in');
  if (m.member) return button('leave', m.busy ? 'Leaving…' : 'Leave', 'is-in');
  if (m.full) return `<span class="tcl-btn is-none">${label('Full')}</span>`;
  // ToonHQ only allows one group at a time.
  if (m.elsewhere) return button('open', 'View', 'is-in');
  return button('join', m.busy ? 'Joining…' : 'Join');
}

/** The strip that shows while the drawer is tucked in: one mark per seat. */
function pips(m: GroupCardModel): string {
  const taken = m.seats.length;
  const total = m.max || Math.min(taken, 8) + 1;
  const filled = m.max ? taken : total - 1; // Without a limit, the last mark is always free.
  const marks = Array.from({ length: total }, (_, i) => i < filled ? `<i class="${m.seats[i]?.you ? 'is-you' : 'is-taken'}"></i>` : '<i></i>');
  return `<span class="tcl-pips" title="${taken}${m.max ? ` of ${m.max}` : ''} toons">${marks.join('')}</span>`;
}

function drawer(m: GroupCardModel, context: GroupCardContext): string {
  // The note is a speech bubble pointing at the leader, when their seat is one of those shown.
  const leaderShown = m.leader >= 0 && (m.max || m.leader < SHOWN_WITHOUT_LIMIT);
  const note = !m.note ? '' : `<div class="tcl-note${leaderShown ? ' is-said' : ''}"${leaderShown ? ` style="--seat:${m.leader}"` : ''}>${esc(m.note)}</div>`;
  const hasNote = note && `<span class="tcl-hasnote" title="Note from the group leader">${ICON.note}</span>`;
  return `<div class="tcl-well"><div class="tcl-tray"><div class="tcl-row">${seats(m, context)}${mainButton(m)}</div>${note}${pips(m)}${hasNote}</div></div>`;
}

// --- The tabs above the card ----------------------------------------------------

function savedCount(m: GroupCardModel, mark: 'toony' | 'stinky'): string {
  if (!m[mark]) return '';
  const names = m.seats.filter(seat => seat.mark === mark).map(seat => seat.name).join(', ');
  const title = `${plural(m[mark], `${mark === 'toony' ? 'Toony' : 'Stinky'} Toon`)} here${names ? `: ${names}` : ''}`;
  return `<span class="tcl-mark is-${mark}" title="${esc(title)}">${mark === 'toony' ? ICON.heart : ICON.ban}${m[mark]}</span>`;
}

function status(m: GroupCardModel): string {
  const extras = (m.star ? `<span><i class="${esc(m.star.className)}" style="color:${esc(m.star.color)}"></i></span>` : '')
    + (m.messages ? `<span title="${plural(m.messages, 'message')}">${ICON.chat}${m.messages}</span>` : '')
    // ToonSync is on for nearly every group, so only its absence is worth a symbol.
    + (m.synced ? '' : `<span class="is-unsynced" title="ToonSync is off for this group">${ICON.unsync}</span>`);
  return (m.member ? '<span class="tcl-here" title="You’re in this group"></span>' : '')
    + savedCount(m, 'toony') + savedCount(m, 'stinky')
    + (extras && `<span class="tcl-extras">${extras}</span>`);
}

/** How many toons are in the district. Same levels and colours as the district indicators. */
function crowd(toons: number | null): string {
  if (toons === null) return '';
  const [level, words] = toons >= 500 ? ['full', 'Full District (500+ Toons)']
    : toons >= 301 ? ['ideal', 'Ideal District (301–499 Toons)'] : ['quiet', 'Quiet District (0–300 Toons)'];
  return `<span class="tcl-crowd is-${level}" title="${words}. Current population: ${toons}">${toons}</span>`;
}

function tabs(m: GroupCardModel): string {
  const left = status(m);
  const right = m.district && `<b>${esc(m.district)}</b>`
    + (m.speedChatOnly ? `<span class="tcl-mute" title="SpeedChat-Only District: SpeedChat+ messages are unavailable here.">${ICON.mute}</span>` : '') + crowd(m.population);
  if (!left && !right) return '';
  return `<div class="tcl-top">${left && `<div class="tcl-tab">${left}</div>`}${right && `<div class="tcl-tab tcl-where">${right}</div>`}</div>`;
}

// --- The card -------------------------------------------------------------------

// How far this run gets your promotion. Every display uses the same three parts:
// what you have, what this run adds for sure, and what it might add (moving stripes).

function promotionBar(p: PromotionProgress, vertical = false): string {
  const [start, size] = vertical ? ['bottom', 'height'] : ['left', 'width'];
  const parts = ([['is-have', 0, p.have], ['is-gain', p.have, p.low], ['is-maybe', p.have + p.low, p.high - p.low]] as const)
    .filter(([, , length]) => length > 0.05)
    .map(([className, from, length]) => `<i class="${className}" style="${start}:${from.toFixed(1)}%;${size}:${length.toFixed(1)}%"></i>`);
  return `<span class="tcl-fill">${parts.join('')}</span>`;
}

function promotion(m: GroupCardModel, { config }: GroupCardContext): string {
  const p = m.promotion;
  // A boss promotes you instead of giving points; its card gets a tag.
  if (!p || p.state === 'maxed' || m.kind === 'boss') return '';
  const wrap = (contents: string, style = '') =>
    `<span class="tcl-promo tcl-promo--${config.rewards}" role="img" aria-label="${esc(p.title)}" tabindex="0" data-promo-tip${style}>${contents}</span>`;
  const left = p.state === 'full' ? 'Ready' : pointsLeft(p);
  if (config.rewards === 'side') return wrap(promotionBar(p, true));
  if (config.rewards === 'bottom') return wrap(`<small>${left}</small>${promotionBar(p)}`);
  if (config.rewards === 'ring') {
    return wrap(`<span class="tcl-ring"><img src="${esc(config.assets)}images/cog-emblems/${m.dept}.webp" alt=""></span><small>${left}</small>`,
      ` style="--have:${p.have.toFixed(1)}%;--low:${(p.have + p.low).toFixed(1)}%;--high:${(p.have + p.high).toFixed(1)}%"`);
  }
  const big = config.rewards === 'amount' ? amount(p) : runsLeft(p);
  return wrap(`<b${big.length > 5 ? ' class="is-long"' : ''}>${big}</b>${promotionBar(p)}<small>${pointsLeft(p)}</small>`);
}

/** Whoever has taken over the building. */
function invader({ invasion }: GroupCardModel): string {
  if (!invasion) return '';
  // Long single words get a soft hyphen, so they only break when the panel is too narrow for them.
  const name = pluralCog(invasion.name.replace(/^(v2\.0 )?The /, '$1').replace(/ Skelecog$/, '')).replace(/(Micro)(?=manager)|(Tele)(?=marketer)|(Blood)(?=sucker)|(Convey)(?=ancer)/, '$&\u00ad');
  return `<div class="tcl-guest foe-${invasion.dept}" title="${esc(`${invasion.name} invasion: expect ${departmentName(invasion.dept)}s inside`)}">`
    + `<img class="tcl-face" src="${esc(invasion.image)}" alt=""><div class="tcl-foe"><b>${esc(name)}</b>`
    + `<i>${invasion.minutes ? `${invasion.minutes} min left` : 'invasion'}</i></div></div>`;
}

function bossReward({ bossReward: reward }: GroupCardModel, { config }: GroupCardContext): string {
  if (!reward) return '';
  const [image, className] = reward.kind === 'fires' ? ['boss-icons/pink-slip', 'tcl-slip'] : ['cog-emblems/law', 'tcl-emblem'];
  const icon = `<img class="${className}" src="${esc(config.assets)}images/${image}.webp" alt="">`;
  return `<span class="tcl-hero tcl-hero--${reward.kind}" tabindex="0" data-boss-tip><b>${reward.count}</b>${icon}</span>`;
}

/** Where to go, with the picture players know it by: a department's emblem or a playground's treasure. */
function place(m: GroupCardModel, { config }: GroupCardContext): string {
  if (!m.place) return '';
  const icon = m.placeDept ? { file: `cog-emblems/${m.placeDept}`, name: '' }
    : m.playground && { file: `playgrounds/${m.playground.id}`, name: m.playground.name };
  const picture = icon ? `<img src="${esc(config.assets)}images/${icon.file}.webp" alt="${esc(icon.name)}" title="${esc(icon.name)}">` : '';
  return `<div class="tcl-place">${picture}<span>${esc(m.place)}</span></div>`;
}

/** Every card uses the same grid: picture, then title, tags and location, then one thing on the right. */
function body(m: GroupCardModel, context: GroupCardContext): string {
  const tags = m.tags.map(tag => label(esc(tag)));
  if (m.kind === 'boss' && m.promotion?.state === 'yes') {
    tags.push(`<span class="is-ready" title="${esc(m.promotion.title)}">Promotion ready</span>`);
  }
  const progress = promotion(m, context);
  // The bottom bar goes under the text, so it stops where the picture starts.
  const below = context.config.rewards === 'bottom' ? progress : '';
  const side = invader(m) || bossReward(m, context) || (below ? '' : progress);
  // Titles that need a smaller size to stay on one line next to something wide.
  const longTitle = m.invasion ? / Building$/.test(m.title) : m.title.length > 14 && side && side === progress && context.config.rewards !== 'side';
  return `<div class="tcl-body"><div class="tcl-img" style="background-image:url('${esc(m.image)}')"></div>`
    + `<div class="tcl-main"><h3${longTitle ? ' class="is-long"' : ''}>${esc(m.title)}</h3>${tags.length ? `<div class="tcl-tags">${tags.join('')}</div>` : ''}${place(m, context)}${below}</div>${side}</div>`;
}

export const drawerStyle: GroupCardStyle = {
  css: [cardCss, invasionCss, chartCss, tipCss].join('\n'),
  fonts: { 'ToonHQ Impress': 'ImpressBT-latin.woff2' }, // The game's menu font.
  className: (m, { colors }) => ['tcl', 'tcl-tabs', `k-${m.kind}`, `th-${colors} d-${m.dept ?? 'neutral'}`,
    m.full && !m.member && 'is-fullgroup'].filter(Boolean).join(' '),
  promotionTip,
  render: (m, context) => tabs(m) + body(m, context) + drawer(m, context),
  preview(card, players) {
    card.querySelectorAll<HTMLElement>('[data-seats]').forEach(seat => seat.classList.toggle('is-ghost', Number(seat.dataset.seats) <= players));
    const words = card.querySelector('[data-act="join"]:not(:disabled) > span');
    if (words) words.textContent = joinLabel(players);
  },
  imageFailed(image, context) {
    if (!image.closest('.tcl-seat') || image.classList.contains('tcl-nopic')) return;
    // Some toons don't have the cheering picture, so try their usual one first.
    const { plain } = image.dataset;
    if (plain && image.src !== plain) image.src = plain;
    else image.outerHTML = noPicture(null, image.src, context);
  },
};
