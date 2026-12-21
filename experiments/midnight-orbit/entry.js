import { serveHulls } from './hull-cache.mjs';

if (typeof document === 'undefined') {
  import('./babylon.js').then(serveHulls);
} else if (PRODUCTION) {
  import('./live.js');
} else {
  import('./preview.js');
}
