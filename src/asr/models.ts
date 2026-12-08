import type { AsrModelSpec } from '../types';

const SHENAVA_RIZEH_V16_BASE =
  'https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx/resolve/main';

/**
 * Pluggable offline ASR model registry.
 *
 * Right now Nava ships with Shenava-Rizeh-v1.6 streaming (int8 Zipformer2 RNN-T)
 * for live real-time Persian captions on mobile CPU.
 *
 * When our own distilled Nava mobile streaming model is ready, add a new entry
 * here (pointing to its ONNX files) — the rest of the app switches seamlessly.
 */
export const ASR_MODELS: AsrModelSpec[] = [
  {
    id: 'shenava-rizeh-v1.6-streaming-int8',
    nameFa: 'شنوا ریزه ۱.۶ (پخش زنده سریع)',
    shortNameFa: 'شنوا ریزه ۱.۶',
    descriptionFa:
      'مدل سبک و بلادرنگ فارسی برای زیرنویس زنده روی پردازنده گوشی با دقت بالا (Int8).',
    family: 'shenava',
    folderName: 'shenava-rizeh-v16-streaming',
    modelType: 'transducer',
    sampleRate: 16000,
    approxSizeLabelFa: 'حدود ۶۵ مگابایت',
    license: 'Apache-2.0',
    streaming: true,
    files: [
      {
        localName: 'encoder.int8.onnx',
        remoteUrl: `${SHENAVA_RIZEH_V16_BASE}/streaming/encoder.int8.onnx`,
        approxBytes: 58_000_000,
      },
      {
        localName: 'decoder.int8.onnx',
        remoteUrl: `${SHENAVA_RIZEH_V16_BASE}/decoder.int8.onnx`,
        approxBytes: 4_500_000,
      },
      {
        localName: 'joiner.int8.onnx',
        remoteUrl: `${SHENAVA_RIZEH_V16_BASE}/joiner.int8.onnx`,
        approxBytes: 2_000_000,
      },
      {
        localName: 'tokens.txt',
        remoteUrl: `${SHENAVA_RIZEH_V16_BASE}/tokens.txt`,
        approxBytes: 35_000,
      },
    ],
  },
  {
    id: 'nava-distilled-mobile-v1',
    nameFa: 'نوا موبایل (مدل اختصاصی — به‌زودی)',
    shortNameFa: 'نوا موبایل',
    descriptionFa:
      'نسخه فشرده‌سازی‌شده مدل اختصاصی نوا؛ به‌محض پایان آموزش، به‌عنوان جایگزین مستقیم اضافه می‌شود.',
    family: 'nava',
    folderName: 'nava-mobile-v1-streaming',
    modelType: 'transducer',
    sampleRate: 16000,
    approxSizeLabelFa: 'به‌زودی',
    license: 'Open',
    streaming: true,
    comingSoon: true,
    files: [],
  },
];

export const DEFAULT_MODEL_ID = 'shenava-rizeh-v1.6-streaming-int8';

export function getModelSpec(modelId: string): AsrModelSpec {
  return (
    ASR_MODELS.find((m) => m.id === modelId && !m.comingSoon) ?? ASR_MODELS[0]!
  );
}
