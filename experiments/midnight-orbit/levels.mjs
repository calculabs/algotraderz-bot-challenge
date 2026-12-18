// Only active ranked accounts can earn a place in orbit. Preserve board order
// and stable account ids even when the roster or rank order changes.
export function levels(ranking) {
  const orbit = [],
    hangar = [];
  for (const row of ranking) {
    (row.rank >= 1 && row.rank <= 3 ? orbit : hangar).push(row.id);
  }
  return { orbit, hangar };
}

export function deckLayout(ids, selected, width, height) {
  const cols = Math.min(ids.length || 1, width < 640 ? 2 : width < 1060 ? 3 : 4);
  const rows = height < 510 ? 1 : Math.min(2, Math.ceil(ids.length / cols) || 1);
  const capacity = cols * rows;
  const page = Math.floor(Math.max(0, ids.indexOf(selected)) / capacity);
  const visible = ids.slice(page * capacity, (page + 1) * capacity);
  const deck = visible.map((id, i) => {
    const row = Math.floor(i / cols);
    const count = Math.min(cols, visible.length - row * cols);
    return {
      id,
      x: 0.5 + (((i % cols) - (count - 1) / 2) * 0.94) / cols,
      y: 0.335 + ((row + 0.43) * 0.525) / rows,
    };
  });
  return { deck, cols, rows, page, capacity, pages: Math.ceil(ids.length / capacity) };
}
