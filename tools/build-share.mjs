// Redraws assets/img/og.png (1200×630), the site's share image, from the English home page's pod.
// Run after build-peas/build-works when the pod changes:  node tools/build-share.mjs   (needs Chrome)
import path from 'node:path';
import { ROOT, withPage } from './lib-chrome.mjs';

await withPage('/en/', { w: 1200, h: 630, wait: 2500 }, async ({ evaluate, screenshot }) => {
  await evaluate(`(async () => {
    document.documentElement.dataset.theme = 'light';
    const s = document.createElement('style');
    s.textContent = \`header, .skip, .pod-hero .btn-row, .pod-hero .lede, .pea-name small, main > :not(.pod-hero), footer { display: none !important; }
      * { animation: none !important; transition: none !important; }
      .pod-hero { height: 630px !important; }
      .share { position: absolute; z-index: 5; left: 56px; top: 40px; display: flex; align-items: center; gap: 14px; font: 700 30px var(--display); }
      .pod-hero h1 { position: absolute; left: 24px; top: 104px; font-size: 76px !important; }\`;
    document.head.append(s);
    const b = document.createElement('div'); b.className = 'share';
    b.innerHTML = '<img src="/assets/img/mark.svg" width="44" height="44" alt="">sdkpod.com';
    document.querySelector('.pod-hero').append(b);
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('.pod-hero img')].map((i) => i.decode().catch(() => 0)));
  })()`);
  await screenshot(path.join(ROOT, 'assets/img/og.png'));
});
console.log('assets/img/og.png');
