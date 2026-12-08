import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import type { ModelPathConfig } from 'react-native-sherpa-onnx';
import { listAssetModels } from 'react-native-sherpa-onnx';
import type { AsrModelSpec } from '../types';

export type ModelLocation =
  | { ready: true; source: 'asset' | 'file'; config: ModelPathConfig }
  | { ready: false; missingFiles: string[] };

export interface ModelDownloadProgress {
  fraction: number; // 0..1
  downloadedBytes: number;
  totalBytes: number;
  currentFile: string;
  fileIndex: number;
  totalFiles: number;
}

function getLocalModelDir(spec: AsrModelSpec): Directory {
  return new Directory(Paths.document, 'models', spec.folderName);
}

function stripFileScheme(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

/**
 * Checks whether the model is already available either:
 * 1) Bundled inside Android/iOS app assets (`assets/models/<folderName>`)
 * 2) Downloaded into app local document storage (`documentDirectory/models/<folderName>`)
 */
export async function checkModelAvailability(
  spec: AsrModelSpec
): Promise<ModelLocation> {
  // 1. Check bundled native assets first (works 100% offline from first launch).
  try {
    const assetModels = await listAssetModels();
    const bundled = assetModels.find((m) => m.folder === spec.folderName);
    if (bundled) {
      return {
        ready: true,
        source: 'asset',
        config: {
          type: 'asset',
          path: `models/${spec.folderName}`,
        },
      };
    }
  } catch {
    // Native sherpa-onnx module may be unavailable in Expo Go; fall through to local check.
  }

  // 2. Check locally downloaded files in document storage.
  const dir = getLocalModelDir(spec);
  const missingFiles: string[] = [];
  for (const fileSpec of spec.files) {
    const file = new File(dir, fileSpec.localName);
    if (!file.exists || (file.size ?? 0) < 100) {
      missingFiles.push(fileSpec.localName);
    }
  }

  if (missingFiles.length === 0 && spec.files.length > 0) {
    return {
      ready: true,
      source: 'file',
      config: {
        type: 'file',
        path: stripFileScheme(dir.uri),
      },
    };
  }

  return {
    ready: false,
    missingFiles,
  };
}

/**
 * Downloads all required ONNX + tokens files for a model into app local storage.
 * Once completed, the model runs 100% offline forever.
 */
export async function downloadModel(
  spec: AsrModelSpec,
  onProgress: (progress: ModelDownloadProgress) => void,
  abortSignal?: AbortSignal
): Promise<ModelPathConfig> {
  const dir = getLocalModelDir(spec);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }

  const totalApproxBytes = spec.files.reduce(
    (sum, f) => sum + f.approxBytes,
    0
  );
  let completedBytesBeforeCurrent = 0;

  for (let i = 0; i < spec.files.length; i++) {
    if (abortSignal?.aborted) {
      throw new Error('DOWNLOAD_CANCELLED');
    }

    const fileSpec = spec.files[i]!;
    const destFile = new File(dir, fileSpec.localName);

    // Skip already-downloaded valid files so interrupted downloads resume cleanly.
    if (destFile.exists && (destFile.size ?? 0) > 1000) {
      completedBytesBeforeCurrent += destFile.size ?? fileSpec.approxBytes;
      onProgress({
        fraction: Math.min(1, completedBytesBeforeCurrent / totalApproxBytes),
        downloadedBytes: completedBytesBeforeCurrent,
        totalBytes: totalApproxBytes,
        currentFile: fileSpec.localName,
        fileIndex: i + 1,
        totalFiles: spec.files.length,
      });
      continue;
    }

    if (destFile.exists) {
      destFile.delete();
    }

    const task = new DownloadTask(fileSpec.remoteUrl, destFile, {
      signal: abortSignal,
      onProgress: (data) => {
        const currentTotal =
          data.totalBytes > 0 ? data.totalBytes : fileSpec.approxBytes;
        const estimatedTotal = Math.max(
          totalApproxBytes,
          completedBytesBeforeCurrent + currentTotal
        );
        const downloaded = completedBytesBeforeCurrent + data.bytesWritten;
        onProgress({
          fraction: Math.min(0.99, downloaded / Math.max(1, estimatedTotal)),
          downloadedBytes: downloaded,
          totalBytes: estimatedTotal,
          currentFile: fileSpec.localName,
          fileIndex: i + 1,
          totalFiles: spec.files.length,
        });
      },
    });

    try {
      const result = await task.downloadAsync();
      if (!result || !destFile.exists) {
        throw new Error(`دانلود فایل ${fileSpec.localName} ناتمام ماند.`);
      }
      completedBytesBeforeCurrent += destFile.size ?? fileSpec.approxBytes;
    } catch (err) {
      // Remove partial file on failure so next retry downloads cleanly.
      try {
        if (destFile.exists) {
          destFile.delete();
        }
      } catch {
        // ignore cleanup error
      }
      throw err;
    }
  }

  onProgress({
    fraction: 1,
    downloadedBytes: completedBytesBeforeCurrent,
    totalBytes: Math.max(totalApproxBytes, completedBytesBeforeCurrent),
    currentFile: '',
    fileIndex: spec.files.length,
    totalFiles: spec.files.length,
  });

  return {
    type: 'file',
    path: stripFileScheme(dir.uri),
  };
}

export async function deleteDownloadedModel(spec: AsrModelSpec): Promise<void> {
  const dir = getLocalModelDir(spec);
  if (dir.exists) {
    dir.delete();
  }
}
