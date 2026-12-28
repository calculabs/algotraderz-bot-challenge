// Models point along +Z. Keep the artist's preferred side visible while
// landing every public showcase with the bow to screen right.
const defaultPose = { yaw: 0.68, pitch: 0.285, mirrorX: false };
const editorPose = { yaw: -0.78, pitch: 0.61, mirrorX: false };

export function viewerPose(model, showcase) {
  if (!showcase) return editorPose;
  const pose = model.previewPose;
  if (!pose) return defaultPose;
  const { yaw, pitch } = pose;
  // A head-on, rear or invalid view is unsuitable for the entrance.
  if (!Number.isFinite(yaw) || yaw === 0 || Math.abs(yaw) > Math.PI / 2) return defaultPose;
  return {
    yaw: Math.abs(yaw),
    pitch: Number.isFinite(pitch) ? pitch : defaultPose.pitch,
    mirrorX: yaw < 0,
  };
}
