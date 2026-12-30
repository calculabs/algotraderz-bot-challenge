import { gzipSync, gunzipSync } from 'node:zlib';
import { packMesh } from './fleet-codec.mjs';
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

import { bake } from './mobius/bake.mjs';

bake();
const read = (path) => readFileSync(path, 'utf8');
// Keep fleet.json as the canonical bake. Both standalone pages embed the
// same lossless, browser-optimized copy.
const fleet = JSON.parse(read('fleet.json'));
for (const model of Object.values(fleet)) {
  const raw = gunzipSync(Buffer.from(model.mesh, 'base64'));
  const words = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  model.mesh = gzipSync(packMesh(words, model.count), { level: 9 }).toString('base64');
}
const packed = JSON.stringify(fleet);
for (const live of [true, false]) {
  const result = await build({
    define: { PRODUCTION: String(live) },
    entryPoints: ['entry.js'],
    plugins: [
      {
        name: 'packed-fleet',
        setup(builder) {
          builder.onLoad({ filter: /\/fleet\.json$/ }, () => ({
            contents: packed,
            loader: 'json',
          }));
        },
      },
    ],
    bundle: true,
    minify: true,
    write: false,
    target: 'es2022',
    metafile: true,
    loader: { '.jpg': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
  });
  if (
    Object.keys(result.metafile.inputs).some(
      (s) => /[/]three[./]|vendor[/]three/.test(s) || (live && s.endsWith('snapshot.json')),
    )
  ) {
    throw Error('Unexpected engine or demo data in the bundle');
  }
  const credits = [
    'Earth lights courtesy of NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC. https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/',
    read('node_modules/@babylonjs/core/license.md'),
    read('../../src/fonts/OFL.txt'),
  ].join('\n');
  const html = read('../../index.html')
    .replace(
      '<!-- MODES -->',
      live
        ? '<div id="rankControls"><button id="standingsBtn" aria-haspopup="dialog">Full standings</button></div>'
        : read('simulation.html').split('\n')[0],
    )
    .replace('<!-- TOOLS -->', live ? '' : read('simulation.html').split('\n').slice(1).join('\n'))
    .replace('<!-- LIVE -->', live ? read('live.html') : '')
    .replace(
      'FLIGHT_STYLE',
      () => read('flight.css') + (live ? read('editor.css') + read('live.css') : ''),
    )
    .replace(
      'FONT',
      readFileSync('../../src/fonts/barlow-condensed-extrabold-italic.ttf').toString('base64'),
    )
    .replace('SCRIPT_HERE', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'));
  mkdirSync('dist', { recursive: true });
  writeFileSync(
    live ? 'dist/index.html' : 'dist/Babylon.html',
    html + '\n<!-- ' + credits + '\n-->',
  );
}
