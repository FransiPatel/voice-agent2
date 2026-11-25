// Renders public/icon.svg into the PNG sizes the PWA manifest needs, using headless Chrome (Playwright).
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
const exe = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const maskable = svg.replace('rx="112"', 'rx="0"').replace('r="150"', 'r="120"').replace('font-size="210"', 'font-size="170"').replace('y="318"', 'y="312"');
const b = await chromium.launch({ executablePath: exe });
for (const [file, size, src] of [['icon-192.png', 192, svg], ['icon-512.png', 512, svg], ['icon-maskable-512.png', 512, maskable]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body>`);
  await p.waitForTimeout(300);
  writeFileSync(new URL(`../public/${file}`, import.meta.url), await p.screenshot({ omitBackground: true }));
}
await b.close();
console.log('icons ok');
