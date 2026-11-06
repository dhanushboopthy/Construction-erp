/** The page numbers to show: the first, the last, and the neighbours of the current one. */
export function pageWindow(page: number, pages: number): (number | "gap")[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const shown = new Set([1, pages, page - 1, page, page + 1]);
  const out: (number | "gap")[] = [];
  let last = 0;
  for (const n of [...shown].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)) {
    if (last && n - last > 1) out.push("gap");
    out.push(n);
    last = n;
  }
  return out;
}
