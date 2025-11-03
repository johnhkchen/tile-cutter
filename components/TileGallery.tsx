'use client';

import { useEffect, useState } from 'react';
import { TileGalleryProps } from '@/lib/types';
import { createPreviewUrl, revokePreviewUrl } from '@/lib/tileExtraction';
import { Edit2, Trash2 } from 'lucide-react';

export default function TileGallery({ tiles, onEdit, onRemove }: TileGalleryProps) {
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    // Create preview URLs for all tiles
    const urls: Record<string, string> = {};
    tiles.forEach(tile => {
      if (tile.imageData) {
        try {
          urls[tile.id] = createPreviewUrl(tile.imageData);
          console.log('Created preview URL for tile:', tile.id, tile.name);
        } catch (error) {
          console.error('Failed to create preview URL for tile:', tile.id, error);
        }
      } else {
        console.error('Tile missing imageData:', tile.id);
      }
    });
    setPreviewUrls(urls);

    // Cleanup on unmount and when tiles change
    return () => {
      Object.values(urls).forEach(url => {
        try {
          revokePreviewUrl(url);
        } catch (error) {
          console.error('Failed to revoke URL:', error);
        }
      });
    };
  }, [tiles]);

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <h3 className="text-lg font-semibold mb-4">
        Tile Gallery ({tiles.length} tiles)
      </h3>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {tiles.map((tile) => (
          <div
            key={tile.id}
            className="border border-gray-300 rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
          >
            {/* Checkerboard background for transparency */}
            <div
              className="relative aspect-square bg-[repeating-conic-gradient(#f0f0f0_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] p-4 flex items-center justify-center"
            >
              {previewUrls[tile.id] ? (
                <img
                  src={previewUrls[tile.id]}
                  alt={tile.name}
                  className="max-w-full max-h-full object-contain"
                  onError={(e) => {
                    console.error('Failed to load image for tile:', tile.id, tile.name);
                  }}
                />
              ) : (
                <div className="text-gray-400 text-sm">Loading...</div>
              )}
            </div>

            <div className="p-3 bg-gray-50">
              <p className="text-sm font-medium text-gray-800 truncate" title={tile.name}>
                {tile.name}.png
              </p>
              <p className="text-xs text-gray-500">
                {tile.dimensions.width} × {tile.dimensions.height}
              </p>

              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => onEdit(tile.id)}
                  className="flex-1 px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors flex items-center justify-center gap-1"
                >
                  <Edit2 className="w-3 h-3" />
                  Edit
                </button>
                <button
                  onClick={() => onRemove(tile.id)}
                  className="flex-1 px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 transition-colors flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {tiles.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No tiles to display. Process tiles to see them here.
        </div>
      )}
    </div>
  );
}
