'use client';

import { useState } from 'react';
import { useTilesetStore } from '@/store/tilesetStore';
import FileUploader from '@/components/FileUploader';
import ImageProcessor from '@/components/ImageProcessor';
import TileSelector from '@/components/TileSelector';
import TileNamer from '@/components/TileNamer';
import TileGallery from '@/components/TileGallery';
import TileEditor from '@/components/TileEditor';
import ExportButton from '@/components/ExportButton';
import { ProcessedImage, TileBoundary, NamedTile, ExtractedTile } from '@/lib/types';
import { extractAllTiles } from '@/lib/tileExtraction';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';

type WorkflowStep = 'upload' | 'processing' | 'selecting' | 'naming' | 'gallery';

export default function Home() {
  const {
    tilesets,
    currentTilesetId,
    addTilesets,
    setCurrentTileset,
    updateTilesetProcessing,
    updateTilesetStatus,
    addTiles,
    updateTileNames,
    extractedTiles,
    setExtractedTiles,
    getCurrentTileset,
    resetStore,
  } = useTilesetStore();

  const [currentStep, setCurrentStep] = useState<WorkflowStep>('upload');
  const [isProcessing, setIsProcessing] = useState(false);
  const [editingTile, setEditingTile] = useState<ExtractedTile | null>(null);

  const currentTileset = getCurrentTileset();

  const handleFilesAdded = (files: File[]) => {
    addTilesets(files);
    if (files.length > 0) {
      setCurrentStep('processing');
    }
  };

  const handleProcessed = (data: ProcessedImage) => {
    if (!currentTilesetId) return;
    updateTilesetProcessing(currentTilesetId, data);
    setCurrentStep('selecting');
  };

  const handleTilesSelected = (tiles: TileBoundary[]) => {
    if (!currentTilesetId) return;
    addTiles(currentTilesetId, tiles);
    setCurrentStep('naming');
  };

  const handleNamesAssigned = async (namedTiles: NamedTile[]) => {
    if (!currentTilesetId || !currentTileset?.processedImage) return;

    setIsProcessing(true);
    try {
      // Extract all tiles
      const extracted = await extractAllTiles(
        currentTileset.processedImage.processed,
        namedTiles
      );

      // Update store
      updateTileNames(currentTilesetId, namedTiles);
      setExtractedTiles(currentTilesetId, extracted);
      setCurrentStep('gallery');
    } catch (error) {
      console.error('Failed to extract tiles:', error);
      alert('Failed to extract tiles. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveTile = (tileId: string) => {
    if (!currentTilesetId) return;
    const currentExtracted = extractedTiles[currentTilesetId] || [];
    const updated = currentExtracted.filter(t => t.id !== tileId);
    setExtractedTiles(currentTilesetId, updated);
  };

  const handleEditTile = (tileId: string) => {
    if (!currentTilesetId) return;
    const currentExtracted = extractedTiles[currentTilesetId] || [];
    const tile = currentExtracted.find(t => t.id === tileId);
    if (tile) {
      console.log('Opening editor for tile:', tile.name);
      console.log('Tile blob type:', tile.imageData.type);
      console.log('Tile blob size:', tile.imageData.size);
      setEditingTile(tile);
    } else {
      console.error('Could not find tile with id:', tileId);
    }
  };

  const handleSaveEditedTile = (editedBlob: Blob) => {
    if (!currentTilesetId || !editingTile) return;

    const currentExtracted = extractedTiles[currentTilesetId] || [];
    const updated = currentExtracted.map(tile =>
      tile.id === editingTile.id
        ? { ...tile, imageData: editedBlob }
        : tile
    );

    setExtractedTiles(currentTilesetId, updated);
    setEditingTile(null);
  };

  const handleStartOver = () => {
    resetStore();
    setCurrentStep('upload');
  };

  const handleNext = () => {
    const steps: WorkflowStep[] = ['upload', 'processing', 'selecting', 'naming', 'gallery'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1] as WorkflowStep);
    }
  };

  const handlePrevious = () => {
    const steps: WorkflowStep[] = ['upload', 'processing', 'selecting', 'naming', 'gallery'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1] as WorkflowStep);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-gray-900">Tileset Segmenter</h1>
            {tilesets.length > 0 && (
              <button
                onClick={handleStartOver}
                className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Start Over
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Progress Stepper */}
        {tilesets.length > 0 && currentTileset && (
          <div className="mb-8 bg-white p-4 rounded-lg shadow">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-sm text-gray-600 mb-2">
                  Tileset: <span className="font-medium">{currentTileset.name}</span>
                </p>
                <div className="flex items-center gap-2">
                  {['Upload', 'Process', 'Select', 'Name', 'Export'].map((step, index) => {
                    const stepValue = ['upload', 'processing', 'selecting', 'naming', 'gallery'][index];
                    const isActive = currentStep === stepValue;
                    const isCompleted = ['upload', 'processing', 'selecting', 'naming', 'gallery']
                      .indexOf(currentStep) > index;

                    return (
                      <div key={step} className="flex items-center">
                        <div
                          className={`
                            w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                            ${isCompleted ? 'bg-green-500 text-white' : ''}
                            ${isActive ? 'bg-blue-500 text-white' : ''}
                            ${!isActive && !isCompleted ? 'bg-gray-200 text-gray-600' : ''}
                          `}
                        >
                          {index + 1}
                        </div>
                        <span className={`ml-2 text-sm ${isActive ? 'font-medium' : ''}`}>
                          {step}
                        </span>
                        {index < 4 && (
                          <ChevronRight className="w-4 h-4 mx-2 text-gray-400" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Workflow Steps */}
        <div className="space-y-6">
          {currentStep === 'upload' && (
            <FileUploader onFilesAdded={handleFilesAdded} maxFiles={32} />
          )}

          {currentStep === 'processing' && currentTileset && (
            <ImageProcessor
              imageFile={currentTileset.file}
              onProcessed={handleProcessed}
            />
          )}

          {currentStep === 'selecting' && currentTileset?.processedImage && (
            <TileSelector
              processedImage={currentTileset.processedImage.processed}
              onTilesSelected={handleTilesSelected}
            />
          )}

          {currentStep === 'naming' && currentTileset?.processedImage && (
            <TileNamer
              tiles={currentTileset.tiles}
              processedImage={currentTileset.processedImage.processed}
              onNamesAssigned={handleNamesAssigned}
            />
          )}

          {currentStep === 'gallery' && currentTilesetId && (
            <div className="space-y-6">
              <TileGallery
                tiles={extractedTiles[currentTilesetId] || []}
                onEdit={handleEditTile}
                onRemove={handleRemoveTile}
              />
              <div className="flex justify-center">
                <div className="w-full max-w-md">
                  <ExportButton
                    tiles={extractedTiles[currentTilesetId] || []}
                    tilesetName={currentTileset?.name}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tile Editor Modal */}
        {editingTile && (
          <TileEditor
            tileImageData={editingTile.imageData}
            tileName={editingTile.name}
            onSave={handleSaveEditedTile}
            onCancel={() => setEditingTile(null)}
          />
        )}

        {/* Processing Indicator */}
        {isProcessing && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
              <p className="text-gray-700">Processing tiles...</p>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-gray-500">
            Tileset Segmenter - Batch process and segment tileset images
          </p>
        </div>
      </footer>
    </div>
  );
}
