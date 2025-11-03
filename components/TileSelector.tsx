'use client';

import { useState, useRef, useEffect } from 'react';
import { TileSelectorProps, TileBoundary } from '@/lib/types';
import { autoDetectTiles, sortTilesInReadingOrder } from '@/lib/imageProcessing';
import { Undo, Trash2, Sparkles, ArrowUpDown } from 'lucide-react';

export default function TileSelector({ processedImage, onTilesSelected }: TileSelectorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tiles, setTiles] = useState<TileBoundary[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [currentRect, setCurrentRect] = useState<TileBoundary | null>(null);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    redrawCanvas();
  }, [processedImage, tiles, currentRect]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedTileId) {
          setTiles(tiles.filter(t => t.id !== selectedTileId));
          setSelectedTileId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTileId, tiles]);

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = processedImage.width;
    canvas.height = processedImage.height;

    // Draw the processed image
    ctx.drawImage(processedImage, 0, 0);

    // Draw existing tiles
    tiles.forEach((tile, index) => {
      const isSelected = selectedTileId === tile.id;

      // Draw bounding box with different styles for selected/unselected
      if (isSelected) {
        // Selected: thick, bright outline with glow effect
        ctx.strokeStyle = '#f59e0b'; // Bright amber
        ctx.lineWidth = 4;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 8;
      } else {
        // Unselected: normal blue outline
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 0;
      }
      ctx.strokeRect(tile.x, tile.y, tile.width, tile.height);
      ctx.shadowBlur = 0; // Reset shadow

      // Draw number badge
      ctx.fillStyle = isSelected ? '#f59e0b' : '#3b82f6';
      ctx.fillRect(tile.x, tile.y - 24, 30, 24);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText((index + 1).toString(), tile.x + 8, tile.y - 7);
    });

    // Draw current rectangle being drawn
    if (currentRect) {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(currentRect.x, currentRect.y, currentRect.width, currentRect.height);
      ctx.setLineDash([]);
    }
  };

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: Math.floor((e.clientX - rect.left) * scaleX),
      y: Math.floor((e.clientY - rect.top) * scaleY),
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasCoords(e);

    // First, check if clicking on a label badge (for overlapping tiles)
    // Search in reverse order so top-most (most recently drawn) badge is checked first
    let clickedTile = null;
    for (let i = tiles.length - 1; i >= 0; i--) {
      const tile = tiles[i];
      const badgeX = tile.x;
      const badgeY = tile.y - 24;
      const badgeWidth = 30;
      const badgeHeight = 24;

      if (pos.x >= badgeX && pos.x <= badgeX + badgeWidth &&
          pos.y >= badgeY && pos.y <= badgeY + badgeHeight) {
        clickedTile = tile;
        break;
      }
    }

    // If no badge clicked, check bounding boxes
    if (!clickedTile) {
      // Search in reverse order so overlapping tiles can be selected by clicking their visible parts
      for (let i = tiles.length - 1; i >= 0; i--) {
        const tile = tiles[i];
        if (pos.x >= tile.x && pos.x <= tile.x + tile.width &&
            pos.y >= tile.y && pos.y <= tile.y + tile.height) {
          clickedTile = tile;
          break;
        }
      }
    }

    if (clickedTile) {
      setSelectedTileId(clickedTile.id);
    } else {
      // Start drawing a new tile
      setIsDrawing(true);
      setStartPos(pos);
      setSelectedTileId(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !startPos) return;

    const pos = getCanvasCoords(e);
    const width = pos.x - startPos.x;
    const height = pos.y - startPos.y;

    setCurrentRect({
      id: '',
      x: width < 0 ? pos.x : startPos.x,
      y: height < 0 ? pos.y : startPos.y,
      width: Math.abs(width),
      height: Math.abs(height),
    });
  };

  const handleMouseUp = () => {
    if (isDrawing && currentRect && currentRect.width > 10 && currentRect.height > 10) {
      setTiles([...tiles, { ...currentRect, id: crypto.randomUUID() }]);
    }
    setIsDrawing(false);
    setStartPos(null);
    setCurrentRect(null);
  };

  const handleAutoDetect = () => {
    // Try moat-based detection
    const detected = autoDetectTiles(processedImage, 1000, 5);
    setTiles(detected);
  };

  const handleReorderZones = () => {
    // Sort all existing tiles (both auto-detected and manually created) in reading order
    const sorted = sortTilesInReadingOrder(tiles);
    setTiles(sorted);
  };

  const handleUndo = () => {
    if (tiles.length > 0) {
      setTiles(tiles.slice(0, -1));
    }
  };

  const handleDelete = () => {
    if (selectedTileId) {
      setTiles(tiles.filter(t => t.id !== selectedTileId));
      setSelectedTileId(null);
    }
  };

  const handleNext = () => {
    onTilesSelected(tiles);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-6 rounded-lg shadow">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Select Tiles ({tiles.length} tiles)</h3>
          <div className="flex gap-2">
            <button
              onClick={handleAutoDetect}
              className="px-3 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 transition-colors flex items-center gap-2"
              title="Auto-detect tiles: finds objects and merges overlapping/nesting ones into larger boxes"
            >
              <Sparkles className="w-4 h-4" />
              Auto Detect
            </button>
            <button
              onClick={handleReorderZones}
              disabled={tiles.length === 0}
              className="px-3 py-2 bg-indigo-500 text-white rounded hover:bg-indigo-600 transition-colors disabled:opacity-50 flex items-center gap-2"
              title="Reorder all tiles in reading order (left-to-right, top-to-bottom)"
            >
              <ArrowUpDown className="w-4 h-4" />
              Reorder
            </button>
            <button
              onClick={handleUndo}
              disabled={tiles.length === 0}
              className="px-3 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <Undo className="w-4 h-4" />
              Undo
            </button>
            <button
              onClick={handleDelete}
              disabled={!selectedTileId}
              className="px-3 py-2 bg-red-500 text-white rounded hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          </div>
        </div>

        <div className="border rounded overflow-auto max-h-[600px] bg-gray-100">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="cursor-crosshair max-w-full h-auto"
          />
        </div>

        <div className="text-sm text-gray-600 mt-4 space-y-1">
          <p><strong>Manual:</strong> Click and drag to draw tile boundaries</p>
          <p><strong>Select:</strong> Click on a tile's numbered label or bounding box to select it (selected tiles are highlighted in bright amber)</p>
          <p><strong>Overlapping Tiles:</strong> For overlapping tiles, click on the numbered label to select a specific tile</p>
          <p><strong>Auto Detect:</strong> Finds objects with transparent space around them, automatically merging overlapping/nesting objects into larger boxes (but keeps adjacent tiles separate)</p>
          <p><strong>Reorder:</strong> Sorts all tiles in reading order (left-to-right, top-to-bottom) - use after manually creating or modifying tiles</p>
          <p><strong>Delete:</strong> Select a tile, then use Delete button or press Delete/Backspace key to remove it</p>
        </div>

        <button
          onClick={handleNext}
          disabled={tiles.length === 0}
          className="mt-4 px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors disabled:opacity-50"
        >
          Next: Name Tiles
        </button>
      </div>
    </div>
  );
}
