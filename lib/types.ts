// Core type definitions for the Tileset Segmenter application

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface TileBoundary {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NamedTile extends TileBoundary {
  name: string;
}

export interface ProcessedImage {
  original: HTMLImageElement;
  processed: HTMLCanvasElement;
  threshold: number;
}

export interface ExtractedTile {
  id: string;
  name: string;
  imageData: Blob;
  dimensions: { width: number; height: number };
}

export type TilesetStatus = 'uploaded' | 'processing' | 'selecting' | 'naming' | 'complete';

export interface Tileset {
  id: string;
  name: string;
  file: File;
  processedImage?: ProcessedImage;
  tiles: NamedTile[];
  status: TilesetStatus;
}

// Component Props Interfaces

export interface FileUploaderProps {
  onFilesAdded: (files: File[]) => void;
  maxFiles?: number;
}

export interface ImageProcessorProps {
  imageFile: File;
  onProcessed: (imageData: ProcessedImage) => void;
}

export interface TileSelectorProps {
  processedImage: HTMLCanvasElement;
  onTilesSelected: (tiles: TileBoundary[]) => void;
}

export interface TileNamerProps {
  tiles: TileBoundary[];
  processedImage: HTMLCanvasElement;
  onNamesAssigned: (namedTiles: NamedTile[]) => void;
}

export interface TileGalleryProps {
  tiles: ExtractedTile[];
  onEdit: (tileId: string) => void;
  onRemove: (tileId: string) => void;
}

export interface ExportButtonProps {
  tiles: ExtractedTile[];
  tilesetName?: string;
}
