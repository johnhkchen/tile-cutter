import { create } from 'zustand';
import { Tileset, ProcessedImage, TileBoundary, NamedTile, ExtractedTile } from '@/lib/types';

interface TilesetStore {
  // Upload state
  tilesets: Tileset[];
  addTilesets: (files: File[]) => void;
  removeTileset: (id: string) => void;

  // Current working tileset
  currentTilesetId: string | null;
  setCurrentTileset: (id: string) => void;

  // Processing state
  updateTilesetProcessing: (id: string, data: ProcessedImage) => void;
  updateTilesetStatus: (id: string, status: Tileset['status']) => void;

  // Tiles state
  addTiles: (tilesetId: string, tiles: TileBoundary[]) => void;
  updateTileNames: (tilesetId: string, names: NamedTile[]) => void;
  removeTile: (tilesetId: string, tileId: string) => void;

  // Export state
  extractedTiles: Record<string, ExtractedTile[]>;
  setExtractedTiles: (tilesetId: string, tiles: ExtractedTile[]) => void;

  // Utility getters
  getCurrentTileset: () => Tileset | undefined;
  resetStore: () => void;
}

const initialState = {
  tilesets: [],
  currentTilesetId: null,
  extractedTiles: {},
};

export const useTilesetStore = create<TilesetStore>((set, get) => ({
  ...initialState,

  addTilesets: (files: File[]) => {
    const newTilesets: Tileset[] = files.map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      file,
      tiles: [],
      status: 'uploaded',
    }));

    set((state) => ({
      tilesets: [...state.tilesets, ...newTilesets],
      currentTilesetId: state.currentTilesetId || newTilesets[0]?.id || null,
    }));
  },

  removeTileset: (id: string) => {
    set((state) => {
      const newTilesets = state.tilesets.filter(t => t.id !== id);
      const newExtractedTiles = { ...state.extractedTiles };
      delete newExtractedTiles[id];

      return {
        tilesets: newTilesets,
        extractedTiles: newExtractedTiles,
        currentTilesetId: state.currentTilesetId === id
          ? (newTilesets[0]?.id || null)
          : state.currentTilesetId,
      };
    });
  },

  setCurrentTileset: (id: string) => {
    set({ currentTilesetId: id });
  },

  updateTilesetProcessing: (id: string, data: ProcessedImage) => {
    set((state) => ({
      tilesets: state.tilesets.map(tileset =>
        tileset.id === id
          ? { ...tileset, processedImage: data, status: 'processing' as const }
          : tileset
      ),
    }));
  },

  updateTilesetStatus: (id: string, status: Tileset['status']) => {
    set((state) => ({
      tilesets: state.tilesets.map(tileset =>
        tileset.id === id
          ? { ...tileset, status }
          : tileset
      ),
    }));
  },

  addTiles: (tilesetId: string, tiles: TileBoundary[]) => {
    set((state) => ({
      tilesets: state.tilesets.map(tileset =>
        tileset.id === tilesetId
          ? {
              ...tileset,
              tiles: tiles.map(tile => ({ ...tile, name: '' })),
              status: 'naming' as const,
            }
          : tileset
      ),
    }));
  },

  updateTileNames: (tilesetId: string, names: NamedTile[]) => {
    set((state) => ({
      tilesets: state.tilesets.map(tileset =>
        tileset.id === tilesetId
          ? { ...tileset, tiles: names, status: 'complete' as const }
          : tileset
      ),
    }));
  },

  removeTile: (tilesetId: string, tileId: string) => {
    set((state) => ({
      tilesets: state.tilesets.map(tileset =>
        tileset.id === tilesetId
          ? { ...tileset, tiles: tileset.tiles.filter(t => t.id !== tileId) }
          : tileset
      ),
    }));
  },

  setExtractedTiles: (tilesetId: string, tiles: ExtractedTile[]) => {
    set((state) => ({
      extractedTiles: {
        ...state.extractedTiles,
        [tilesetId]: tiles,
      },
    }));
  },

  getCurrentTileset: () => {
    const state = get();
    return state.tilesets.find(t => t.id === state.currentTilesetId);
  },

  resetStore: () => {
    set(initialState);
  },
}));
