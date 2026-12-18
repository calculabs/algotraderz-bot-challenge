import snapshot from './snapshot.json';
import { boot } from './app.js';
boot(snapshot).catch((e) => {
  document.querySelector('#notice').textContent =
    'Unable to start the flight. Check WebGL 2 in this browser.';
  document.querySelector('#notice').classList.add('show');
  throw e;
});
