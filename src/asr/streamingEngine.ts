import { PermissionsAndroid, Platform } from 'react-native';
import type { ModelPathConfig } from 'react-native-sherpa-onnx';
import {
  createPcmLiveStream,
  decodeAudioFileToFloatSamples,
  type PcmLiveStreamHandle,
} from 'react-native-sherpa-onnx/audio';
import {
  createStreamingSTT,
  type StreamingSttEngine,
  type SttStream,
} from 'react-native-sherpa-onnx/stt';
import type { AsrModelSpec, AudioLevelStatus, AudioMetrics } from '../types';

export interface LiveCaptionCallbacks {
  onPartialText: (text: string) => void;
  onFinalText: (text: string, isNewTurn: boolean) => void;
  onAudioMetrics: (metrics: AudioMetrics) => void;
  onSpeechStart?: () => void;
  onError: (messageFa: string) => void;
}

const TARGET_SAMPLE_RATE = 16000;
const NEW_TURN_SILENCE_MS = 4500;
const SPEECH_START_SILENCE_MS = 3500;

/**
 * Computes RMS & peak, classifies voice level for Deaf/HoH visual guidance,
 * and applies gentle silence-aware gain WITHOUT amplifying quiet room hiss.
 */
function analyzeAndPrepareAudio(
  samples: Float32Array,
  prevLevel: number
): { prepared: Float32Array; metrics: AudioMetrics; isVoiceActive: boolean } {
  let sumSq = 0;
  let peak = 0;

  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]!;
    const abs = v < 0 ? -v : v;
    if (abs > peak) peak = abs;
    sumSq += v * v;
  }

  const rms = samples.length > 0 ? Math.sqrt(sumSq / samples.length) : 0;

  let status: AudioLevelStatus = 'silent';
  if (rms < 0.008) {
    status = 'silent';
  } else if (rms < 0.022) {
    status = 'too-quiet';
  } else if (rms > 0.35 || peak > 0.96) {
    status = 'loud';
  } else {
    status = 'good';
  }

  // Smooth visual bar level in 0..1 with fast attack, gentle release.
  const targetLevel = Math.min(1, Math.pow(rms * 6.5, 0.72));
  const level =
    targetLevel > prevLevel
      ? prevLevel * 0.35 + targetLevel * 0.65
      : prevLevel * 0.78 + targetLevel * 0.22;

  const isVoiceActive = rms >= 0.015;

  // Apply modest gain boost only when quiet speech is present (never on pure floor noise).
  if (rms >= 0.01 && peak > 0.015 && peak < 0.25) {
    const gain = Math.min(3.5, 0.45 / peak);
    const prepared = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const scaled = samples[i]! * gain;
      prepared[i] = scaled < -1 ? -1 : scaled > 1 ? 1 : scaled;
    }
    return { prepared, metrics: { level, rms, status }, isVoiceActive };
  }

  return { prepared: samples, metrics: { level, rms, status }, isVoiceActive };
}

export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const alreadyGranted = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
  );
  if (alreadyGranted) {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'دسترسی به میکروفون',
      message:
        'نوا برای تبدیل گفتار زنده به زیرنویس آفلاین روی گوشی شما به میکروفون نیاز دارد. هیچ صدایی به اینترنت ارسال نمی‌شود.',
      buttonPositive: 'اجازه می‌دهم',
      buttonNegative: 'فعلاً نه',
    }
  );

  return result === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Manages the offline streaming Sherpa-ONNX engine + live microphone stream +
 * offline audio file transcription using a single pluggable ASR model.
 */
export class NavaAsrController {
  private engine: StreamingSttEngine | null = null;
  private liveStream: SttStream | null = null;
  private micHandle: PcmLiveStreamHandle | null = null;
  private unsubscribeData: (() => void) | null = null;
  private unsubscribeError: (() => void) | null = null;

  private loadedModelKey: string | null = null;
  private isListening = false;
  private processingQueue: Promise<void> = Promise.resolve();

  private smoothedLevel = 0;
  private lastSpeechAt = 0;
  private lastFinalizedAt = 0;
  private lastPartialText = '';

  async ensureLoaded(
    spec: AsrModelSpec,
    modelPath: ModelPathConfig,
    decodingMethod: 'greedy_search' | 'modified_beam_search'
  ): Promise<void> {
    const key = `${spec.id}:${modelPath.type}:${modelPath.path}:${decodingMethod}`;
    if (this.engine && this.loadedModelKey === key) {
      return;
    }

    await this.dispose();

    try {
      this.engine = await createStreamingSTT({
        modelPath,
        modelType: spec.modelType,
        enableEndpoint: true,
        endpointConfig: {
          // Rule 1: 2.2s silence even if short phrase
          rule1: {
            mustContainNonSilence: false,
            minTrailingSilence: 2.2,
            minUtteranceLength: 0,
          },
          // Rule 2: 1.1s trailing silence after speech -> snappy natural sentence breaks
          rule2: {
            mustContainNonSilence: true,
            minTrailingSilence: 1.1,
            minUtteranceLength: 0,
          },
          // Rule 3: max continuous utterance length 18s -> keeps blocks scannable
          rule3: {
            mustContainNonSilence: false,
            minTrailingSilence: 0,
            minUtteranceLength: 18,
          },
        },
        decodingMethod,
        maxActivePaths: 4,
        numThreads: 2,
        provider: 'cpu',
        // We perform silence-aware gain ourselves so room hiss is never amplified 80x.
        enableInputNormalization: false,
      });
      this.loadedModelKey = key;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('SherpaOnnx') && raw.includes('null')) {
        throw new Error(
          'موتور آفلاین روی Expo Go اجرا نمی‌شود. لطفاً نسخه بومی اندروید (npx expo run:android) را روی گوشی نصب کنید.'
        );
      }
      throw new Error(`خطا در بارگذاری مدل آفلاین: ${raw}`);
    }
  }

  async startListening(callbacks: LiveCaptionCallbacks): Promise<void> {
    if (!this.engine) {
      throw new Error('مدل آفلاین هنوز بارگذاری نشده است.');
    }
    if (this.isListening) {
      return;
    }

    const granted = await requestMicrophonePermission();
    if (!granted) {
      throw new Error(
        'دسترسی به میکروفون داده نشد. از تنظیمات گوشی دسترسی میکروفون را برای نوا فعال کنید.'
      );
    }

    this.isListening = true;
    this.smoothedLevel = 0;
    this.lastPartialText = '';
    this.lastSpeechAt = 0;
    this.lastFinalizedAt = Date.now();

    const stream = await this.engine.createStream();
    this.liveStream = stream;

    const mic = createPcmLiveStream({
      sampleRate: TARGET_SAMPLE_RATE,
      channelCount: 1,
      // 3200 frames @ 16kHz = 200ms chunks (snappy live feel + low overhead)
      bufferSizeFrames: 3200,
    });
    this.micHandle = mic;

    this.unsubscribeError = mic.onError((msg) => {
      callbacks.onError(`خطای میکروفون: ${msg}`);
    });

    this.unsubscribeData = mic.onData((rawSamples, sampleRate) => {
      if (!this.isListening || !this.liveStream) return;

      const { prepared, metrics, isVoiceActive } = analyzeAndPrepareAudio(
        rawSamples,
        this.smoothedLevel
      );
      this.smoothedLevel = metrics.level;
      callbacks.onAudioMetrics(metrics);

      const now = Date.now();
      if (isVoiceActive) {
        if (
          this.lastSpeechAt > 0 &&
          now - this.lastSpeechAt >= SPEECH_START_SILENCE_MS
        ) {
          callbacks.onSpeechStart?.();
        }
        this.lastSpeechAt = now;
      }

      // Serialize native decode calls so PCM chunks stay strictly ordered.
      this.processingQueue = this.processingQueue
        .then(async () => {
          if (!this.isListening || !this.liveStream) return;

          const { result, isEndpoint } =
            await this.liveStream.processAudioChunk(prepared, sampleRate);
          const cleaned = result.text.trim();

          if (isEndpoint) {
            if (cleaned.length > 0) {
              const nowEnd = Date.now();
              const isNewTurn =
                nowEnd - this.lastFinalizedAt >= NEW_TURN_SILENCE_MS;
              this.lastFinalizedAt = nowEnd;
              callbacks.onFinalText(cleaned, isNewTurn);
            }
            this.lastPartialText = '';
            callbacks.onPartialText('');
            await this.liveStream.reset();
          } else if (cleaned !== this.lastPartialText) {
            this.lastPartialText = cleaned;
            callbacks.onPartialText(cleaned);
          }
        })
        .catch((err) => {
          if (!this.isListening) return;
          const msg = err instanceof Error ? err.message : String(err);
          callbacks.onError(`خطا در پردازش گفتار: ${msg}`);
        });
    });

    await mic.start();
  }

  async stopListening(
    onFlushFinal?: (text: string) => void
  ): Promise<void> {
    if (!this.isListening) return;
    this.isListening = false;

    try {
      this.unsubscribeData?.();
      this.unsubscribeError?.();
      this.unsubscribeData = null;
      this.unsubscribeError = null;

      if (this.micHandle) {
        await this.micHandle.stop();
        this.micHandle = null;
      }

      // Wait for any in-flight chunk decode to finish cleanly.
      await this.processingQueue;

      if (this.liveStream) {
        // Flush any remaining tentative words into a final segment.
        try {
          await this.liveStream.inputFinished();
          while (await this.liveStream.isReady()) {
            await this.liveStream.decode();
          }
          const finalRes = await this.liveStream.getResult();
          const finalText = finalRes.text.trim() || this.lastPartialText.trim();
          if (finalText.length > 0) {
            onFlushFinal?.(finalText);
          }
        } catch {
          if (this.lastPartialText.trim().length > 0) {
            onFlushFinal?.(this.lastPartialText.trim());
          }
        } finally {
          await this.liveStream.release();
          this.liveStream = null;
        }
      }
    } finally {
      this.lastPartialText = '';
      this.smoothedLevel = 0;
    }
  }

  /**
   * Decodes any audio file (.ogg, .opus, .m4a, .mp3, .wav — including Telegram
   * & WhatsApp voice notes) to 16kHz mono float PCM offline via FFmpeg inside
   * sherpa-onnx, then transcribes it chunk-by-chunk with live progress updates.
   */
  async transcribeAudioFile(
    fileUri: string,
    onProgress?: (fraction: number, partialTranscript: string) => void
  ): Promise<string[]> {
    if (!this.engine) {
      throw new Error('مدل آفلاین هنوز بارگذاری نشده است.');
    }

    const normalizedPath = fileUri.startsWith('file://')
      ? fileUri.slice('file://'.length)
      : fileUri;

    const decoded = await decodeAudioFileToFloatSamples(
      normalizedPath,
      TARGET_SAMPLE_RATE
    );

    if (!decoded.samples || decoded.samples.length === 0) {
      throw new Error('فایل صوتی خالی است یا قابل خواندن نیست.');
    }

    const stream = await this.engine.createStream();
    const utterances: string[] = [];
    const chunkSize = 16000; // 1 second per chunk -> fast & responsive progress
    const totalSamples = decoded.samples.length;

    try {
      for (let offset = 0; offset < totalSamples; offset += chunkSize) {
        const end = Math.min(offset + chunkSize, totalSamples);
        const chunk = decoded.samples.slice(offset, end);

        const { result, isEndpoint } = await stream.processAudioChunk(
          chunk,
          decoded.sampleRate || TARGET_SAMPLE_RATE
        );

        if (isEndpoint) {
          const text = result.text.trim();
          if (text.length > 0) {
            utterances.push(text);
          }
          await stream.reset();
        }

        const preview = [
          ...utterances,
          isEndpoint ? '' : result.text.trim(),
        ]
          .filter(Boolean)
          .join('\n');
        onProgress?.(Math.min(0.95, end / totalSamples), preview);
      }

      // Tail padding + inputFinished to flush final tokens cleanly.
      await stream.acceptWaveform(new Array(4800).fill(0), TARGET_SAMPLE_RATE);
      await stream.inputFinished();
      while (await stream.isReady()) {
        await stream.decode();
      }
      const tailResult = await stream.getResult();
      const tailText = tailResult.text.trim();
      if (tailText.length > 0) {
        utterances.push(tailText);
      }

      onProgress?.(1, utterances.join('\n'));
      return utterances;
    } finally {
      await stream.release();
    }
  }

  async dispose(): Promise<void> {
    await this.stopListening();
    if (this.engine) {
      try {
        await this.engine.destroy();
      } catch {
        // ignore destroy error
      }
      this.engine = null;
      this.loadedModelKey = null;
    }
  }
}
