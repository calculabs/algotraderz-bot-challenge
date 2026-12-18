import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const result = await build({
  entryPoints: ['app.js'],
  bundle: true,
  minify: true,
  write: false,
  target: 'es2022',
  metafile: true,
  loader: { '.jpg': 'dataurl', '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
});
if (Object.keys(result.metafile.inputs).some((s) => s.includes('vendor/three'))) {
  throw Error('Three.js should only run at build time');
}
const credits = [
  'Earth lights courtesy of NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC. https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/',
  read('node_modules/@babylonjs/core/license.md'),
  read('../../src/fonts/OFL.txt'),
].join('\n');
const html = read('template.html')
  .replace('FLIGHT_STYLE', () => read('flight.css'))
  .replace(
    'FONT',
    readFileSync('../../src/fonts/barlow-condensed-extrabold-italic.ttf').toString('base64'),
  )
  .replace('SCRIPT_HERE', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Babylon.html', html + '\n<!-- ' + credits + '\n-->');
