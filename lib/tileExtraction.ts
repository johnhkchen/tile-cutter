import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { TileBoundary, ExtractedTile } from './types';

/**
 * Extract tile from canvas as Blob
 */
export async function extractTile(
  canvas: HTMLCanvasElement,
  boundary: TileBoundary
): Promise<Blob> {
  console.log('Extracting tile:', boundary);
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = boundary.width;
  tempCanvas.height = boundary.height;

  const ctx = tempCanvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  ctx.drawImage(
    canvas,
    boundary.x, boundary.y, boundary.width, boundary.height,
    0, 0, boundary.width, boundary.height
  );

  return new Promise((resolve, reject) => {
    tempCanvas.toBlob((blob) => {
      if (blob) {
        console.log('Created blob:', blob.type, blob.size, 'bytes');
        resolve(blob);
      } else {
        console.error('Failed to create blob from canvas');
        reject(new Error('Failed to create blob from canvas'));
      }
    }, 'image/png');
  });
}

/**
 * Sanitize filename for cross-platform compatibility
 */
export function sanitizeFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .trim() || 'tile';
}

/**
 * Generate ZIP file from tiles
 */
export async function generateZip(
  tilesetName: string,
  tiles: ExtractedTile[]
): Promise<Blob> {
  const zip = new JSZip();
  const folderName = sanitizeFilename(tilesetName);
  const folder = zip.folder(folderName);

  if (!folder) throw new Error('Failed to create folder in ZIP');

  for (const tile of tiles) {
    const filename = `${sanitizeFilename(tile.name)}.png`;
    folder.file(filename, tile.imageData);
  }

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: {
      level: 6
    }
  });
}

/**
 * Download a blob as a file
 */
export function downloadBlob(blob: Blob, filename: string): void {
  saveAs(blob, filename);
}

/**
 * Extract all tiles from a canvas and create ExtractedTile objects
 */
export async function extractAllTiles(
  canvas: HTMLCanvasElement,
  namedTiles: Array<TileBoundary & { name: string }>,
  onProgress?: (current: number, total: number) => void
): Promise<ExtractedTile[]> {
  console.log('Extracting all tiles:', namedTiles.length);
  const extractedTiles: ExtractedTile[] = [];

  for (let i = 0; i < namedTiles.length; i++) {
    const tile = namedTiles[i];
    const imageData = await extractTile(canvas, tile);

    const extracted = {
      id: tile.id,
      name: tile.name,
      imageData,
      dimensions: {
        width: tile.width,
        height: tile.height,
      },
    };

    console.log('Extracted tile:', extracted.name, 'blob size:', extracted.imageData.size);
    extractedTiles.push(extracted);

    if (onProgress) {
      onProgress(i + 1, namedTiles.length);
    }
  }

  console.log('All tiles extracted:', extractedTiles.length);
  return extractedTiles;
}

/**
 * Create a preview URL from a blob (remember to revoke when done!)
 */
export function createPreviewUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

/**
 * Revoke a preview URL to free up memory
 */
export function revokePreviewUrl(url: string): void {
  URL.revokeObjectURL(url);
}
