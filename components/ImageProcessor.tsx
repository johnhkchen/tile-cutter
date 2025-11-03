'use client';

import { useState, useEffect, useRef } from 'react';
import { ImageProcessorProps } from '@/lib/types';
import { loadImageToCanvas, removeBackground, removeBackgroundAtPoint, getPixelColor, cleanupBackground } from '@/lib/imageProcessing';
import * as Slider from '@radix-ui/react-slider';
import { Pipette, Eraser, ZoomIn, ZoomOut } from 'lucide-react';

type ClickMode = 'pick-color' | 'remove-area';

export default function ImageProcessor({ imageFile, onProcessed }: ImageProcessorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [threshold, setThreshold] = useState(40);
  const [targetColor, setTargetColor] = useState({ r: 255, g: 255, b: 255 });
  const [originalCanvas, setOriginalCanvas] = useState<HTMLCanvasElement | null>(null);
  const [processedCanvas, setProcessedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [clickMode, setClickMode] = useState<ClickMode>('pick-color');
  const [manualRemovals, setManualRemovals] = useState<Array<{ x: number; y: number }>>([]); // Track manual removal points
  const [enableCleanup, setEnableCleanup] = useState(true); // Enable post-processing cleanup
  const [minRegionSize, setMinRegionSize] = useState(50); // Minimum region size to keep

  // Zoom and pan state
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Load image on mount
  useEffect(() => {
    loadImageToCanvas(imageFile).then(canvas => {
      setOriginalCanvas(canvas);
    });
  }, [imageFile]);

  // Process image when threshold or color changes
  useEffect(() => {
    if (!originalCanvas || !canvasRef.current) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    // Create a copy of the original canvas
    const workingCanvas = document.createElement('canvas');
    workingCanvas.width = originalCanvas.width;
    workingCanvas.height = originalCanvas.height;
    const workingCtx = workingCanvas.getContext('2d');
    if (!workingCtx) return;

    workingCtx.drawImage(originalCanvas, 0, 0);

    // Apply background removal
    let processed = removeBackground(workingCanvas, targetColor, threshold);

    // Reapply all manual removals
    for (const point of manualRemovals) {
      processed = removeBackgroundAtPoint(processed, point.x, point.y, targetColor, threshold);
    }

    // Apply cleanup to remove remaining artifacts
    if (enableCleanup) {
      processed = cleanupBackground(processed, targetColor, threshold, minRegionSize);
    }

    setProcessedCanvas(processed);

    // Draw to visible canvas with zoom
    canvasRef.current.width = processed.width;
    canvasRef.current.height = processed.height;
    ctx.drawImage(processed, 0, 0);
  }, [originalCanvas, threshold, targetColor, manualRemovals, enableCleanup, minRegionSize]);

  // Convert screen coordinates to canvas coordinates accounting for zoom and pan
  const screenToCanvasCoords = (screenX: number, screenY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();

    // Get position relative to canvas (rect already includes pan offset from parent transform)
    const relX = screenX - rect.left;
    const relY = screenY - rect.top;

    // Account for zoom only (pan is already in rect position)
    const canvasX = Math.floor(relX / zoom);
    const canvasY = Math.floor(relY / zoom);

    return { x: canvasX, y: canvasY };
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !originalCanvas || isPanning) return;

    const { x, y } = screenToCanvasCoords(e.clientX, e.clientY);

    if (clickMode === 'pick-color') {
      // Pick color mode: set target color and clear manual removals
      const color = getPixelColor(originalCanvas, x, y);
      setTargetColor(color);
      setManualRemovals([]); // Clear manual removals when picking new color
    } else if (clickMode === 'remove-area') {
      // Remove area mode: add point to manual removals
      setManualRemovals(prev => [...prev, { x, y }]);
    }
  };

  const handleNext = () => {
    if (originalCanvas && processedCanvas) {
      const img = new Image();
      img.src = originalCanvas.toDataURL();
      img.onload = () => {
        onProcessed({
          original: img,
          processed: processedCanvas,
          threshold,
        });
      };
    }
  };

  // Pan handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Middle mouse button or Shift+Left mouse for panning
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
      e.preventDefault();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev * 1.2, 5));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev / 1.2, 0.1));
  };

  const handleZoomReset = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleUndoLastRemoval = () => {
    setManualRemovals(prev => prev.slice(0, -1));
  };

  const handleClearManualRemovals = () => {
    setManualRemovals([]);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();

    const container = containerRef.current;
    if (!container) return;

    // Get mouse position relative to container
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Calculate the canvas point under the mouse before zoom
    const canvasX = (mouseX - panOffset.x) / zoom;
    const canvasY = (mouseY - panOffset.y) / zoom;

    // Zoom in on scroll up (negative deltaY), zoom out on scroll down (positive deltaY)
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newZoom = Math.min(Math.max(zoom * zoomFactor, 0.1), 5);

    // Adjust pan offset so the canvas point stays under the mouse
    const newPanX = mouseX - canvasX * newZoom;
    const newPanY = mouseY - canvasY * newZoom;

    setZoom(newZoom);
    setPanOffset({ x: newPanX, y: newPanY });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Background Removal</h3>

        {/* Mode Toggle */}
        <div className="mb-4 flex gap-2 items-center flex-wrap">
          <button
            onClick={() => setClickMode('pick-color')}
            className={`flex items-center gap-2 px-4 py-2 rounded transition-colors ${
              clickMode === 'pick-color'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            <Pipette className="w-4 h-4" />
            Pick Background Color
          </button>
          <button
            onClick={() => setClickMode('remove-area')}
            className={`flex items-center gap-2 px-4 py-2 rounded transition-colors ${
              clickMode === 'remove-area'
                ? 'bg-red-500 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            <Eraser className="w-4 h-4" />
            Remove Enclosed Areas
          </button>

          {/* Manual Removal Controls */}
          {manualRemovals.length > 0 && (
            <>
              <span className="text-sm text-gray-600">
                ({manualRemovals.length} manual removal{manualRemovals.length !== 1 ? 's' : ''})
              </span>
              <button
                onClick={handleUndoLastRemoval}
                className="px-3 py-2 text-sm bg-yellow-500 text-white rounded hover:bg-yellow-600 transition-colors"
              >
                Undo Last
              </button>
              <button
                onClick={handleClearManualRemovals}
                className="px-3 py-2 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors"
              >
                Clear All
              </button>
            </>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="mb-4 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={handleZoomOut}
              className="p-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 min-w-[200px]">
              <span className="text-sm text-gray-600 w-12">Zoom:</span>
              <Slider.Root
                className="relative flex items-center select-none touch-none flex-1 h-5"
                value={[zoom]}
                onValueChange={(value) => setZoom(value[0])}
                min={0.1}
                max={5}
                step={0.1}
              >
                <Slider.Track className="bg-gray-200 relative grow rounded-full h-2">
                  <Slider.Range className="absolute bg-blue-500 rounded-full h-full" />
                </Slider.Track>
                <Slider.Thumb className="block w-5 h-5 bg-white border-2 border-blue-500 rounded-full hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </Slider.Root>
              <span className="text-sm text-gray-600 w-12">{zoom.toFixed(1)}x</span>
            </div>
            <button
              onClick={handleZoomIn}
              className="p-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomReset}
              className="px-3 py-2 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              title="Reset Zoom"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Canvas Container with Pan */}
        <div
          ref={containerRef}
          className="mb-6 border rounded overflow-hidden max-h-[600px] bg-[repeating-conic-gradient(#f0f0f0_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] relative"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={handleWheel}
          style={{ cursor: isPanning ? 'grabbing' : 'default' }}
        >
          <div
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
              transformOrigin: 'top left',
              display: 'inline-block',
            }}
          >
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className={`${
                isPanning ? '' : clickMode === 'pick-color' ? 'cursor-crosshair' : 'cursor-pointer'
              }`}
              style={{
                imageRendering: 'crisp-edges',
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            />
          </div>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          <strong>Tip:</strong> {isPanning ? 'Dragging to pan...' : 'Hold Shift and drag, or use middle mouse button to pan. '}
          {clickMode === 'pick-color'
            ? 'Click on the image to pick the background color to remove.'
            : 'Click on enclosed background areas (like spaces inside plant leaves) to remove them.'}
        </p>

        {/* Controls */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Threshold: {threshold}
            </label>
            <Slider.Root
              className="relative flex items-center select-none touch-none w-full h-5"
              value={[threshold]}
              onValueChange={(value) => setThreshold(value[0])}
              max={255}
              step={1}
            >
              <Slider.Track className="bg-gray-200 relative grow rounded-full h-2">
                <Slider.Range className="absolute bg-blue-500 rounded-full h-full" />
              </Slider.Track>
              <Slider.Thumb className="block w-5 h-5 bg-white border-2 border-blue-500 rounded-full hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </Slider.Root>
          </div>

          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Target Background Color</p>
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 border-2 border-gray-300 rounded"
                style={{ backgroundColor: `rgb(${targetColor.r}, ${targetColor.g}, ${targetColor.b})` }}
              />
              <p className="text-sm text-gray-600">
                <span className="font-mono">rgb({targetColor.r}, {targetColor.g}, {targetColor.b})</span>
              </p>
            </div>
          </div>

          {/* Advanced Cleanup Controls */}
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">
                Advanced Cleanup
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableCleanup}
                  onChange={(e) => setEnableCleanup(e.target.checked)}
                  className="w-4 h-4 text-blue-500 rounded focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-600">Enable</span>
              </label>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              Removes edge artifacts, semi-transparent pixels, and small isolated regions
            </p>

            {enableCleanup && (
              <div>
                <label className="block text-sm text-gray-600 mb-2">
                  Min Region Size: {minRegionSize} pixels
                </label>
                <Slider.Root
                  className="relative flex items-center select-none touch-none w-full h-5"
                  value={[minRegionSize]}
                  onValueChange={(value) => setMinRegionSize(value[0])}
                  min={10}
                  max={500}
                  step={10}
                >
                  <Slider.Track className="bg-gray-200 relative grow rounded-full h-2">
                    <Slider.Range className="absolute bg-green-500 rounded-full h-full" />
                  </Slider.Track>
                  <Slider.Thumb className="block w-5 h-5 bg-white border-2 border-green-500 rounded-full hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-500" />
                </Slider.Root>
                <p className="text-xs text-gray-500 mt-1">
                  Smaller isolated regions will be removed as noise
                </p>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={handleNext}
          className="mt-6 px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
        >
          Next: Select Tiles
        </button>
      </div>
    </div>
  );
}
