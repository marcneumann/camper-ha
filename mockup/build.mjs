import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const tpl = readFileSync('src/template.html', 'utf8');
mkdirSync('../ha/config/www', { recursive: true });

/* ---------- 1. standalone page (token login), served at /local/camper.html ---------- */
{
  const out = await build({
    entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', outdir: 'out',
    loader: { '.png': 'dataurl', '.svg': 'dataurl' },
  });
  const js = out.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script>/g, '<\\/script>');
  const css = (out.outputFiles.find(f => f.path.endsWith('.css'))?.text) || '';
  writeFileSync('dashboard.html', tpl.replace('<!--BUNDLE-->', () => `<style>${css}</style><script>${js}</script>`));
  console.log('dashboard.html', (js.length / 1024).toFixed(0), 'KB js,', (css.length / 1024).toFixed(0), 'KB css');
  writeFileSync('../ha/config/www/camper.html', readFileSync('dashboard.html'));
}

/* ---------- 2. Lovelace custom card, served at /local/camper-card.js ---------- */
{
  // swap the token client for the bridge that uses Lovelace's own `hass` object
  const hassBridge = { name: 'hass-bridge', setup(b) { b.onResolve({ filter: /\/ha\.js$/ }, () => ({ path: resolve('src/ha_hass.js') })); } };
  const out = await build({
    entryPoints: ['src/card.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', outdir: 'out-card',
    loader: { '.png': 'dataurl', '.svg': 'dataurl' }, plugins: [hassBridge],
  });
  const leafletCss = (out.outputFiles.find(f => f.path.endsWith('.css'))?.text) || '';

  // page CSS -> shadow DOM CSS (:root/body -> host/root, viewport media queries -> container queries)
  let css = tpl.match(/<style>([\s\S]*?)<\/style>/)[1]
    .replace(/:root\{/g, ':host{')
    .replace(/html,body\{/g, '.camper-root{')
    .replace(/(^|[\s,}])body\{/g, '$1.camper-root{')
    .replace(/@media \(orientation:landscape\) and \(min-width:900px\)/g, '@container camper (min-width:900px)')
    .replace(/@media \(orientation:portrait\) and \(max-width:900px\)/g, '@container camper (max-width:900px)')
    .replace(/@media \(min-width:900px\)/g, '@container camper (min-width:900px)')
    .replace(/@media \(max-width:(\d+)px\)/g, '@container camper (max-width:$1px)');
  css += `\n:host{display:block;height:calc(100vh - var(--header-height,56px));height:calc(100dvh - var(--header-height,56px))}
.camper-root{container:camper/inline-size;position:relative;height:100%;width:100%;min-width:0!important;overflow:hidden}\n` + leafletCss;

  // page body -> card body (no rotate hint, it is inside the HA frame)
  let body = tpl.slice(tpl.indexOf('<body>') + 6, tpl.indexOf('<!--BUNDLE-->')).replace(/<div id="rotate">[\s\S]*?<\/div>\s*(?=<div id="hadlg")/, '');

  let js = out.outputFiles.find(f => f.path.endsWith('.js')).text;
  const before = js.length;
  js = js.replace('"__CAMPER_TPL__"', () => JSON.stringify(body)).replace('"__CAMPER_CSS__"', () => JSON.stringify(css));
  if (js.length === before) throw new Error('card placeholders not found');
  writeFileSync('../ha/config/www/camper-card.js', js);
  const ver = createHash('sha1').update(js).digest('hex').slice(0, 8);
  // cache-bust the module URL in the HA config whenever the card changes
  const cp = '../ha/config/configuration.yaml', cfg = readFileSync(cp, 'utf8');
  const next = cfg.replace(/(\/local\/camper-card\.js\?v=)[0-9a-f]+/, `$1${ver}`);
  if (next !== cfg) writeFileSync(cp, next);
  console.log('camper-card.js', (js.length / 1024).toFixed(0), 'KB, version', ver);
}

/* ---------- 3. modular Lovelace cards (dashboard "Camper2"), served at /local/camper-cards.js ---------- */
{
  const hassBridge = { name: 'hass-bridge', setup(b) { b.onResolve({ filter: /\/ha\.js$/ }, () => ({ path: resolve('src/ha_hass.js') })); } };
  const out = await build({
    entryPoints: ['src/cards.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', outdir: 'out-cards',
    loader: { '.png': 'dataurl', '.svg': 'dataurl' }, plugins: [hassBridge],
  });
  const leafletCss = (out.outputFiles.find(f => f.path.endsWith('.css'))?.text) || '';
  // page CSS without any @media block (cards size themselves), :root/body -> :host/.cc
  const stripMedia = s => { let r = '', i = 0; while (i < s.length) { const m = s.indexOf('@media', i); if (m < 0) { r += s.slice(i); break; } r += s.slice(i, m); let d = 0, j = s.indexOf('{', m); for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) { j++; break; } } i = j; } return r; };
  let css = stripMedia(tpl.match(/<style>([\s\S]*?)<\/style>/)[1])
    .replace(/:root\{/g, ':host{').replace(/html,body\{/g, '.cc{').replace(/(^|[\s,}])body\{/g, '$1.cc{');
  css += '\n' + readFileSync('src/cards.css', 'utf8') + '\n' + leafletCss;
  let js = out.outputFiles.find(f => f.path.endsWith('.js')).text;
  const before = js.length;
  js = js.replace('"__CARDS_CSS__"', () => JSON.stringify(css));
  if (js.length === before) throw new Error('cards placeholder not found');
  writeFileSync('../ha/config/www/camper-cards.js', js);
  const ver = createHash('sha1').update(js).digest('hex').slice(0, 8);
  const cp = '../ha/config/configuration.yaml', cfg = readFileSync(cp, 'utf8');
  const next = cfg.replace(/(\/local\/camper-cards\.js\?v=)[0-9a-f]+/, `$1${ver}`);
  if (next !== cfg) writeFileSync(cp, next);
  console.log('camper-cards.js', (js.length / 1024).toFixed(0), 'KB, version', ver);

  // default dashboard (storage format), seeded into /config/.storage on the first start
  const { DASHBOARD } = await import('./src/cards/layout.js');
  mkdirSync('../ha/seed', { recursive: true });
  writeFileSync('../ha/seed/camper2.json', JSON.stringify(DASHBOARD, null, 2) + '\n');
}
