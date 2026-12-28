import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';

// Each joint has a rotation and a translation in board space. Adjacent
// thigh/shin pairs share the same knee and blend across the fabric there.
export const joint = {
  body: 1,
  head: 2,
  trail: 3,
  reach: 5,
  lead: 7,
  back: 9,
  frontBoot: 11,
  backBoot: 12,
  trailHand: 13,
  reachHand: 14,
};
const v = (x, y, z) => new Vector3(x, y, z);
const hip = v(-0.235, 0.744, -0.138);
export const helmetCenter = v(0.421, 1.362, 0.171);
const trail = v(0.285, 1.074, -0.107);
const reach = v(0.07, 1.137, 0.227);
export const palms = {
  [joint.trail]: v(0.801, 0.278, -0.504),
  [joint.reach]: v(0.056, 1.195, 1.207),
};

// Use the same bone lengths for both legs. Each knee tracks the direction
// of its boot, so the rear knee folds forward instead of bowing out aft.
function kneeAt(root, ankle, pole) {
  const axis = ankle.subtract(root);
  const length = axis.length();
  axis.scaleInPlace(1 / length);
  const thigh = 0.59,
    shin = 0.565;
  const along = (length * length + thigh * thigh - shin * shin) / (2 * length);
  const bend = pole.subtract(axis.scale(Vector3.Dot(axis, pole))).normalize();
  return root
    .add(axis.scale(along))
    .add(bend.scale(Math.sqrt(Math.max(0, thigh * thigh - along * along))));
}
export const legs = [
  [joint.lead, v(-0.284, 0.752, -0.017), v(0.114, 0.231, 0.817), v(0.72, 0, 0.86)],
  [joint.back, v(-0.186, 0.736, -0.259), v(0.094, 0.217, -0.539), v(1, 0, 0.46)],
].map(([index, root, ankle, pole]) => ({
  index,
  root,
  ankle,
  pole,
  knee: kneeAt(root, ankle, pole),
}));
export const arms = [
  {
    index: joint.trail,
    hand: joint.trailHand,
    shoulder: trail,
    elbow: v(0.589, 0.754, -0.337),
    wrist: v(0.781, 0.333, -0.497),
  },
  {
    index: joint.reach,
    hand: joint.reachHand,
    shoulder: reach,
    elbow: v(-0.038, 1.234, 0.705),
    wrist: v(0.053, 1.198, 1.153),
  },
];
const align = (a, b) =>
  Quaternion.FromUnitVectorsToRef(a.normalize(), b.normalize(), new Quaternion());
const rotate = (p, q) => p.rotateByQuaternionToRef(q, Vector3.Zero());

// Fold the limbs in angles, then carry the endpoints forward along each
// link. This keeps every bone the same length through the entire lift.
const seated = Quaternion.RotationAxis(Vector3.Up(), -0.55);
const up = Quaternion.RotationYawPitchRoll(-0.06, -0.346, 0.852);
const identity = Quaternion.Identity();
const ease = (x) => {
  const a = Math.max(0, Math.min(1, x));
  return a * a * (3 - 2 * a);
};
const turn = (q, t) => Quaternion.Slerp(identity, q, t);
const local = (p) => rotate(p, seated);
export function surfPose(out, rise, time) {
  function set(index, q, from, to) {
    q.toArray(out, index * 8);
    to.subtract(rotate(from, q)).toArray(out, index * 8 + 4);
  }
  const lift = ease(rise);
  const fold = ease((rise - 0.12) / 0.76);
  const breath = Math.sin(2.3 * time) * lift;
  const center = Vector3.Lerp(hip, v(-0.78, 3.635, -0.63), lift);
  center.y += 0.073 * breath;
  center.x += 0.33 * Math.sin(Math.PI * lift);
  const spine = turn(up, ease(rise / 0.81));
  const move = (p) => rotate(p.subtract(hip), spine).add(center);
  set(joint.body, spine, hip, center);
  const nod = Quaternion.RotationYawPitchRoll(
    0.55 * fold,
    0.075 * fold + 0.035 * breath,
    0.11 * fold,
  );
  set(joint.head, nod, helmetCenter, move(helmetCenter));
  function link(index, a, b, start, goal, amount) {
    const d = b.subtract(a);
    const q = turn(align(d.clone(), local(goal)), amount);
    set(index, q, a, start);
    return start.add(rotate(d, q));
  }
  for (const { index, root, knee, ankle } of legs) {
    const front = index === joint.lead;
    const side = front ? 1 : -1;
    const start = center.add(Vector3.Lerp(root.subtract(hip), local(v(0, 0, 0.123 * side)), fold));
    const bent = link(index, root, knee, start, v(0.384, -0.083, 0.441 * side), fold);
    const foot = link(
      index + 1,
      knee,
      ankle,
      bent,
      v(front ? 0.105 : -0.093, front ? 0.076 : -0.055, -0.55 * side),
      fold,
    );
    const shoe = Quaternion.RotationYawPitchRoll(front ? 1.96 : -1.94, 0, 0.06 * side);
    set(front ? joint.frontBoot : joint.backBoot, turn(shoe, fold), ankle, foot);
  }
  for (const { index, hand, shoulder, elbow, wrist } of arms) {
    const side = index === joint.reach ? 1 : -1;
    const bent = link(index, shoulder, elbow, move(shoulder), v(-0.036, -0.47, 0.191 * side), fold);
    const tip = link(
      index + 1,
      elbow,
      wrist,
      bent,
      v(0.44, 0.028 + 0.028 * breath, 0.139 * side),
      ease((rise - 0.18) / 0.82),
    );
    // Turn the palms skyward as the knees tuck. The leading fingers
    // point down the board in the bind pose and the other hand trails low.
    const fingers = local(v(0.82, 0.07, 0.57 * side)).normalize();
    const across = Vector3.Cross(Vector3.Up(), fingers).normalize();
    const sky = Vector3.Cross(fingers, across);
    const open =
      side > 0
        ? Quaternion.RotationQuaternionFromAxis(across.negate(), sky.negate(), fingers)
        : Quaternion.RotationQuaternionFromAxis(sky, fingers.negate(), across.negate());
    set(hand, turn(open, ease((rise - 0.13) / 0.8)), wrist, tip);
  }
  return lift;
}
