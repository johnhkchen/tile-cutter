# Tileset Segmenter - Technical Specification

## Overview
A Next.js web application for batch processing tileset images: removing backgrounds, segmenting individual tiles, naming them, and exporting as organized PNG files.

---

## User Workflow

1. **Upload** → User uploads 1-32 tileset images (watercolor vegetables with cream/white backgrounds)
2. **Process** → For each tileset:
   - Auto-remove background with adjustable threshold
   - Manually mark tile boundaries via click/drag
   - Name each tile (type or paste from list)
   - Preview extracted tiles
3. **Export** → Download all tiles as organized ZIP with proper filenames

---

## Tech Stack

### Core
- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand or React Context

### Libraries
- **Image Processing**: `canvas` API (browser-native)
- **File Handling**: 
  - `react-dropzone` - drag/drop upload
  - `jszip` - ZIP file generation
  - `file-saver` - download trigger
- **UI Components**: 
  - `@radix-ui/react-slider` - threshold control
  - `@radix-ui/react-dialog` - modals
  - `lucide-react` - icons

---

## File Structure

```
tileset-segmenter/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                 # Main application page
│   └── globals.css
├── components/
│   ├── FileUploader.tsx         # Dropzone for tileset uploads
│   ├── ImageProcessor.tsx       # Background removal + canvas display
│   ├── TileSelector.tsx         # Interactive cropping interface
│   ├── TileNamer.tsx            # Naming UI for selected tiles
│   ├── TileGallery.tsx          # Preview all extracted tiles
│   └── ExportButton.tsx         # ZIP generation & download
├── lib/
│   ├── imageProcessing.ts       # Background removal logic
│   ├── tileExtraction.ts        # Crop & export utilities
│   └── types.ts                 # TypeScript interfaces
├── hooks/
│   └── useImageCanvas.ts        # Canvas manipulation hook
└── store/
    └── tilesetStore.ts          # Zustand store for app state
```

---

## Component Specifications

### 1. FileUploader Component
**Purpose**: Handle image uploads with drag/drop

**Props**:
```typescript
interface FileUploaderProps {
  onFilesAdded: (files: File[]) => void;
  maxFiles?: number; // default: 32
}
```

**Features**:
- Drag/drop zone with visual feedback
- File type validation (PNG, JPG only)
- Multiple file selection
- Show file count and size limits
- Preview thumbnails of uploaded files

---

### 2. ImageProcessor Component
**Purpose**: Display tileset with background removal preview

**Props**:
```typescript
interface ImageProcessorProps {
  imageFile: File;
  onProcessed: (imageData: ProcessedImage) => void;
}

interface ProcessedImage {
  original: HTMLImageElement;
  processed: HTMLCanvasElement;
  threshold: number;
}
```

**Features**:
- Canvas rendering of uploaded image
- Real-time background removal preview
- Threshold slider (0-255) for color tolerance
- Color picker to select background color (default: white)
- "Next" button to proceed to tile selection

**Background Removal Algorithm**:
```typescript
function removeBackground(
  imageData: ImageData,
  targetColor: RGB,
  threshold: number
): ImageData {
  // For each pixel:
  // 1. Calculate color distance from target
  // 2. If within threshold, set alpha to 0
  // 3. Optional: feather edges for smooth transitions
}
```

---

### 3. TileSelector Component
**Purpose**: Interactive cropping interface

**Props**:
```typescript
interface TileSelectorProps {
  processedImage: HTMLCanvasElement;
  onTilesSelected: (tiles: TileBoundary[]) => void;
}

interface TileBoundary {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
```

**Features**:
- Canvas overlay for drawing selection boxes
- Click-drag to create bounding boxes
- Visual indicators (numbered boxes, colored borders)
- Edit/delete existing selections
- Keyboard shortcuts:
  - `Delete` - remove selected box
  - `Esc` - cancel current selection
  - `Ctrl+Z` - undo last selection
- Auto-detect mode (optional): Find connected regions

**Interaction Flow**:
1. User clicks starting corner
2. Drag to define rectangle
3. Release to confirm
4. Box appears with number badge
5. Click existing box to edit/delete

---

### 4. TileNamer Component
**Purpose**: Name each extracted tile

**Props**:
```typescript
interface TileNamerProps {
  tiles: TileBoundary[];
  onNamesAssigned: (namedTiles: NamedTile[]) => void;
}

interface NamedTile extends TileBoundary {
  name: string;
}
```

**Features**:
- List view of all tiles with thumbnails
- Text input for each tile name
- Bulk naming options:
  - Paste list (one name per line)
  - Auto-number mode: `tile_01`, `tile_02`...
  - Prefix + counter: `vegetable_01`...
- Name validation (no special chars, sanitize filenames)
- Drag-to-reorder tiles

**UI Layout**:
```
┌─────────────────────────────────────┐
│ Bulk Actions: [Paste List] [Auto #] │
├─────────────────────────────────────┤
│ [Thumbnail 1] [Input: artichoke    ]│
│ [Thumbnail 2] [Input: pea_plant    ]│
│ [Thumbnail 3] [Input: cardoon      ]│
│ ...                                  │
└─────────────────────────────────────┘
```

---

### 5. TileGallery Component
**Purpose**: Preview all processed tiles before export

**Props**:
```typescript
interface TileGalleryProps {
  tiles: ExtractedTile[];
  onEdit: (tileId: string) => void;
  onRemove: (tileId: string) => void;
}

interface ExtractedTile {
  id: string;
  name: string;
  imageData: Blob;
  dimensions: { width: number; height: number };
}
```

**Features**:
- Grid layout of tile previews
- Checkerboard background (show transparency)
- Display filename under each tile
- Edit/remove buttons per tile
- Export all button

---

### 6. ExportButton Component
**Purpose**: Package and download all tiles

**Props**:
```typescript
interface ExportButtonProps {
  tiles: ExtractedTile[];
  tilesetName?: string;
}
```

**Features**:
- Generate ZIP file with JSZip
- Organize by tileset name (folder structure):
  ```
  tileset-1/
    artichoke.png
    pea_plant.png
    ...
  tileset-2/
    ...
  ```
- Progress indicator during ZIP creation
- Auto-download when ready
- Option to export individual tiles

---

## State Management (Zustand)

```typescript
interface TilesetStore {
  // Upload state
  tilesets: Tileset[];
  addTilesets: (files: File[]) => void;
  
  // Current working tileset
  currentTilesetId: string | null;
  setCurrentTileset: (id: string) => void;
  
  // Processing state
  updateTilesetProcessing: (id: string, data: ProcessedImage) => void;
  
  // Tiles state
  addTiles: (tilesetId: string, tiles: TileBoundary[]) => void;
  updateTileNames: (tilesetId: string, names: NamedTile[]) => void;
  removeTile: (tilesetId: string, tileId: string) => void;
  
  // Export state
  extractedTiles: Record<string, ExtractedTile[]>;
  setExtractedTiles: (tilesetId: string, tiles: ExtractedTile[]) => void;
}

interface Tileset {
  id: string;
  name: string;
  file: File;
  processedImage?: ProcessedImage;
  tiles: NamedTile[];
  status: 'uploaded' | 'processing' | 'selecting' | 'naming' | 'complete';
}
```

---

## Core Utility Functions

### lib/imageProcessing.ts

```typescript
/**
 * Remove background from image based on color threshold
 */
export function removeBackground(
  canvas: HTMLCanvasElement,
  targetColor: RGB,
  threshold: number
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    // Calculate color distance
    const distance = Math.sqrt(
      Math.pow(r - targetColor.r, 2) +
      Math.pow(g - targetColor.g, 2) +
      Math.pow(b - targetColor.b, 2)
    );
    
    // Remove if within threshold
    if (distance < threshold) {
      data[i + 3] = 0; // Set alpha to 0
    }
  }
  
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Load image file to canvas
 */
export async function loadImageToCanvas(
  file: File
): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      resolve(canvas);
    };
    
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Auto-detect tile boundaries using connected components
 */
export function autoDetectTiles(
  canvas: HTMLCanvasElement,
  minArea: number = 1000
): TileBoundary[] {
  // 1. Get alpha channel data
  // 2. Find connected non-transparent regions
  // 3. Calculate bounding boxes
  // 4. Filter by minimum area
  // 5. Return sorted by position (top-left to bottom-right)
}
```

### lib/tileExtraction.ts

```typescript
/**
 * Extract tile from canvas as Blob
 */
export async function extractTile(
  canvas: HTMLCanvasElement,
  boundary: TileBoundary
): Promise<Blob> {
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = boundary.width;
  tempCanvas.height = boundary.height;
  
  const ctx = tempCanvas.getContext('2d')!;
  ctx.drawImage(
    canvas,
    boundary.x, boundary.y, boundary.width, boundary.height,
    0, 0, boundary.width, boundary.height
  );
  
  return new Promise((resolve) => {
    tempCanvas.toBlob((blob) => resolve(blob!), 'image/png');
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
    .trim();
}

/**
 * Generate ZIP file from tiles
 */
export async function generateZip(
  tilesetName: string,
  tiles: ExtractedTile[]
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const folder = zip.folder(tilesetName)!;
  
  for (const tile of tiles) {
    const filename = `${sanitizeFilename(tile.name)}.png`;
    folder.file(filename, tile.imageData);
  }
  
  return zip.generateAsync({ type: 'blob' });
}
```

---

## UI/UX Details

### Design System (Tailwind)

**Colors**:
```javascript
// tailwind.config.js
colors: {
  primary: '#3b82f6',    // blue-500
  secondary: '#8b5cf6',  // violet-500
  success: '#10b981',    // green-500
  danger: '#ef4444',     // red-500
  background: '#f9fafb', // gray-50
}
```

**Key UI States**:
- Upload zone: Dashed border, hover highlight
- Processing: Progress bar with percentage
- Selection active: Cursor changes, overlay tint
- Tile selected: Blue border highlight
- Export ready: Success badge, green button

### Responsive Breakpoints
- Mobile: Single column, vertical workflow
- Tablet: 2-column grid for tile gallery
- Desktop: 3-column layout, side-by-side panels

---

## Page Layout (app/page.tsx)

```
┌──────────────────────────────────────────┐
│  Tileset Segmenter            [Settings] │ ← Header
├──────────────────────────────────────────┤
│                                          │
│  ┌────────────────────────────────────┐ │
│  │  [Drop tilesets or click to upload]│ │ ← FileUploader
│  │  32 images max, PNG/JPG           │ │
│  └────────────────────────────────────┘ │
│                                          │
│  ┌────────────────────────────────────┐ │
│  │ Tileset 1: vegetables.png          │ │ ← Progress stepper
│  │ [1. Upload] → [2. Process] → ...   │ │
│  └────────────────────────────────────┘ │
│                                          │
│  ┌──────────────┬─────────────────────┐ │
│  │              │                     │ │
│  │  Canvas      │  Tile Gallery       │ │ ← Main workspace
│  │  (processing │  (preview/naming)   │ │
│  │   & selecting│                     │ │
│  │              │                     │ │
│  └──────────────┴─────────────────────┘ │
│                                          │
│  [← Previous] [Export All] [Next →]     │ ← Actions
└──────────────────────────────────────────┘
```

---

## Step-by-Step Workflow Implementation

### Step 1: Upload (Initial State)
- Show FileUploader component
- User drops/selects files
- Display uploaded tileset list with thumbnails
- "Start Processing" button enabled

### Step 2: Background Removal
- Load first tileset to ImageProcessor
- Show threshold slider (default: 40)
- Real-time preview updates
- User adjusts until background is clean
- "Next: Select Tiles" button

### Step 3: Tile Selection
- Switch to TileSelector component
- User draws bounding boxes
- Show count: "5 tiles selected"
- Optional: "Auto-detect" button
- "Next: Name Tiles" button

### Step 4: Naming
- Switch to TileNamer component
- Show tile thumbnails with inputs
- User types names or pastes list
- Validation on each input
- "Process Tiles" button

### Step 5: Extraction & Preview
- Extract tiles using tileExtraction utilities
- Show TileGallery with all results
- Allow edits/removals
- "Export" button enabled

### Step 6: Export
- Generate ZIP file
- Download automatically
- Show success message
- Option to process next tileset or start over

---

## Additional Features (Nice-to-Have)

### Phase 2 Enhancements
1. **Batch naming patterns**: 
   - `{tileset}_{index}` → `vegetables_01`, `vegetables_02`
   - `{category}_{name}` with CSV import
   
2. **Undo/Redo system**: 
   - Track all state changes
   - Keyboard shortcuts (Ctrl+Z, Ctrl+Y)
   
3. **Keyboard shortcuts**:
   - `Space` - toggle auto-detect
   - `Enter` - confirm/next step
   - `N` - skip to naming
   
4. **Export formats**:
   - Individual PNGs (no ZIP)
   - Sprite sheet (reassemble tiles)
   - JSON metadata export
   
5. **Templates/Presets**:
   - Save threshold settings
   - Save naming patterns
   - Load previous session
   
6. **Advanced background removal**:
   - Multi-color selection
   - Edge feathering options
   - Magic wand selection

---

## Performance Considerations

### Optimization Strategies
1. **Canvas operations**: 
   - Use OffscreenCanvas for background processing
   - Debounce threshold slider updates (300ms)
   
2. **Large images**: 
   - Downscale preview (max 2000px width)
   - Process at full resolution only on export
   
3. **Memory management**: 
   - Revoke object URLs after use
   - Clear canvas contexts when switching tilesets
   
4. **Batch processing**: 
   - Process tiles in chunks (5 at a time)
   - Show progress bar during extraction

### Browser Compatibility
- Chrome/Edge: Full support
- Firefox: Full support
- Safari: Test canvas.toBlob() polyfill
- Mobile: Test touch interactions for selection

---

## Testing Strategy

### Unit Tests (Jest)
- `imageProcessing.ts` functions
- `tileExtraction.ts` utilities
- Filename sanitization
- Color distance calculations

### Integration Tests (Playwright)
- Upload → Process → Select → Name → Export flow
- Edge cases: 0 tiles, 100+ tiles
- Invalid file types
- Threshold boundaries

### Manual Testing Checklist
- [ ] Upload 32 tilesets simultaneously
- [ ] Process irregular/watercolor images
- [ ] Select overlapping tiles (should prevent)
- [ ] Export with special characters in names
- [ ] Mobile responsiveness
- [ ] Large file handling (10MB+ images)

---

## Deployment

### Build Configuration
```javascript
// next.config.js
module.exports = {
  output: 'export', // Static export for client-only app
  images: { unoptimized: true },
  trailingSlash: true,
}
```

### Hosting Options
1. **Vercel**: Zero-config Next.js deployment
2. **Netlify**: Drag-and-drop static site
3. **GitHub Pages**: Free static hosting
4. **Self-hosted**: Simple nginx/Apache

---

## Future Roadmap

### V2 Features
- Cloud storage integration (save sessions)
- Collaboration (share tilesets with team)
- AI-powered auto-naming (image recognition)
- Batch processing API for large datasets
- Plugin system for custom processors

### V3 Features
- Desktop app (Electron wrapper)
- GPU-accelerated processing
- Real-time collaboration
- Version control for tilesets

---

## Development Timeline Estimate

| Phase | Tasks | Time |
|-------|-------|------|
| Setup | Next.js + deps, file structure | 2 hours |
| Upload | FileUploader component | 3 hours |
| Processing | Background removal + preview | 6 hours |
| Selection | Interactive canvas selection | 8 hours |
| Naming | TileNamer UI + validation | 4 hours |
| Export | Extraction + ZIP generation | 4 hours |
| Polish | Styling, responsive, UX | 6 hours |
| Testing | Unit + integration tests | 4 hours |
| **Total** | | **~37 hours** |

---

## Getting Started

```bash
# Create Next.js app
npx create-next-app@latest tileset-segmenter --typescript --tailwind --app

# Install dependencies
cd tileset-segmenter
npm install react-dropzone jszip file-saver zustand
npm install @radix-ui/react-slider @radix-ui/react-dialog lucide-react

# Development
npm run dev

# Build
npm run build
```

---

## Questions for Refinement

1. **Naming workflow**: Should names be pre-loaded from a text file alongside each tileset?
2. **Auto-detect**: Priority feature or can be manual-only for V1?
3. **Grid assumption**: Can we add a "grid mode" that auto-divides into equal rectangles?
4. **Export format**: Just PNG or need WEBP/SVG support?
5. **Batch processing**: Process all 32 images sequentially or allow parallel work?
6. **Session persistence**: Should progress be saved to localStorage?

---

This spec provides a complete blueprint for implementation. Let me know which areas need more detail or if you'd like to adjust any features!
