'use client';

import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload } from 'lucide-react';
import { FileUploaderProps } from '@/lib/types';

export default function FileUploader({ onFilesAdded, maxFiles = 32 }: FileUploaderProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    onFilesAdded(acceptedFiles);
  }, [onFilesAdded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxFiles,
    multiple: true,
  });

  return (
    <div
      {...getRootProps()}
      className={`
        border-2 border-dashed rounded-lg p-12
        cursor-pointer transition-colors
        flex flex-col items-center justify-center
        ${isDragActive
          ? 'border-blue-500 bg-blue-50'
          : 'border-gray-300 hover:border-gray-400 bg-gray-50'
        }
      `}
    >
      <input {...getInputProps()} />
      <Upload className={`w-12 h-12 mb-4 ${isDragActive ? 'text-blue-500' : 'text-gray-400'}`} />
      <p className="text-lg font-medium text-gray-700 mb-2">
        {isDragActive ? 'Drop tilesets here...' : 'Drop tilesets or click to upload'}
      </p>
      <p className="text-sm text-gray-500">
        Up to {maxFiles} images • PNG or JPG only
      </p>
    </div>
  );
}
