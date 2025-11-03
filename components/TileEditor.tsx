'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Undo, Check } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

interface TileEditorProps {
  tileImageData: Blob;
  tileName: string;
  onSave: (editedBlob: Blob) => void;
  onCancel: () => void;
}

export default function TileEditor({ tileImageData, tileName, onSave, onCancel }: TileEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(20);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [currentHistoryIndex, setCurrentHistoryIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load image onto canvas
  useEffect(() => {
    // Wait for canvas to be available (Radix Portal renders async)
    const loadImage = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        console.log('Canvas not ready yet, retrying...');
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        console.error('Could not get canvas context');
        setError('Could not initialize canvas');
        return;
      }

      setIsLoading(true);
      setError(null);

      console.log('TileEditor: Loading tile image');
      console.log('Blob instanceof Blob:', tileImageData instanceof Blob);
      console.log('Blob type:', tileImageData.type);
      console.log('Blob size:', tileImageData.size);

      // Verify blob is valid
      if (!tileImageData || tileImageData.size === 0) {
        console.error('Invalid or empty blob');
        setError('Invalid or empty image data');
        setIsLoading(false);
        return;
      }

      const img = new Image();
      let url: string;

      try {
        url = URL.createObjectURL(tileImageData);
        console.log('Created object URL:', url);
      } catch (e) {
        console.error('Failed to create object URL:', e);
        setError('Failed to create object URL');
        setIsLoading(false);
        return;
      }

      img.onload = () => {
        console.log('Image loaded successfully:', img.width, 'x', img.height);
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        // Save initial state to history
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        setHistory([imageData]);
        setCurrentHistoryIndex(0);
        setIsLoading(false);

        URL.revokeObjectURL(url);
      };

      img.onerror = (e) => {
        console.error('Failed to load image from blob:', e);
        console.error('Image src was:', img.src);
        setError('Failed to load image from blob');
        setIsLoading(false);
        URL.revokeObjectURL(url);
      };

      console.log('Setting image src to:', url);
      img.src = url;
    };

    // Try immediately, or wait a bit for canvas to mount
    const timeoutId = setTimeout(loadImage, 0);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [tileImageData]);

  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const newHistory = history.slice(0, currentHistoryIndex + 1);
    newHistory.push(imageData);
    setHistory(newHistory);
    setCurrentHistoryIndex(newHistory.length - 1);
  };

  const handleUndo = () => {
    if (currentHistoryIndex <= 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newIndex = currentHistoryIndex - 1;
    ctx.putImageData(history[newIndex], 0, 0);
    setCurrentHistoryIndex(newIndex);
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

  const eraseBrush = (x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Use destination-out composite mode to erase
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    const { x, y } = getCanvasCoords(e);
    eraseBrush(x, y);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const { x, y } = getCanvasCoords(e);
    eraseBrush(x, y);
  };

  const handleMouseUp = () => {
    if (isDrawing) {
      setIsDrawing(false);
      saveToHistory();
    }
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.toBlob((blob) => {
      if (blob) {
        onSave(blob);
      }
    }, 'image/png');
  };

  return (
    <Dialog.Root open onOpenChange={onCancel}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" style={{ zIndex: 100 }} />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto"
          style={{ zIndex: 101 }}
          aria-describedby="tile-editor-description"
        >
          <Dialog.Description id="tile-editor-description" className="sr-only">
            Edit and remove unwanted parts from the tile image
          </Dialog.Description>
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <Dialog.Title className="text-xl font-semibold">
                Edit Tile: {tileName}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button className="p-2 hover:bg-gray-100 rounded">
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            <p className="text-sm text-gray-600 mb-4">
              Draw over areas you want to remove (like overlapping parts from other plants)
            </p>

            {/* Controls */}
            <div className="mb-4 flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">
                  Brush Size: {brushSize}px
                </label>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-32"
                />
              </div>

              <button
                onClick={handleUndo}
                disabled={currentHistoryIndex <= 0}
                className="px-3 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                <Undo className="w-4 h-4" />
                Undo
              </button>
            </div>

            {/* Canvas */}
            <div className="border-2 border-gray-300 rounded overflow-auto max-h-[60vh] bg-[repeating-conic-gradient(#f0f0f0_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] p-4 flex items-center justify-center min-h-[400px]">
              {isLoading && (
                <div className="text-gray-500">Loading image...</div>
              )}
              {error && (
                <div className="text-red-500">Error: {error}</div>
              )}
              <canvas
                ref={canvasRef}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                className={`max-w-full h-auto ${isLoading || error ? 'hidden' : ''}`}
                style={{
                  cursor: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="${brushSize}" height="${brushSize}" viewBox="0 0 ${brushSize} ${brushSize}"><circle cx="${brushSize / 2}" cy="${brushSize / 2}" r="${brushSize / 2 - 1}" fill="none" stroke="red" stroke-width="2"/></svg>') ${brushSize / 2} ${brushSize / 2}, crosshair`,
                  imageRendering: 'crisp-edges'
                }}
              />
            </div>

            {/* Actions */}
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={onCancel}
                className="px-6 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="px-6 py-2 bg-green-500 text-white rounded hover:bg-green-600 transition-colors flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
