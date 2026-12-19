import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Frost', {
  name: 'Frost Helix',
  pilot: 'ChilledAffect',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 1v22M2.47 6.5l19.06 11M2.47 17.5l19.06-11M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3.5-.6L6.4 6M20 14l-3.5.6 1.1 3.4M4 14l3.5.6L6.4 18M20 10l-3.5-.6L17.6 6"/></svg>',
});
