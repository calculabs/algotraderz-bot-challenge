// Small fleet models use every other sample of dense parametric surfaces.
// Keep the endpoints, original normals, UVs and winding. A closed pipe has
// no duplicate final column, so its last quad wraps back to the first.
export function flightGrid(indices, start, rows, cols, closed = false) {
  const stride = closed ? cols : cols + 1;
  const di = rows >= 12 ? 2 : 1;
  const dj = cols >= 12 ? 2 : 1;
  for (let i = 0; i < rows; i += di) {
    const a = start + i * stride;
    const b = start + Math.min(i + di, rows) * stride;
    for (let j = 0; j < cols; j += dj) {
      const end = Math.min(j + dj, cols);
      const k = closed && end === cols ? 0 : end;
      indices.push(a + j, b + j, a + k, a + k, b + j, b + k);
    }
  }
}
