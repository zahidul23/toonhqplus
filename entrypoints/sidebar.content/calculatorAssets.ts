import { browser } from 'wxt/browser';

/** Keep ToonHQ gag URLs and bundled extension assets usable in content scripts. */
export function staticUrl(path: string) {
  // One-liner art isn't on ToonHQ, so the extension ships it as WebP.
  const oneLiner = path.match(/^\/external\/static\/assets\/gags\/oneliner\/(\w+)\.(?:png|webp)$/);
  if (oneLiner) path = `/images/oneliner/${oneLiner[1]}.webp`;
  if (path.startsWith('/external/static/')) {
    return `https://toonhq.org/static/${path.slice('/external/static/'.length)}`;
  }
  const assetPath = path.replace(/^\/+/, '');
  try {
    return browser.runtime.getURL(assetPath as any);
  } catch {
    return `/${assetPath}`;
  }
}
