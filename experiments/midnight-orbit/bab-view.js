import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { Camera } from '@babylonjs/core/Cameras/camera.js';
import '@babylonjs/core/Culling/ray.js';
import { hoverHeat, makeWorld } from './babylon.js';
import { craftKey } from '../../src/fleet.mjs';
import { viewerPose } from './viewer-pose.mjs';

const qx = (a) => Quaternion.RotationAxis(Vector3.Right(), a);
const qy = (a) => Quaternion.RotationAxis(Vector3.Up(), a);
const qz = (a) => Quaternion.RotationAxis(Vector3.Forward(), a);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

export function createViewer() {
  const canvas = document.createElement('canvas'),
    w = makeWorld(canvas, true),
    cam = w.cam;
  cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
  let host,
    item,
    key,
    home,
    zoom = 1,
    yaw,
    pitch,
    W,
    H,
    t = 0,
    last,
    output,
    spinButton,
    spinning = false,
    boostButton,
    boosted = false,
    heat = 0,
    manualLift = 0,
    arrivalUntil = 0,
    dirty,
    opening,
    pose,
    frame,
    entry,
    departure,
    flight,
    disabled;
  // Retain just the last departure for a quick back step or reopen. Refresh
  // telemetry even on a cache hit, since a live update can arrive mid-flight.
  let spare;
  // Cloud intensity changes in place so dragging the slider never reuploads the volume.
  const designKey = (row) => JSON.stringify([row.owner, ...craftKey(row)],
    (key, value) => key === 'cloudIntensity' ? undefined : value);
  function acquire(row) {
    const design = designKey(row);
    let craft;
    if (spare?.design === design) {
      craft = spare;
      spare = null;
      craft.setTelemetry(row);
      craft.ship.setEnabled(true);
    } else {
      craft = w.create(row);
      craft.design = design;
    }
    // A cached craft can move between the editor and the public showcase.
    craft.home = viewerPose(craft.model, !!output);
    return craft;
  }
  // Only the public preview has interactive equipment. A cached craft
  // keeps its switch state through a quick back step or a telemetry refresh.
  function equipment(row) {
    const button = host.closest('.display-case')?.querySelector('.craft-action');
    if (!button) return;
    boostButton.disabled = disabled || row.source === 'error';
    if (boostButton.disabled) setBoost(false, true);
    // Frost Infinity aligns its rings through the shared hover effect.
    button.hidden = !item.deploy;
    if (!item.deploy) {
      button.onclick = null;
      return;
    }
    const action = item.model.deployment;
    button.title = action?.title ?? 'Launch or recall six escorts';
    button.textContent = item.engaged ? 'Recall' : (action?.label ?? 'Launch');
    button.setAttribute('aria-pressed', String(!!item.engaged));
    button.onclick = () => {
      if (!item || flight || departure) return;
      item.engaged = !item.engaged;
      item.deploy(item.engaged);
      equipment(row);
    };
  }
  function release(craft) {
    if (!craft) return;
    spare?.dispose();
    craft.hide();
    spare = craft;
  }
  const touches = new Map();
  function setSpin(on) {
    spinning = on;
    spinButton?.setAttribute('aria-pressed', String(on));
  }
  function setBoost(on, instant = false) {
    item?.setTrick?.(on, instant);
    boosted = on;
    arrivalUntil = 0;
    if (instant) heat = manualLift = Number(on);
    boostButton?.setAttribute('aria-pressed', String(on));
  }
  function stopEffects() {
    setSpin(false);
    setBoost(false, true);
    clearHover();
  }
  function reset() {
    stopEffects();
    touches.clear();
    yaw = home.yaw;
    pitch = home.pitch;
    opening = null;
    setZoom(1);
  }
  function setZoom(z) {
    zoom = clamp(z, 0.65, 2.5);
    dirty = true;
    if (!output) return;
    output.textContent = Math.round(zoom * 100) + '%';
    const panel = host.closest('.display-case');
    panel.querySelector('[data-view=in]').disabled = zoom >= 2.5;
    panel.querySelector('[data-view=out]').disabled = zoom <= 0.65;
  }
  function orbit(dx, dy) {
    setSpin(false);
    yaw += dx;
    pitch = clamp(pitch + dy, -1.53, 1.53);
    dirty = true;
  }
  function adjust(act) {
    if (!item || flight || departure) return;
    settle();
    switch (act) {
      case 'boost':
        if (boostButton && !boostButton.disabled) setBoost(!boosted);
        return;
      case 'spin':
        return setSpin(!spinning);
      case 'reset':
        return reset();
      case 'left':
        return orbit(-0.22, 0);
      case 'right':
        return orbit(0.22, 0);
      case 'up':
        return orbit(0, 0.18);
      case 'down':
        return orbit(0, -0.18);
      case 'in':
        return setZoom(zoom + 0.15);
      case 'out':
        return setZoom(zoom - 0.15);
    }
  }
  function gap() {
    const [a, b] = touches.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  // Test the painted geometry, including openings between wings. Sample
  // even a stationary pointer while the hull turns, outside the input handler.
  let pointer, hovering = false, pickAt = 0;
  function clearHover() {
    pointer = null;
    hovering = false;
    pickAt = 0;
  }
  function hullHover(now) {
    if (!pointer || !boostButton || boostButton.disabled || touches.size) return false;
    if (now >= pickAt) {
      const box = canvas.getBoundingClientRect();
      const x = ((pointer.x - box.left) * canvas.width) / box.width;
      const y = ((pointer.y - box.top) * canvas.height) / box.height;
      hovering = w.scene.pick(x, y, (mesh) =>
        mesh === item.ship || (mesh.isPickable && mesh.isEnabled() && mesh.isDescendantOf(item.ship)), true).hit;
      pickAt = now + 120;
    }
    return hovering;
  }
  window.addEventListener('blur', () => {
    touches.clear();
    clearHover();
  });
  canvas.onpointerdown = (e) => {
    clearHover();
    if (flight || departure || e.button !== 0 || touches.size > 1) return;
    setSpin(false);
    settle();
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointerup = (e) => {
    if (touches.delete(e.pointerId) && !touches.size && e.pointerType !== 'touch') {
      pointer = { x: e.clientX, y: e.clientY };
      pickAt = 0;
    }
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => touches.delete(e.pointerId);
  canvas.onpointerleave = clearHover;
  canvas.onpointermove = (e) => {
    const p = touches.get(e.pointerId);
    if (!p && !touches.size && !e.buttons && e.pointerType !== 'touch' &&
        boostButton && !entry && !flight && !departure) {
      pointer = { x: e.clientX, y: e.clientY };
      pickAt = Math.min(pickAt, performance.now() + 24);
    }
    if (!p) return;
    const old = touches.size === 2 ? gap() : 0;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (old) return setZoom((zoom * gap()) / old);
    orbit((dx / canvas.clientWidth) * 5.6, (dy / canvas.clientHeight) * 3.5);
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (e.metaKey) return;
      e.preventDefault();
      if (flight) return;
      settle();
      const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1);
      setZoom(zoom * Math.exp(-pixels * (e.ctrlKey ? 0.009 : 0.0015)));
    },
    { passive: false },
  );

  function scaleCraft(craft, size) {
    const x = craft.home.mirrorX ? -size : size;
    craft.ship.scaling.set(x, size, size);
  }
  function prepareArrival(craft, row, entering) {
    craft.model.formation?.prepareArrival(
      Boolean(entering && !reduced.matches && !row.drawdown?.breached && row.source !== 'error'),
    );
  }
  // Keep initial camera distance through the turn. Only widen for a wing
  // that would otherwise leave the safe area. Exhaust never affects framing.
  function fit(craft, rotation, initial, zoom) {
    const s = craft.ship;
    scaleCraft(craft, 1);
    s.rotationQuaternion = rotation;
    const mat = s.computeWorldMatrix(true).m,
      formation = craft.model.formation,
      pts = formation?.solo ?? craft.model.fitPositions ?? craft.model.data.positions;
    let l = 99,
      r = -99,
      b = 99,
      top = -99;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i] * mat[0] + pts[i + 1] * mat[4] + pts[i + 2] * mat[8],
        y = pts[i] * mat[1] + pts[i + 1] * mat[5] + pts[i + 2] * mat[9];
      l = Math.min(l, x);
      r = Math.max(r, x);
      b = Math.min(b, y);
      top = Math.max(top, y);
    }
    const radius = craft.model.sweepRadius;
    if (radius) {
      l = Math.min(l, -radius);
      r = Math.max(r, radius);
      b = Math.min(b, -radius);
      top = Math.max(top, radius);
    }
    const opening = initial ?? { width: r - l, height: top - b };
    const ar = W / H,
      h =
        Math.max(
          opening.height / 0.55,
          opening.width / (ar * 0.73),
          (r - l) / (ar * (formation ? 0.74 : 0.82)),
          (top - b) / (formation ? 0.66 : 0.8),
        ) / zoom;
    const cx = (r + l) / 2,
      cy = (b + top) / 2;
    const solo = { cx, cy, h, opening };
    if (!formation) return solo;
    // Fit both views once per angle. Interpolate the camera itself so a
    // different corner becoming the widest point can't kick the zoom.
    for (const p of formation.corners) {
      const x = p.x * mat[0] + p.y * mat[4] + p.z * mat[8];
      const y = p.x * mat[1] + p.y * mat[5] + p.z * mat[9];
      l = Math.min(l, x);
      r = Math.max(r, x);
      b = Math.min(b, y);
      top = Math.max(top, y);
    }
    solo.wide = {
      cx: (r + l) / 2,
      cy: (b + top) / 2,
      h: Math.max(h, (r - l) / (ar * 0.74 * zoom), (top - b) / (0.66 * zoom)),
    };
    return solo;
  }
  function cameraFrame(craft, solo) {
    if (!solo.wide) return solo;
    const mix = craft.model.formation.mix;
    const wide = solo.wide;
    if (mix === 0) return solo;
    if (mix === 1) return wide;
    return {
      cx: solo.cx + mix * (wide.cx - solo.cx),
      cy: solo.cy + mix * (wide.cy - solo.cy),
      h: solo.h + mix * (wide.h - solo.h),
    };
  }
  // Use the same orthographic volume for both hulls. Each keeps its own
  // framing, even when the departing model was rotated or zoomed in.
  function orient() {
    pose = qx(pitch).multiply(qy(yaw));
    frame = fit(item, pose, opening, zoom);
    opening = frame.opening;
    dirty = false;
  }
  function place(craft, f, rotation, x, y, z, size, bob, tilt, boost, transit = 0) {
    const scale = 6 / (f.h * (craft.framing?.() ?? 1));
    const s = craft.ship;
    scaleCraft(craft, scale * size);
    s.position.set(
      6 * x - scale * f.cx * size,
      6 * y + scale * (bob * Math.cos(tilt) - f.cy) * size,
      -10 + z + scale * bob * Math.sin(tilt),
    );
    s.rotationQuaternion = rotation;
    // Captured drags and pinches skip hover picking. Keep the pilot's attention
    // through the gesture without firing the engines or reacting to the entrance.
    const watching = !entry && !flight && !departure && !boostButton?.disabled &&
      (hovering || touches.size > 0);
    craft.update(t, 0.09, 0, 0.76, boost, false, transit, watching);
  }
  function rested(rotation, off) {
    return off
      ? rotation.multiply(qx(-0.09)).multiply(qz(0.21))
      : rotation.multiply(qz(reduced.matches ? 0 : 0.03 * Math.sin(t)));
  }
  const smooth = (a, b, p) => {
    const u = clamp((p - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  };
  // Start the hold on touchdown. Only manual boost should lift the settled hull.
  function holdArrivalBoost() {
    if (reduced.matches || boostButton.disabled) return;
    heat = 1;
    arrivalUntil = t + 0.6;
  }
  function fly(next, step, handoff, done) {
    if (!item || !frame || reduced.matches || flight) return false;
    stopEffects();
    touches.clear();
    settle();
    const incoming = acquire(next);
    prepareArrival(incoming, next, true);
    home = incoming.home;
    const arrival = qx(home.pitch).multiply(qy(home.yaw));
    flight = {
      from: item,
      to: incoming,
      step,
      handoff,
      done,
      next,
      elapsed: 0,
      fromPose: item.ship.rotationQuaternion.clone(),
      fromFrame: cameraFrame(item, frame),
      fromPitch: pitch,
      fromYaw: yaw,
      arrival,
      toFrame: fit(incoming, arrival, null, 1),
    };
    return true;
  }
  function pass(dt, bob) {
    const f = flight;
    f.elapsed += dt;
    const p = reduced.matches ? 1 : Math.min(1, f.elapsed / 1.28);
    const side = f.step,
      aspect = W / H;
    // Bank across opposite sides of the frame at different depths.
    const depart = smooth(0.11, 0.78, p),
      enter = smooth(0, 0.73, p);
    const sweep = qz(-side * 0.28)
      .multiply(qy(-side * 1.45))
      .multiply(qz(side * 0.68));
    if (p < 0.78) {
      const bank = Quaternion.Slerp(f.fromPose, sweep, smooth(0, 0.43, p));
      const thrust = Math.sin(Math.PI * smooth(0, 0.76, p));
      place(
        f.from,
        f.fromFrame,
        bank,
        -side * (0.58 * aspect + 0.51) * depart,
        0.29 * depart,
        -6 * depart,
        1 - 0.62 * depart,
        bob,
        f.fromPitch,
        0,
        thrust,
      );
    } else f.from.hide();
    if (p >= 0.4 && item !== f.to) {
      item = f.to;
      key = item.design;
      reset();
      disabled = !!f.next.drawdown?.breached;
      f.handoff();
      if (flight !== f) return;
    }
    const bank = Quaternion.Slerp(
      sweep,
      rested(f.arrival, !!f.next.drawdown?.breached),
      smooth(0.3, 0.82, p),
    );
    const arrivalScale = 0.38 + 0.48 * enter + 0.14 * smooth(0.43, 1, p);
    place(
      f.to,
      cameraFrame(f.to, f.toFrame),
      bank,
      side * (0.6 * aspect + 0.5) * (1 - enter),
      -0.14 * (1 - enter) + 0.046 * Math.sin(Math.PI * enter),
      -4 * (1 - enter),
      arrivalScale,
      bob,
      home.pitch,
      reduced.matches ? 0 : 1,
    );
    const drift = 1 - smooth(0, 0.84, p);
    w.sky(
      aspect,
      t,
      0,
      t,
      Math.sin(f.fromYaw - home.yaw) * drift - side * 0.53 * Math.sin(Math.PI * p),
      -Math.sin(f.fromPitch - home.pitch) * drift,
      1,
    );
    if (p === 1) {
      release(f.from);
      frame = f.toFrame;
      pose = f.arrival;
      opening = frame.opening;
      dirty = false;
      flight = null;
      holdArrivalBoost();
      f.done();
    }
  }
  function cancelPass() {
    if (!flight) return;
    const cancelled = flight;
    flight = null;
    (cancelled.from === item ? cancelled.to : cancelled.from).dispose();
    cancelled.done(true);
  }
  // Convert a perspective slot into the parallel camera used by the viewer.
  function slotPose(slot) {
    const correction = Quaternion.FromUnitVectorsToRef(
      slot.direction,
      Vector3.Forward(),
      new Quaternion(),
    );
    return correction.multiply(slot.rotation);
  }
  function depart(slot, landed, done) {
    if (!item || !frame || !W || !H || (entry && !entry.started)) return false;
    stopEffects();
    touches.clear();
    cancelPass();
    const dialog = host.closest('dialog');
    const box = host.getBoundingClientRect();
    const opacity = entry ? Number(dialog.style.getPropertyValue('--arrival')) : 1;
    settle();
    const target = host.getBoundingClientRect();
    const center = target.left + target.width / 2;
    const dx = (slot?.x ?? innerWidth * 0.58) - center;
    const dy = (slot?.y ?? (landed ? -0.12 : 1.12) * innerHeight) - target.top - target.height / 2;
    const ship = item.ship;
    departure = {
      dialog,
      done,
      elapsed: 0,
      opacity,
      dx,
      dy,
      x: box.left - target.left,
      y: box.top - target.top,
      position: ship.position.clone(),
      rotation: ship.rotationQuaternion.clone(),
      scale: ship.scaling.y,
      endScale: slot ? (6 * slot.scale) / H : 0.06,
      pose: slot ? slotPose(slot) : qx(landed ? 0.94 : -0.94).multiply(qy(Math.PI)),
    };
    dialog.classList.add('boarding', 'returning');
    dialog.style.setProperty('--arrival', opacity);
    return true;
  }
  function returnToScene(dt) {
    const d = departure;
    d.elapsed += dt;
    const p = reduced.matches ? 1 : Math.min(1, d.elapsed / 0.9);
    const move = smooth(0.04, 1, p);
    const bank = Math.sin(Math.PI * move);
    const x = d.x + (d.dx - d.x) * move;
    const y = d.y + (d.dy - d.y) * move - H * 0.075 * bank;
    host.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    d.dialog.style.setProperty('--arrival', d.opacity * (1 - smooth(0, 0.36, p)));
    const ship = item.ship;
    scaleCraft(item, d.scale + (d.endScale - d.scale) * smooth(0, 0.96, p));
    ship.position.copyFrom(d.position).scaleInPlace(1 - move);
    ship.position.z -= 10 * move;
    ship.rotationQuaternion = qz(-Math.sign(d.dx) * 0.32 * bank).multiply(
      Quaternion.Slerp(d.rotation, d.pose, smooth(0, 0.92, p)),
    );
    item.update(t, 0.09, 0, 0.76, 0, false, bank);
    const fade = 1 - smooth(0, 0.45, p);
    w.sky(
      W / H,
      t,
      0,
      t,
      Math.sin(yaw - home.yaw),
      -Math.sin(pitch - home.pitch),
      1,
      0,
      null,
      d.opacity * fade,
    );
    if (p === 1) d.done();
  }
  function settle() {
    if (!entry) return;
    const { dialog } = entry;
    entry = null;
    host.style.removeProperty('transform');
    dialog.style.removeProperty('--arrival');
    dialog.classList.replace('boarding', 'boarded');
  }
  function approach(dt, bob) {
    const e = entry;
    if (!e.started) {
      e.release?.();
      e.started = true;
    } else e.elapsed += dt;
    const p = reduced.matches ? 1 : Math.min(1, e.elapsed / 1.04);
    const move = smooth(0, 0.8, p);
    const lift = Math.sin(Math.PI * move);
    const turn = smooth(0.03, 0.94, p);
    const rotation = qz(e.side * 0.25 * lift).multiply(
      Quaternion.Slerp(e.pose, rested(pose, disabled), turn),
    );
    // Translate the transparent canvas as the hull crosses the stats rail.
    const shot = cameraFrame(item, frame);
    const size = ((e.scale * shot.h) / H) * (1 - move) + 0.9 * move + 0.1 * smooth(0.48, 1, p);
    const x = e.dx * (1 - move);
    const y = e.dy * (1 - move) - H * 0.092 * lift;
    host.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    e.dialog.style.setProperty('--arrival', smooth(0.32, 0.91, p));
    place(
      item,
      shot,
      rotation,
      ((1 - move) * size * shot.cx) / shot.h,
      ((1 - move) * size * shot.cy) / shot.h,
      0,
      size,
      bob * move,
      pitch,
      reduced.matches ? 0 : 1,
    );
    w.sky(W / H, t, 0, t, e.side * 0.29 * lift, 0, 1, 0, null, smooth(0.53, 0.93, p));
    if (p === 1) {
      settle();
      holdArrivalBoost();
    }
  }
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function render() {
    if (!item || document.hidden || !host.clientWidth || !host.clientHeight) return;
    if (W !== host.clientWidth || H !== host.clientHeight) {
      W = host.clientWidth;
      H = host.clientHeight;
      w.resize(W, H);
      cam.orthoTop = 3;
      cam.orthoBottom = -3;
      cam.orthoLeft = (-3 * W) / H;
      cam.orthoRight = (3 * W) / H;
      if (flight) flight.toFrame = fit(flight.to, flight.arrival, null, 1);
      dirty = true;
    }
    const now = performance.now();
    const dt = Math.min(0.075, (now - last) / 1000);
    if (spinning && !entry && !flight && !departure) {
      yaw += 0.28 * dt;
      dirty = true;
    }
    if (dirty && !flight && !departure) orient();
    if (!reduced.matches) t += dt;
    last = now;
    const bob = reduced.matches ? 0 : 0.059 * Math.sin(1.5 * t);
    if (entry && !entry.started && !item.ship.isReady(true)) return;
    if (departure) returnToScene(dt);
    else if (entry) approach(dt, bob);
    else if (flight) pass(dt, bob);
    else {
      if (reduced.matches) arrivalUntil = 0;
      heat = hoverHeat(heat, boosted || t < arrivalUntil || hullHover(now), dt, reduced.matches);
      manualLift = reduced.matches ? 0 : hoverHeat(manualLift, boosted, dt, false);
      const rotation = rested(pose, disabled);
      const attitude = manualLift ? rotation.multiply(qx(-0.095 * manualLift)) : rotation;
      place(item, cameraFrame(item, frame), attitude, 0, 0.025 * manualLift, 0, 1, bob, pitch, heat);
      w.sky(W / H, t, 0, t, Math.sin(yaw - home.yaw), -Math.sin(pitch - home.pitch), 1);
    }
    w.scene.render();
  }
  function hide() {
    stopEffects();
    settle();
    w.engine.stopRenderLoop(render);
    cancelPass();
    if (departure) {
      departure = null;
      host.style.removeProperty('transform');
      host.closest('dialog').style.removeProperty('--arrival');
    }
    frame = null;
    release(item);
    item = null;
    touches.clear();
    canvas.remove();
  }
  let underside = false;
  function show(target, next, origin) {
    const flip = target.classList.contains('underside');
    const sameSide = underside === flip;
    underside = flip;
    const keep = item && host === target && sameSide && !output;
    const prev = keep && { yaw, pitch, zoom };
    const nextKey = designKey(next);
    disabled = !!next.drawdown?.breached;
    if (sameSide && item && key === nextKey && host === target) {
      item.setTelemetry(next);
      equipment(next);
      return;
    }
    hide();
    key = nextKey;
    host = target;
    output = host.closest('.display-case')?.querySelector('output');
    spinButton = host.closest('.display-case')?.querySelector('[data-view=spin]');
    boostButton = host.closest('.display-case')?.querySelector('[data-view=boost]');
    host.replaceChildren(canvas);
    item = acquire(next);
    prepareArrival(item, next, origin);
    home = item.home;
    equipment(next);
    reset();
    if (prev) {
      yaw = prev.yaw;
      pitch = prev.pitch;
      setZoom(prev.zoom);
    } else if (flip) pitch = -1.17;
    if (origin) {
      // Standings and direct links have no visible ship to lift out of the scene.
      const { slot } = origin;
      const box = host.getBoundingClientRect();
      const dx = slot ? slot.x - box.left - box.width / 2 : box.width * 0.8;
      const dy = slot ? slot.y - box.top - box.height / 2 : box.height * 0.18;
      entry = {
        release: slot?.release,
        scale: slot?.scale ?? box.height * 0.055,
        dx,
        dy,
        side: Math.sign(dx) || 1,
        elapsed: 0,
        pose: slot ? slotPose(slot) : qz(-0.22).multiply(qy(1.45)),
        dialog: host.closest('dialog'),
      };
    }
    last = performance.now();
    w.engine.runRenderLoop(render);
  }
  return { show, hide, adjust, fly, depart, turn: (delta) => orbit(delta, 0) };
}
