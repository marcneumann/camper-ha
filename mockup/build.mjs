import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', outdir: 'out',
  loader: { '.png': 'dataurl', '.svg': 'dataurl' },
});
const js = out.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script>/g, '<\\/script>');
const css = (out.outputFiles.find(f => f.path.endsWith('.css'))?.text) || '';
const tpl = readFileSync('src/template.html', 'utf8');
writeFileSync('dashboard.html', tpl.replace('<!--BUNDLE-->', () => `<style>${css}</style><script>${js}</script>`));
console.log('dashboard.html', (js.length / 1024).toFixed(0), 'KB js,', (css.length / 1024).toFixed(0), 'KB css');
// also ship the page with the HA image: served by HA at /local/camper.html
mkdirSync('../ha/config/www', { recursive: true });
writeFileSync('../ha/config/www/camper.html', readFileSync('dashboard.html'));
