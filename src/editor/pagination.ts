export type PageGeometry = {
  pageWidth: number;
  pageHeight: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
};

export type PaginationBlock = {
  id: string;
  height: number;
  lineCount?: number;
  lineHeight?: number;
  marginAfter?: number;
  breakBefore?: boolean;
  keepWithNext?: boolean;
};

export type PagePlacement = {
  blockId: string;
  page: number;
  top: number;
  height: number;
  startLine: number;
  endLine: number;
  overflow: boolean;
};

export type PaginationResult = {
  pageCount: number;
  placements: PagePlacement[];
  overflowBlockIds: string[];
};

export const PAGE_GEOMETRIES = {
  a4: {
    pageWidth: 794,
    pageHeight: 1123,
    marginTop: 76,
    marginRight: 76,
    marginBottom: 76,
    marginLeft: 76,
  },
  letter: {
    pageWidth: 816,
    pageHeight: 1056,
    marginTop: 72,
    marginRight: 72,
    marginBottom: 72,
    marginLeft: 72,
  },
} as const satisfies Record<string, PageGeometry>;

const MIN_WIDOW_LINES = 2;
const MIN_ORPHAN_LINES = 2;
const EPSILON = 0.01;

function positive(value: number, fallback: number) {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Produces a deterministic page plan from measured block and line metrics.
 * It never mutates editor content or selection. Oversized unsplittable blocks
 * are reported once instead of being repeatedly moved to a new page.
 */
export function paginateBlocks(
  blocks: PaginationBlock[],
  geometry: PageGeometry,
): PaginationResult {
  const contentHeight = positive(
    geometry.pageHeight - geometry.marginTop - geometry.marginBottom,
    geometry.pageHeight,
  );
  const placements: PagePlacement[] = [];
  const overflowBlockIds: string[] = [];
  let page = 1;
  let used = 0;

  const nextPage = () => {
    page += 1;
    used = 0;
  };

  const place = (
    block: PaginationBlock,
    height: number,
    startLine: number,
    endLine: number,
    overflow = false,
  ) => {
    placements.push({
      blockId: block.id,
      page,
      top: used,
      height,
      startLine,
      endLine,
      overflow,
    });
    used += height;
  };

  blocks.forEach((block, index) => {
    const marginAfter = Math.max(0, block.marginAfter ?? 0);
    const blockHeight = positive(block.height, 1);
    const lineHeight = block.lineHeight ? positive(block.lineHeight, 1) : 0;
    const lineCount = lineHeight ? Math.max(1, Math.floor(block.lineCount ?? 0)) : 0;
    const isSplittable = lineCount > 0 && lineHeight > 0;

    if (block.breakBefore && used > EPSILON) nextPage();

    if (block.keepWithNext && used > EPSILON) {
      const next = blocks[index + 1];
      if (next) {
        const pairHeight = blockHeight + marginAfter + positive(next.height, 1);
        if (pairHeight <= contentHeight && pairHeight > contentHeight - used + EPSILON) {
          nextPage();
        }
      }
    }

    if (!isSplittable) {
      const required = blockHeight + marginAfter;
      if (required <= contentHeight && required > contentHeight - used + EPSILON && used > EPSILON) {
        nextPage();
      }

      const overflow = required > contentHeight + EPSILON;
      if (overflow && used > EPSILON) nextPage();
      place(block, blockHeight, 0, 0, overflow);
      used += marginAfter;
      if (overflow) overflowBlockIds.push(block.id);
      return;
    }

    let startLine = 0;
    while (startLine < lineCount) {
      const remainingLines = lineCount - startLine;
      const available = contentHeight - used;
      const linesThatFit = Math.floor((available + EPSILON) / lineHeight);

      if (remainingLines <= linesThatFit) {
        place(block, remainingLines * lineHeight, startLine, lineCount);
        startLine = lineCount;
        used += marginAfter;
        break;
      }

      const linesForThisPage = Math.min(
        linesThatFit,
        remainingLines - MIN_WIDOW_LINES,
      );
      if (linesForThisPage < MIN_ORPHAN_LINES) {
        if (used <= EPSILON) {
          // A pathological line height cannot fit the minimum line policy.
          // Place one line and flag it instead of entering a reflow loop.
          place(block, lineHeight, startLine, startLine + 1, true);
          overflowBlockIds.push(block.id);
          startLine += 1;
        }
        nextPage();
        continue;
      }

      place(
        block,
        linesForThisPage * lineHeight,
        startLine,
        startLine + linesForThisPage,
      );
      startLine += linesForThisPage;
      nextPage();
    }
  });

  return {
    pageCount: placements.length > 0 ? page : 0,
    placements,
    overflowBlockIds: [...new Set(overflowBlockIds)],
  };
}

export function graphemeBoundaries(value: string, locale = 'ks') {
  if (typeof Intl.Segmenter !== 'function') {
    const boundaries = [0];
    let offset = 0;
    for (const character of value) {
      offset += character.length;
      boundaries.push(offset);
    }
    return boundaries;
  }

  const boundaries = Array.from(
    new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(value),
    (segment) => segment.index,
  );
  boundaries.push(value.length);
  return [...new Set(boundaries)];
}
