import { RGB, TileBoundary } from './types';

/**
 * Merge overlapping or nesting tiles into larger bounding boxes
 * Two tiles are merged only if they actually overlap (not just touching/adjacent)
 */
function mergeContiguousTiles(tiles: TileBoundary[]): TileBoundary[] {
  if (tiles.length === 0) return tiles;

  // Helper to check if two tiles actually overlap (not just adjacent)
  const doOverlap = (a: TileBoundary, b: TileBoundary): boolean => {
    // Calculate boundaries
    const aLeft = a.x;
    const aRight = a.x + a.width;
    const aTop = a.y;
    const aBottom = a.y + a.height;

    const bLeft = b.x;
    const bRight = b.x + b.width;
    const bTop = b.y;
    const bBottom = b.y + b.height;

    // Check if they actually overlap (strict inequality - no touching)
    // For overlap: one must start before the other ends
    const horizontalOverlap = aLeft < bRight && aRight > bLeft;
    const verticalOverlap = aTop < bBottom && aBottom > bTop;

    return horizontalOverlap && verticalOverlap;
  };

  // Merge two tiles into a single bounding box
  const mergeTiles = (a: TileBoundary, b: TileBoundary): TileBoundary => {
    const minX = Math.min(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxX = Math.max(a.x + a.width, b.x + b.width);
    const maxY = Math.max(a.y + a.height, b.y + b.height);

    return {
      id: crypto.randomUUID(),
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  };

  // Use iterative approach to group overlapping tiles
  let merged = [...tiles];
  let didMerge = true;

  while (didMerge) {
    didMerge = false;

    for (let i = 0; i < merged.length; i++) {
      for (let j = i + 1; j < merged.length; j++) {
        if (doOverlap(merged[i], merged[j])) {
          // Merge these two overlapping tiles
          const newTile = mergeTiles(merged[i], merged[j]);
          merged = [
            ...merged.slice(0, i),
            ...merged.slice(i + 1, j),
            ...merged.slice(j + 1),
            newTile,
          ];
          didMerge = true;
          break;
        }
      }
      if (didMerge) break;
    }
  }

  return merged;
}

/**
 * Sort tiles in reading order: left-to-right, top-to-bottom
 * Groups tiles into rows based on vertical overlap, then sorts within rows
 */
export function sortTilesInReadingOrder(tiles: TileBoundary[]): TileBoundary[] {
  if (tiles.length === 0) return tiles;

  // Helper to check if two tiles overlap vertically (are in the same "row")
  const verticallyOverlap = (a: TileBoundary, b: TileBoundary): boolean => {
    const aTop = a.y;
    const aBottom = a.y + a.height;
    const bTop = b.y;
    const bBottom = b.y + b.height;

    // Check if they overlap by more than 30% of the smaller height
    const overlapStart = Math.max(aTop, bTop);
    const overlapEnd = Math.min(aBottom, bBottom);
    const overlap = Math.max(0, overlapEnd - overlapStart);
    const minHeight = Math.min(a.height, b.height);

    return overlap > minHeight * 0.3;
  };

  // Group tiles into rows
  const rows: TileBoundary[][] = [];
  const assigned = new Set<string>();

  // Sort tiles by top y-coordinate first, then by left x-coordinate for tiebreaker
  // This favors top-left corner when tiles have similar vertical positions
  const sortedByY = [...tiles].sort((a, b) => {
    const yDiff = a.y - b.y;
    if (yDiff !== 0) return yDiff;
    // If y positions are same, sort by x (left to right)
    return a.x - b.x;
  });

  for (const tile of sortedByY) {
    if (assigned.has(tile.id)) continue;

    // Start a new row with this tile
    const row: TileBoundary[] = [tile];
    assigned.add(tile.id);

    // Find all other tiles that overlap vertically with any tile in this row
    for (const otherTile of sortedByY) {
      if (assigned.has(otherTile.id)) continue;

      // Check if this tile overlaps with any tile already in the row
      if (row.some(rowTile => verticallyOverlap(rowTile, otherTile))) {
        row.push(otherTile);
        assigned.add(otherTile.id);
      }
    }

    rows.push(row);
  }

  // Sort each row by x-coordinate (left to right), with y as tiebreaker (favor top)
  rows.forEach(row => row.sort((a, b) => {
    const xDiff = a.x - b.x;
    if (xDiff !== 0) return xDiff;
    // If x positions are same, sort by y (top to bottom)
    return a.y - b.y;
  }));

  // Flatten rows back into a single array
  return rows.flat();
}

/**
 * Remove background from image using edge-based flood fill
 * Only removes pixels that match the target color AND are connected to the edges
 * This prevents removing similar colors inside the subject
 */
export function removeBackground(
  canvas: HTMLCanvasElement,
  targetColor: RGB,
  threshold: number
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  // Helper to calculate color distance
  const colorDistance = (x: number, y: number): number => {
    const idx = (y * width + x) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return Math.sqrt(
      Math.pow(r - targetColor.r, 2) +
      Math.pow(g - targetColor.g, 2) +
      Math.pow(b - targetColor.b, 2)
    );
  };

  // Track which pixels to remove
  const toRemove = new Set<number>();
  const visited = new Set<number>();

  // Flood fill from a starting point
  const floodFill = (startX: number, startY: number) => {
    const stack: Array<[number, number]> = [[startX, startY]];

    while (stack.length > 0) {
      const [x, y] = stack.pop()!;

      // Bounds check
      if (x < 0 || x >= width || y < 0 || y >= height) continue;

      const pixelIndex = y * width + x;

      // Skip if already visited
      if (visited.has(pixelIndex)) continue;
      visited.add(pixelIndex);

      // Check if this pixel matches the background color
      if (colorDistance(x, y) < threshold) {
        toRemove.add(pixelIndex);

        // Add neighbors to stack
        stack.push([x + 1, y]);
        stack.push([x - 1, y]);
        stack.push([x, y + 1]);
        stack.push([x, y - 1]);
      }
    }
  };

  // Start flood fill from all edges
  // Top and bottom edges
  for (let x = 0; x < width; x++) {
    floodFill(x, 0); // Top edge
    floodFill(x, height - 1); // Bottom edge
  }

  // Left and right edges
  for (let y = 0; y < height; y++) {
    floodFill(0, y); // Left edge
    floodFill(width - 1, y); // Right edge
  }

  // Remove all marked pixels
  toRemove.forEach(pixelIndex => {
    const dataIndex = pixelIndex * 4;
    data[dataIndex + 3] = 0; // Set alpha to 0
  });

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Remove background at a specific point (for manual targeting)
 * Useful for removing enclosed background areas
 */
export function removeBackgroundAtPoint(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  targetColor: RGB,
  threshold: number
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  // Helper to calculate color distance
  const colorDistance = (px: number, py: number): number => {
    const idx = (py * width + px) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return Math.sqrt(
      Math.pow(r - targetColor.r, 2) +
      Math.pow(g - targetColor.g, 2) +
      Math.pow(b - targetColor.b, 2)
    );
  };

  const toRemove = new Set<number>();
  const visited = new Set<number>();
  const stack: Array<[number, number]> = [[x, y]];

  while (stack.length > 0) {
    const [px, py] = stack.pop()!;

    if (px < 0 || px >= width || py < 0 || py >= height) continue;

    const pixelIndex = py * width + px;
    if (visited.has(pixelIndex)) continue;
    visited.add(pixelIndex);

    if (colorDistance(px, py) < threshold) {
      toRemove.add(pixelIndex);
      stack.push([px + 1, py]);
      stack.push([px - 1, py]);
      stack.push([px, py + 1]);
      stack.push([px, py - 1]);
    }
  }

  toRemove.forEach(pixelIndex => {
    const dataIndex = pixelIndex * 4;
    data[dataIndex + 3] = 0;
  });

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Load image file to canvas
 */
export async function loadImageToCanvas(
  file: File
): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(img.src); // Clean up object URL
      resolve(canvas);
    };

    img.onerror = () => {
      URL.revokeObjectURL(img.src); // Clean up on error too
      reject(new Error('Failed to load image'));
    };

    img.src = URL.createObjectURL(file);
  });
}

/**
 * Auto-detect tile boundaries using connected components with "moat" detection
 * Finds central objects that have transparent space (moat) around them
 */
export function autoDetectTiles(
  canvas: HTMLCanvasElement,
  minArea: number = 1000,
  minMoatWidth: number = 5
): TileBoundary[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  // Create a visited array
  const visited = new Array(width * height).fill(false);
  const tiles: TileBoundary[] = [];

  // Helper function to check if a pixel is opaque
  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const index = (y * width + x) * 4;
    return data[index + 3] > 50; // More than 50 alpha = opaque
  };

  // Check if a bounding box has a "moat" (transparent border) around it
  const hasMoat = (bbox: TileBoundary, moatWidth: number): boolean => {
    const { x, y, width: w, height: h } = bbox;

    // Check if there's space for a moat
    if (x < moatWidth || y < moatWidth ||
        x + w + moatWidth > width || y + h + moatWidth > height) {
      return false; // Too close to edge
    }

    let transparentPixels = 0;
    let totalPixels = 0;

    // Check pixels in the moat region (border around the bbox)
    for (let dy = -moatWidth; dy < h + moatWidth; dy++) {
      for (let dx = -moatWidth; dx < w + moatWidth; dx++) {
        // Skip the interior of the bbox
        if (dx >= 0 && dx < w && dy >= 0 && dy < h) continue;

        const checkX = x + dx;
        const checkY = y + dy;

        if (checkX >= 0 && checkX < width && checkY >= 0 && checkY < height) {
          totalPixels++;
          if (!isOpaque(checkX, checkY)) {
            transparentPixels++;
          }
        }
      }
    }

    // At least 70% of the moat should be transparent
    return totalPixels > 0 && (transparentPixels / totalPixels) > 0.7;
  };

  // Flood fill to find connected components
  const floodFill = (startX: number, startY: number): TileBoundary | null => {
    const stack: Array<[number, number]> = [[startX, startY]];
    let minX = startX, maxX = startX, minY = startY, maxY = startY;
    let pixelCount = 0;

    while (stack.length > 0) {
      const [x, y] = stack.pop()!;
      const index = y * width + x;

      if (visited[index] || !isOpaque(x, y)) continue;

      visited[index] = true;
      pixelCount++;

      // Update bounding box
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      // Add neighbors to stack
      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }

    const area = (maxX - minX + 1) * (maxY - minY + 1);
    if (area < minArea) return null;

    // Add some padding to the bounding box
    const padding = 2;
    const bbox = {
      id: crypto.randomUUID(),
      x: Math.max(0, minX - padding),
      y: Math.max(0, minY - padding),
      width: Math.min(width - Math.max(0, minX - padding), maxX - minX + 1 + padding * 2),
      height: Math.min(height - Math.max(0, minY - padding), maxY - minY + 1 + padding * 2),
    };

    // Check if this object has a moat around it
    if (hasMoat(bbox, minMoatWidth)) {
      return bbox;
    }

    return null;
  };

  // Scan for unvisited opaque pixels
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (!visited[index] && isOpaque(x, y)) {
        const tile = floodFill(x, y);
        if (tile) tiles.push(tile);
      }
    }
  }

  // Merge contiguous tiles into larger bounding boxes
  const merged = mergeContiguousTiles(tiles);

  // Sort tiles in reading order (left-to-right, top-to-bottom)
  return sortTilesInReadingOrder(merged);
}

/**
 * Fallback auto-detect without moat requirement (finds all objects)
 */
export function autoDetectTilesSimple(
  canvas: HTMLCanvasElement,
  minArea: number = 1000
): TileBoundary[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  const visited = new Array(width * height).fill(false);
  const tiles: TileBoundary[] = [];

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const index = (y * width + x) * 4;
    return data[index + 3] > 50;
  };

  const floodFill = (startX: number, startY: number): TileBoundary | null => {
    const stack: Array<[number, number]> = [[startX, startY]];
    let minX = startX, maxX = startX, minY = startY, maxY = startY;

    while (stack.length > 0) {
      const [x, y] = stack.pop()!;
      const index = y * width + x;

      if (visited[index] || !isOpaque(x, y)) continue;

      visited[index] = true;

      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);

      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }

    const area = (maxX - minX + 1) * (maxY - minY + 1);
    if (area < minArea) return null;

    const padding = 2;
    return {
      id: crypto.randomUUID(),
      x: Math.max(0, minX - padding),
      y: Math.max(0, minY - padding),
      width: Math.min(width - Math.max(0, minX - padding), maxX - minX + 1 + padding * 2),
      height: Math.min(height - Math.max(0, minY - padding), maxY - minY + 1 + padding * 2),
    };
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (!visited[index] && isOpaque(x, y)) {
        const tile = floodFill(x, y);
        if (tile) tiles.push(tile);
      }
    }
  }

  // Merge contiguous tiles into larger bounding boxes
  const merged = mergeContiguousTiles(tiles);

  // Sort tiles in reading order (left-to-right, top-to-bottom)
  return sortTilesInReadingOrder(merged);
}

/**
 * Get the color of a pixel at the specified coordinates
 */
export function getPixelColor(
  canvas: HTMLCanvasElement,
  x: number,
  y: number
): RGB {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(x, y, 1, 1);
  const data = imageData.data;

  return {
    r: data[0],
    g: data[1],
    b: data[2],
  };
}

/**
 * Post-processing cleanup to remove remaining background artifacts
 * This is a hybrid approach that:
 * 1. Removes any remaining pixels similar to background color
 * 2. Removes small isolated opaque regions (noise)
 * 3. Cleans up semi-transparent edges
 */
export function cleanupBackground(
  canvas: HTMLCanvasElement,
  targetColor: RGB,
  threshold: number,
  minRegionSize: number = 50
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;

  // Helper to calculate color distance
  const colorDistance = (r: number, g: number, b: number): number => {
    return Math.sqrt(
      Math.pow(r - targetColor.r, 2) +
      Math.pow(g - targetColor.g, 2) +
      Math.pow(b - targetColor.b, 2)
    );
  };

  // Step 1: Remove any remaining pixels close to background color
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];

      // Skip already transparent pixels
      if (alpha === 0) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Remove if close to background color
      if (colorDistance(r, g, b) < threshold) {
        data[idx + 3] = 0;
      }
    }
  }

  // Step 2: Clean up semi-transparent edges (likely artifacts)
  const edgeAlphaThreshold = 128;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0 && data[i] < edgeAlphaThreshold) {
      data[i] = 0; // Make fully transparent
    }
  }

  // Step 3: Remove small isolated regions
  const visited = new Array(width * height).fill(false);

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const idx = (y * width + x) * 4;
    return data[idx + 3] > 0;
  };

  const measureRegion = (startX: number, startY: number): number => {
    const stack: Array<[number, number]> = [[startX, startY]];
    const regionPixels: number[] = [];
    let count = 0;

    while (stack.length > 0) {
      const [x, y] = stack.pop()!;
      const index = y * width + x;

      if (visited[index] || !isOpaque(x, y)) continue;

      visited[index] = true;
      regionPixels.push(index);
      count++;

      // Add neighbors
      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }

    // If region is too small, mark it for removal
    if (count < minRegionSize) {
      for (const pixelIndex of regionPixels) {
        const dataIndex = pixelIndex * 4;
        data[dataIndex + 3] = 0; // Make transparent
      }
    }

    return count;
  };

  // Scan for small regions
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (!visited[index] && isOpaque(x, y)) {
        measureRegion(x, y);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
