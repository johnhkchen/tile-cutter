'use client';

import { useState, useEffect } from 'react';
import { TileNamerProps, NamedTile } from '@/lib/types';
import { sanitizeFilename } from '@/lib/tileExtraction';
import { Hash, List } from 'lucide-react';

export default function TileNamer({ tiles, processedImage, onNamesAssigned }: TileNamerProps) {
  const [namedTiles, setNamedTiles] = useState<NamedTile[]>(
    tiles.map(tile => ({ ...tile, name: '' }))
  );
  const [bulkNames, setBulkNames] = useState('');
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  // Generate thumbnails for all tiles
  useEffect(() => {
    const generateThumbnails = async () => {
      const thumbs: Record<string, string> = {};

      for (const tile of tiles) {
        const thumbCanvas = document.createElement('canvas');
        const maxSize = 64; // 64x64 thumbnail
        const scale = Math.min(maxSize / tile.width, maxSize / tile.height);

        thumbCanvas.width = tile.width * scale;
        thumbCanvas.height = tile.height * scale;

        const ctx = thumbCanvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(
            processedImage,
            tile.x, tile.y, tile.width, tile.height,
            0, 0, thumbCanvas.width, thumbCanvas.height
          );
          thumbs[tile.id] = thumbCanvas.toDataURL('image/png');
        }
      }

      setThumbnails(thumbs);
    };

    generateThumbnails();
  }, [tiles, processedImage]);

  const handleNameChange = (index: number, name: string) => {
    const updated = [...namedTiles];
    updated[index] = { ...updated[index], name };
    setNamedTiles(updated);
  };

  const handleAutoNumber = () => {
    const updated = namedTiles.map((tile, index) => ({
      ...tile,
      name: `tile_${String(index + 1).padStart(2, '0')}`,
    }));
    setNamedTiles(updated);
  };

  // Convert text to snake_case
  const toSnakeCase = (text: string): string => {
    return text
      .toLowerCase()                    // Convert to lowercase
      .replace(/\s+/g, '_')             // Replace spaces with underscores
      .replace(/[^a-z0-9_]/g, '')       // Remove all non-alphanumeric except underscores
      .replace(/_+/g, '_')              // Collapse multiple underscores
      .replace(/^_+|_+$/g, '');         // Remove leading/trailing underscores
  };

  const handlePasteList = () => {
    // Split by both newlines and commas, then filter empty entries
    const rawNames = bulkNames
      .split(/[\n,]+/)                  // Split by newlines OR commas
      .map(n => n.trim())               // Trim whitespace
      .filter(n => n.length > 0);       // Remove empty strings

    // Convert each name to snake_case
    const names = rawNames.map(name => toSnakeCase(name));

    const updated = namedTiles.map((tile, index) => ({
      ...tile,
      name: names[index] || tile.name || `tile_${index + 1}`,
    }));
    setNamedTiles(updated);
    setBulkNames('');
  };

  const handleNext = () => {
    // Ensure all tiles have names
    const finalTiles = namedTiles.map((tile, index) => ({
      ...tile,
      name: tile.name || `tile_${index + 1}`,
    }));
    onNamesAssigned(finalTiles);
  };

  const allNamed = namedTiles.every(tile => tile.name.trim() !== '');

  return (
    <div className="space-y-4">
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Name Tiles ({namedTiles.length} tiles)</h3>

        {/* Bulk Actions */}
        <div className="mb-6 p-4 bg-gray-50 rounded">
          <p className="text-sm font-medium text-gray-700 mb-3">Bulk Actions</p>
          <div className="flex gap-2 mb-3">
            <button
              onClick={handleAutoNumber}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors flex items-center gap-2"
            >
              <Hash className="w-4 h-4" />
              Auto Number
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-sm text-gray-600">
              Paste list (one name per line or comma-separated):
            </label>
            <textarea
              value={bulkNames}
              onChange={(e) => setBulkNames(e.target.value)}
              placeholder="Artichoke Plant&#10;Green Pea, Yellow Corn&#10;Red Tomato!"
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-400"
              rows={4}
            />
            <p className="text-xs text-gray-500">
              Names will be converted to snake_case (e.g., "Red Tomato!" → "red_tomato")
            </p>
            <button
              onClick={handlePasteList}
              disabled={!bulkNames.trim()}
              className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <List className="w-4 h-4" />
              Apply Names
            </button>
          </div>
        </div>

        {/* Individual Tile Names */}
        <div className="space-y-3 max-h-[500px] overflow-y-auto">
          {namedTiles.map((tile, index) => (
            <div key={tile.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded">
              <div className="flex-shrink-0 w-8 h-8 bg-blue-500 text-white rounded flex items-center justify-center font-bold">
                {index + 1}
              </div>
              <div className="flex-shrink-0 w-16 h-16 border border-gray-300 rounded bg-[repeating-conic-gradient(#f0f0f0_0%_25%,#ffffff_0%_50%)] bg-[length:8px_8px] flex items-center justify-center overflow-hidden">
                {thumbnails[tile.id] ? (
                  <img
                    src={thumbnails[tile.id]}
                    alt={`Tile ${index + 1}`}
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-gray-400">{tile.width}×{tile.height}</span>
                )}
              </div>
              <div className="flex-grow">
                <input
                  type="text"
                  value={tile.name}
                  onChange={(e) => handleNameChange(index, e.target.value)}
                  placeholder={`tile_${String(index + 1).padStart(2, '0')}`}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-gray-900 placeholder:text-gray-400"
                />
                {tile.name && (
                  <p className="text-xs text-gray-500 mt-1">
                    Will be saved as: {sanitizeFilename(tile.name)}.png
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleNext}
          disabled={!allNamed}
          className="mt-6 px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors disabled:opacity-50"
        >
          Process Tiles
        </button>
      </div>
    </div>
  );
}
