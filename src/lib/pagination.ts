export type PaginationItem = number | "ellipsis";

/**
 * Page numbers to show in a pager: always the first and last page, a window
 * around the current page, and ellipses for the gaps, e.g.
 * `[1, "ellipsis", 4, 5, 6, "ellipsis", 20]`.
 */
export function getPaginationItems(
  page: number,
  pageCount: number,
  siblings = 1,
): PaginationItem[] {
  if (pageCount <= 1) return [1];
  const current = Math.min(Math.max(page, 1), pageCount);

  // Few enough pages to list all of them without any ellipsis.
  if (pageCount <= siblings * 2 + 5) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const start = Math.max(2, current - siblings);
  const end = Math.min(pageCount - 1, current + siblings);
  const items: PaginationItem[] = [1];

  if (start > 2) items.push(start === 3 ? 2 : "ellipsis");
  for (let value = start; value <= end; value += 1) items.push(value);
  if (end < pageCount - 1) items.push(end === pageCount - 2 ? pageCount - 1 : "ellipsis");

  items.push(pageCount);
  return items;
}

/** "Showing 21–40 of 380" range for the current page (1-based, inclusive). */
export function getPageRange(page: number, pageSize: number, totalCount: number) {
  if (totalCount === 0) return { from: 0, to: 0 };
  const from = (page - 1) * pageSize + 1;
  return { from, to: Math.min(page * pageSize, totalCount) };
}
