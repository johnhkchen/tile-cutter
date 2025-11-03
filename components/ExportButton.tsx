'use client';

import { useState } from 'react';
import { ExportButtonProps } from '@/lib/types';
import { generateZip, downloadBlob } from '@/lib/tileExtraction';
import { Download, Loader2 } from 'lucide-react';

export default function ExportButton({ tiles, tilesetName = 'tileset' }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);

  const generateSmartFilename = (): string => {
    const basefileName = tilesetName.replace(/\.[^/.]+$/, ''); // Remove extension
    const maxLength = 200; // Max filename length

    // Get all tile names
    const tileNames = tiles.map(t => t.name).filter(name => name.trim() !== '');

    if (tileNames.length === 0) {
      return `${basefileName}_tiles.zip`;
    }

    // Build filename with tile names
    let filename = basefileName;
    const separator = '_';

    // Try to fit as many tile names as possible
    const addedNames: string[] = [];
    for (const name of tileNames) {
      const testFilename = `${filename}${separator}${[...addedNames, name].join(separator)}_tiles.zip`;
      if (testFilename.length > maxLength) {
        break;
      }
      addedNames.push(name);
    }

    // Build final filename
    if (addedNames.length === 0) {
      // Even first name is too long, just use base
      return `${basefileName}_tiles.zip`;
    } else if (addedNames.length < tileNames.length) {
      // Some names didn't fit
      return `${filename}${separator}${addedNames.join(separator)}_etc${tileNames.length - addedNames.length}_tiles.zip`;
    } else {
      // All names fit
      return `${filename}${separator}${addedNames.join(separator)}_tiles.zip`;
    }
  };

  const handleExport = async () => {
    if (tiles.length === 0) return;

    setIsExporting(true);
    setProgress(0);

    try {
      // Generate ZIP file
      const zipBlob = await generateZip(tilesetName, tiles);
      setProgress(100);

      // Download the file with smart naming
      const filename = generateSmartFilename();
      downloadBlob(zipBlob, filename);

      // Reset after a short delay
      setTimeout(() => {
        setIsExporting(false);
        setProgress(0);
      }, 1000);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export tiles. Please try again.');
      setIsExporting(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleExport}
        disabled={tiles.length === 0 || isExporting}
        className="w-full px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
      >
        {isExporting ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            Exporting... {progress}%
          </>
        ) : (
          <>
            <Download className="w-5 h-5" />
            Export All Tiles as ZIP
          </>
        )}
      </button>

      {isExporting && (
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-green-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <p className="text-xs text-gray-500 text-center">
        {tiles.length} tile{tiles.length !== 1 ? 's' : ''} ready for export
      </p>
    </div>
  );
}
