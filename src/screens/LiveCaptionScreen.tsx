import { PortalHost } from '@rn-primitives/portal';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  Bell,
  Check,
  FileAudio,
  History,
  MessageSquareText,
  Mic,
  Minus,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
  Type,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text as RNText,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import type { ModelPathConfig } from 'react-native-sherpa-onnx';

import {
  checkModelAvailability,
  deleteDownloadedModel,
  downloadModel,
  type ModelDownloadProgress,
} from '@/asr/modelManager';
import { getModelSpec } from '@/asr/models';
import {
  getInitialSharedAudio,
  subscribeToSharedAudio,
} from '@/asr/shareIntent';
import { NavaAsrController } from '@/asr/streamingEngine';
import { AudioLevelMeter } from '@/components/AudioLevelMeter';
import { AudioTranscribeModal } from '@/components/AudioTranscribeModal';
import { CaptionView } from '@/components/CaptionView';
import { HistoryModal } from '@/components/HistoryModal';
import { ModelSetupBanner } from '@/components/ModelSetupBanner';
import { ReplyCardModal } from '@/components/ReplyCardModal';
import { SettingsModal } from '@/components/SettingsModal';
import { Badge } from '@/components/ui/badge';
import { DialogHost } from '@/components/ui/dialog-host';
import { HeaderIconButton } from '@/components/ui/screen-header';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { CONTENT, THEME_LIST } from '@/lib/theme';
import { NavaThemeProvider, useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import {
  clearAllHistory,
  DEFAULT_SETTINGS,
  deleteSession,
  loadHistory,
  loadSettings,
  saveSettings,
  upsertSession,
} from '@/storage/storage';
import type {
  AppSettings,
  AudioMetrics,
  CaptionSegment,
  KeywordAlertEvent,
  LineSpacingPreset,
  SavedSession,
  SharedAudioIntent,
} from '@/types';
import {
  triggerActionHaptic,
  triggerKeywordAlertHaptic,
  triggerSelectionHaptic,
  triggerSpeechStartHaptic,
  triggerSuccessHaptic,
} from '@/utils/haptics';
import {
  findMatchedKeywords,
  formatPersianTime,
  toPersianDigits,
} from '@/utils/persian';

const INITIAL_METRICS: AudioMetrics = {
  level: 0,
  rms: 0,
  status: 'silent',
};

const KEEP_AWAKE_TAG = 'nava-live-captions';

const LINE_SPACING_SEGMENTS: Array<{ value: LineSpacingPreset; label: string }> = [
  { value: 'compact', label: 'فشرده' },
  { value: 'comfortable', label: 'راحت' },
  { value: 'spacious', label: 'خیلی باز' },
];

export const LiveCaptionScreen: React.FC = () => {
  const [settings, setSettings] = React.useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = React.useState(false);

  const [history, setHistory] = React.useState<SavedSession[]>([]);

  React.useEffect(() => {
    let mounted = true;
    void (async () => {
      const [loadedSettings, loadedHistory] = await Promise.all([
        loadSettings(),
        loadHistory(),
      ]);
      if (!mounted) return;
      setSettings(loadedSettings);
      setHistory(loadedHistory);
      setSettingsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdateSettings = React.useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        void saveSettings(next);
        return next;
      });
    },
    [],
  );

  return (
    <NavaThemeProvider themeId={settings.theme}>
      <LiveCaptionWorkspace
        settings={settings}
        settingsLoaded={settingsLoaded}
        history={history}
        setHistory={setHistory}
        onUpdateSettings={handleUpdateSettings}
      />
      <PortalHost />
      <DialogHost />
    </NavaThemeProvider>
  );
};

interface WorkspaceProps {
  settings: AppSettings;
  settingsLoaded: boolean;
  history: SavedSession[];
  setHistory: React.Dispatch<React.SetStateAction<SavedSession[]>>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const LiveCaptionWorkspace: React.FC<WorkspaceProps> = ({
  settings,
  settingsLoaded,
  history,
  setHistory,
  onUpdateSettings,
}) => {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  const [segments, setSegments] = React.useState<CaptionSegment[]>([]);
  const [partialText, setPartialText] = React.useState('');
  const [audioMetrics, setAudioMetrics] =
    React.useState<AudioMetrics>(INITIAL_METRICS);

  const [modelReady, setModelReady] = React.useState(false);
  const [modelSource, setModelSource] = React.useState<'asset' | 'file' | null>(
    null,
  );
  const [modelPathConfig, setModelPathConfig] =
    React.useState<ModelPathConfig | null>(null);
  const [isCheckingModel, setIsCheckingModel] = React.useState(true);
  const [isDownloadingModel, setIsDownloadingModel] = React.useState(false);
  const [downloadProgress, setDownloadProgress] =
    React.useState<ModelDownloadProgress | null>(null);
  const [modelError, setModelError] = React.useState<string | null>(null);

  const [isListening, setIsListening] = React.useState(false);
  const [isStartingEngine, setIsStartingEngine] = React.useState(false);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);

  const [keywordAlert, setKeywordAlert] =
    React.useState<KeywordAlertEvent | null>(null);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [quickStyleOpen, setQuickStyleOpen] = React.useState(false);

  // Sheets
  const [replyModalVisible, setReplyModalVisible] = React.useState(false);
  const [replyInitialText, setReplyInitialText] = React.useState('');
  const [audioModalVisible, setAudioModalVisible] = React.useState(false);
  const [historyModalVisible, setHistoryModalVisible] = React.useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = React.useState(false);
  const [pendingSharedAudio, setPendingSharedAudio] =
    React.useState<SharedAudioIntent | null>(null);

  const controllerRef = React.useRef<NavaAsrController | null>(null);
  const downloadAbortRef = React.useRef<AbortController | null>(null);
  const currentSessionIdRef = React.useRef<string>(`session_${Date.now()}`);
  const lastKeywordFireRef = React.useRef<Record<string, number>>({});
  const settingsRef = React.useRef<AppSettings>(settings);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const flashOpacity = React.useRef(new Animated.Value(0)).current;

  settingsRef.current = settings;

  const activeModelSpec = getModelSpec(settings.selectedModelId);

  const getController = () => {
    if (!controllerRef.current) {
      controllerRef.current = new NavaAsrController();
    }
    return controllerRef.current;
  };

  const showToast = React.useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const triggerKeywordAlert = React.useCallback(
    (keyword: string) => {
      const now = Date.now();
      const lastFired = lastKeywordFireRef.current[keyword] ?? 0;
      if (now - lastFired < 5000) return;
      lastKeywordFireRef.current[keyword] = now;

      setKeywordAlert({ keyword, timestamp: now });

      if (settingsRef.current.keywordVibration) {
        triggerKeywordAlertHaptic();
      }

      if (settingsRef.current.keywordScreenFlash) {
        flashOpacity.stopAnimation();
        if (settingsRef.current.reducedMotion) {
          flashOpacity.setValue(0.9);
          setTimeout(() => flashOpacity.setValue(0), 1200);
        } else {
          Animated.sequence([
            Animated.timing(flashOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 0.2,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 1,
              duration: 140,
              useNativeDriver: true,
            }),
            Animated.timing(flashOpacity, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }),
          ]).start();
        }
      }

      setTimeout(() => {
        setKeywordAlert((prev) =>
          prev && prev.timestamp === now ? null : prev,
        );
      }, 4500);
    },
    [flashOpacity],
  );

  // Check offline model availability
  const refreshModelAvailability = React.useCallback(async () => {
    setIsCheckingModel(true);
    setModelError(null);
    const status = await checkModelAvailability(activeModelSpec);
    if (status.ready) {
      setModelReady(true);
      setModelSource(status.source);
      setModelPathConfig(status.config);
    } else {
      setModelReady(false);
      setModelSource(null);
      setModelPathConfig(null);
    }
    setIsCheckingModel(false);
  }, [activeModelSpec]);

  React.useEffect(() => {
    if (settingsLoaded) {
      void refreshModelAvailability();
    }
  }, [settingsLoaded, refreshModelAvailability]);

  // Receive Android Share Sheet voice notes (Telegram / WhatsApp)
  React.useEffect(() => {
    void (async () => {
      const initial = await getInitialSharedAudio();
      if (initial) {
        setPendingSharedAudio(initial);
        setAudioModalVisible(true);
      }
    })();

    const unsub = subscribeToSharedAudio((shared) => {
      setPendingSharedAudio(shared);
      setAudioModalVisible(true);
    });
    return unsub;
  }, []);

  // Keep screen awake while live captioning is active
  React.useEffect(() => {
    if (isListening && settings.keepScreenAwake) {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    } else {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    }
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isListening, settings.keepScreenAwake]);

  // Save session locally (unless incognito)
  React.useEffect(() => {
    if (settings.incognitoMode || segments.length === 0) return;
    const firstLine = segments[0]?.text ?? 'گفتگوی زنده';
    const title =
      firstLine.length > 42 ? `${firstLine.slice(0, 42)}…` : firstLine;
    const session: SavedSession = {
      id: currentSessionIdRef.current,
      title,
      createdAt: segments[0]?.timestamp ?? Date.now(),
      updatedAt: segments[segments.length - 1]?.timestamp ?? Date.now(),
      source: 'live',
      segments,
    };
    void upsertSession(session).then(setHistory);
  }, [segments, settings.incognitoMode, setHistory]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
      void controllerRef.current?.dispose();
    };
  }, []);

  const appendFinalSegment = React.useCallback(
    (text: string, isNewTurn: boolean) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const matched = findMatchedKeywords(
        cleaned,
        settingsRef.current.keywords,
      );
      if (matched.length > 0) {
        triggerKeywordAlert(matched[0]!);
      }
      const seg: CaptionSegment = {
        id: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text: cleaned,
        timestamp: Date.now(),
        bookmarked: false,
        matchedKeywords: matched,
        isNewTurn,
      };
      setSegments((prev) => [...prev, seg]);
    },
    [triggerKeywordAlert],
  );

  const handleStartListening = React.useCallback(async () => {
    if (!modelReady || !modelPathConfig) {
      setRuntimeError('ابتدا مدل آفلاین فارسی را دریافت کنید.');
      return;
    }
    if (isListening || isStartingEngine) return;

    triggerActionHaptic();
    setQuickStyleOpen(false);
    setRuntimeError(null);
    setIsStartingEngine(true);

    try {
      const controller = getController();
      await controller.ensureLoaded(
        activeModelSpec,
        modelPathConfig,
        settingsRef.current.decodingMethod,
      );

      await controller.startListening({
        onPartialText: (text) => {
          setPartialText(text);
          if (text) {
            const matched = findMatchedKeywords(
              text,
              settingsRef.current.keywords,
            );
            if (matched.length > 0) {
              triggerKeywordAlert(matched[0]!);
            }
          }
        },
        onFinalText: (text, isNewTurn) => {
          appendFinalSegment(text, isNewTurn);
        },
        onAudioMetrics: (metrics) => {
          setAudioMetrics(metrics);
        },
        onSpeechStart: () => {
          if (settingsRef.current.speechStartHaptic) {
            triggerSpeechStartHaptic();
          }
        },
        onError: (msg) => {
          setRuntimeError(msg);
        },
      });

      setIsListening(true);
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'خطا در شروع شنیدن زنده.',
      );
      setIsListening(false);
    } finally {
      setIsStartingEngine(false);
    }
  }, [
    activeModelSpec,
    appendFinalSegment,
    isListening,
    isStartingEngine,
    modelPathConfig,
    modelReady,
    triggerKeywordAlert,
  ]);

  const handleStopListening = React.useCallback(async () => {
    if (!isListening) return;
    triggerActionHaptic();
    const controller = getController();
    await controller.stopListening((flushed) => {
      appendFinalSegment(flushed, false);
    });
    setIsListening(false);
    setPartialText('');
    setAudioMetrics(INITIAL_METRICS);
  }, [appendFinalSegment, isListening]);

  // Auto-start if user enabled it
  const autoStartAttemptedRef = React.useRef(false);
  React.useEffect(() => {
    if (
      settingsLoaded &&
      settings.autoStartListening &&
      modelReady &&
      !isListening &&
      !autoStartAttemptedRef.current
    ) {
      autoStartAttemptedRef.current = true;
      void handleStartListening();
    }
  }, [
    settingsLoaded,
    settings.autoStartListening,
    modelReady,
    isListening,
    handleStartListening,
  ]);

  const handleStartModelDownload = async () => {
    setModelError(null);
    setIsDownloadingModel(true);
    setDownloadProgress(null);
    const abortController = new AbortController();
    downloadAbortRef.current = abortController;

    try {
      const config = await downloadModel(
        activeModelSpec,
        (prog) => setDownloadProgress(prog),
        abortController.signal,
      );
      setModelPathConfig(config);
      setModelSource('file');
      setModelReady(true);
      triggerSuccessHaptic();
      showToast('مدل آفلاین فارسی نصب شد');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg !== 'DOWNLOAD_CANCELLED' && !abortController.signal.aborted) {
        setModelError('دانلود مدل کامل نشد. اتصال اینترنت را بررسی کنید.');
      }
    } finally {
      setIsDownloadingModel(false);
      downloadAbortRef.current = null;
    }
  };

  const handleCancelModelDownload = () => {
    downloadAbortRef.current?.abort();
    setIsDownloadingModel(false);
  };

  const handleDeleteLocalModel = async () => {
    if (isListening) {
      await handleStopListening();
    }
    await controllerRef.current?.dispose();
    await deleteDownloadedModel(activeModelSpec);
    await refreshModelAvailability();
    showToast('فایل مدل از حافظه حذف شد');
  };

  const handleClearLive = () => {
    triggerActionHaptic();
    setSegments([]);
    setPartialText('');
    currentSessionIdRef.current = `session_${Date.now()}`;
    showToast('صفحه پاک شد');
  };

  const handleToggleBookmark = (segmentId: string) => {
    triggerSelectionHaptic();
    setSegments((prev) =>
      prev.map((seg) => {
        if (seg.id !== segmentId) return seg;
        const nextBookmarked = !seg.bookmarked;
        showToast(nextBookmarked ? 'نشان‌گذاری شد' : 'نشان برداشته شد');
        return { ...seg, bookmarked: nextBookmarked };
      }),
    );
  };

  const handleCopySegment = async (text: string) => {
    await Clipboard.setStringAsync(text);
    triggerSuccessHaptic();
    showToast('متن کپی شد');
  };

  const handleTranscribeAudioFile = async (
    uri: string,
    fileName: string,
    onProgress: (fraction: number, preview: string) => void,
  ): Promise<string[]> => {
    if (!modelReady || !modelPathConfig) {
      throw new Error('ابتدا مدل آفلاین فارسی را دانلود کنید.');
    }
    if (isListening) {
      await handleStopListening();
    }

    const controller = getController();
    await controller.ensureLoaded(
      activeModelSpec,
      modelPathConfig,
      settingsRef.current.decodingMethod,
    );
    const utterances = await controller.transcribeAudioFile(uri, onProgress);

    if (!settingsRef.current.incognitoMode && utterances.length > 0) {
      const now = Date.now();
      const fileSession: SavedSession = {
        id: `audio_${now}`,
        title: `ویس: ${fileName}`,
        createdAt: now,
        updatedAt: now,
        source: 'audio-file',
        fileName,
        segments: utterances.map((text, idx) => ({
          id: `aseg_${now}_${idx}`,
          text,
          timestamp: now,
          bookmarked: false,
          matchedKeywords: findMatchedKeywords(
            text,
            settingsRef.current.keywords,
          ),
        })),
      };
      const updated = await upsertSession(fileSession);
      setHistory(updated);
    }

    return utterances;
  };

  const adjustFontSize = (delta: number) => {
    triggerSelectionHaptic();
    const next = Math.min(56, Math.max(18, settings.fontSize + delta));
    onUpdateSettings({ fontSize: next });
  };

  const hasContent = segments.length > 0 || partialText.trim().length > 0;

  const statusMeta = isListening
    ? {
        label: 'زنده',
        variant: 'success' as const,
        dotColor: colors.success,
      }
    : settings.incognitoMode
      ? {
          label: 'ناشناس',
          variant: 'warning' as const,
          dotColor: colors.warning,
        }
      : {
          label: 'آفلاین',
          variant: 'default' as const,
          dotColor: colors.success,
        };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <StatusBar style={colors.statusBarStyle} />

      {/* Screen-border flash overlay for Name/Keyword alerts */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderWidth: 6,
            zIndex: 999,
            borderColor: colors.flashBorder,
            opacity: flashOpacity,
          },
        ]}
      />

      {/* Karo Top Bar: Editorial Title + Status Pill + Circular Surface-2 Action Icons */}
      <View className={cn('flex-row items-center justify-between px-5 pb-3 pt-2', CONTENT)}>
        <View className="flex-row items-center gap-2.5">
          <Text variant="h2">نوا</Text>
          <Badge variant={statusMeta.variant} className="px-2.5 py-1">
            <View
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusMeta.dotColor }}
            />
            <Text>{statusMeta.label}</Text>
          </Badge>
        </View>

        <View className="flex-row items-center gap-2">
          {hasContent ? (
            <HeaderIconButton
              icon={Trash2}
              label="پاک کردن صفحه زیرنویس"
              onPress={handleClearLive}
            />
          ) : null}

          <HeaderIconButton
            icon={FileAudio}
            label="تبدیل ویس و فایل صوتی"
            onPress={() => {
              setQuickStyleOpen(false);
              setAudioModalVisible(true);
            }}
          />

          <HeaderIconButton
            icon={History}
            label="تاریخچه گفتگوها"
            onPress={() => {
              setQuickStyleOpen(false);
              setHistoryModalVisible(true);
            }}
          />

          <HeaderIconButton
            icon={SlidersHorizontal}
            label="تنظیمات و دسترس‌پذیری"
            onPress={() => {
              setQuickStyleOpen(false);
              setSettingsModalVisible(true);
            }}
          />
        </View>
      </View>

      {/* Whisper-clean live acoustic strip (only shown while listening) */}
      <AudioLevelMeter
        isListening={isListening}
        metrics={audioMetrics}
        reducedMotion={settings.reducedMotion}
      />

      {/* Keyword Alert Banner */}
      {keywordAlert ? (
        <View
          style={{ backgroundColor: colors.keywordBg }}
          className="mx-5 mb-2 flex-row items-center gap-2.5 rounded-xl px-4 py-3"
          accessibilityLiveRegion="assertive"
        >
          <Bell size={18} color={colors.keywordFg} strokeWidth={2.2} />
          <RNText
            style={{
              flex: 1,
              fontFamily: 'IRANYekanX',
              fontWeight: '700',
              fontSize: 13.5,
              color: colors.keywordFg,
              textAlign: 'left',
            }}
          >
            کلمه کلیدی شنیده شد: «{keywordAlert.keyword}» ·{' '}
            {formatPersianTime(keywordAlert.timestamp)}
          </RNText>
        </View>
      ) : null}

      {/* Runtime Error Banner */}
      {runtimeError ? (
        <Pressable
          onPress={() => setRuntimeError(null)}
          className="mx-5 mb-2 flex-row items-center gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3"
        >
          <AlertCircle size={18} color={colors.destructive} strokeWidth={2} />
          <Text className="flex-1 text-xs font-medium text-foreground">
            {runtimeError}
          </Text>
          <X size={16} color={colors.mutedForeground} />
        </Pressable>
      ) : null}

      {/* Model Setup Card (only if not bundled/downloaded) */}
      {!isCheckingModel && !modelReady ? (
        <ModelSetupBanner
          model={activeModelSpec}
          isDownloading={isDownloadingModel}
          progress={downloadProgress}
          errorMessage={modelError}
          onStartDownload={handleStartModelDownload}
          onCancelDownload={handleCancelModelDownload}
        />
      ) : null}

      {/* Hero Live Captions Canvas */}
      <CaptionView
        segments={segments}
        partialText={partialText}
        isListening={isListening}
        fontSize={settings.fontSize}
        lineSpacing={settings.lineSpacing}
        keywords={settings.keywords}
        reducedMotion={settings.reducedMotion}
        onToggleBookmark={handleToggleBookmark}
        onCopySegment={handleCopySegment}
      />

      {/* Subtle Toast */}
      {toastMessage ? (
        <View
          pointerEvents="none"
          className="mb-3 self-center rounded-full border border-border bg-card px-4 py-2"
        >
          <Text className="text-xs font-medium">{toastMessage}</Text>
        </View>
      ) : null}

      {/* Karo Docked Bottom Control Bar (rounded-t-[28px] surface matching Karo's TabBar) */}
      <View
        className="rounded-t-[28px] border-x border-t border-border bg-card px-4 pt-3"
        style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      >
        <View className={cn('flex-row items-center gap-2.5', CONTENT)}>
          {/* Quick Display Sheet Trigger */}
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setQuickStyleOpen(true);
            }}
            className="h-14 w-[70px] items-center justify-center gap-1 rounded-xl bg-surface-2 active:bg-surface-3"
            accessibilityRole="button"
            accessibilityLabel="تنظیم سریع اندازه متن و تم"
          >
            <Type size={19} color={colors.foreground} strokeWidth={1.9} />
            <Text className="text-[11px] font-medium text-muted-foreground">
              نمایش
            </Text>
          </Pressable>

          {/* Primary Mic CTA */}
          <Pressable
            onPress={isListening ? handleStopListening : handleStartListening}
            disabled={isStartingEngine || (!modelReady && !isListening)}
            className={cn(
              'h-14 flex-1 flex-row items-center justify-center gap-2.5 rounded-xl px-5 active:opacity-85 disabled:opacity-50',
              isListening
                ? 'bg-destructive'
                : modelReady
                  ? 'bg-primary'
                  : 'bg-surface-2',
            )}
            accessibilityRole="button"
            accessibilityLabel={
              isListening ? 'توقف شنیدن زنده' : 'شروع شنیدن زنده'
            }
          >
            {isStartingEngine ? (
              <ActivityIndicator
                size="small"
                color={colors.primaryForeground}
              />
            ) : isListening ? (
              <Square size={18} color="#FFFFFF" fill="#FFFFFF" />
            ) : (
              <Mic
                size={21}
                color={
                  modelReady
                    ? colors.primaryForeground
                    : colors.mutedForeground
                }
                strokeWidth={2.1}
              />
            )}
            <Text
              className={cn(
                'text-base font-bold',
                isListening
                  ? 'text-white'
                  : modelReady
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground',
              )}
              numberOfLines={1}
            >
              {isStartingEngine
                ? 'در حال آماده‌سازی...'
                : isListening
                  ? 'توقف شنیدن'
                  : 'شروع شنیدن'}
            </Text>
          </Pressable>

          {/* Two-Way Fullscreen Reply Card Trigger */}
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setQuickStyleOpen(false);
              setReplyInitialText('');
              setReplyModalVisible(true);
            }}
            className="h-14 w-[70px] items-center justify-center gap-1 rounded-xl bg-surface-2 active:bg-surface-3"
            accessibilityRole="button"
            accessibilityLabel="پاسخ نوشتاری و نمایش بزرگ برای طرف مقابل"
          >
            <MessageSquareText
              size={19}
              color={colors.foreground}
              strokeWidth={1.9}
            />
            <Text className="text-[11px] font-medium text-muted-foreground">
              پاسخ
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Karo Drag-to-Dismiss Quick Display Bottom Sheet */}
      <Sheet
        open={quickStyleOpen}
        onClose={() => setQuickStyleOpen(false)}
        title="تنظیم سریع نمایش"
      >
        <View className="gap-5 pb-2">
          {/* Font size stepper */}
          <View className="flex-row items-center justify-between gap-3">
            <View className="gap-0.5">
              <Text className="text-sm font-semibold">اندازه متن زیرنویس</Text>
              <Text variant="caption">تغییر لحظه‌ای بدون توقف شنیدن</Text>
            </View>
            <View className="flex-row items-center gap-3">
              <Pressable
                onPress={() => adjustFontSize(-3)}
                className="h-10 w-10 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
                accessibilityRole="button"
                accessibilityLabel="کوچک‌تر کردن متن"
              >
                <Minus size={18} color={colors.foreground} strokeWidth={2} />
              </Pressable>
              <Text className="min-w-9 text-center text-lg font-bold">
                {toPersianDigits(settings.fontSize)}
              </Text>
              <Pressable
                onPress={() => adjustFontSize(3)}
                className="h-10 w-10 items-center justify-center rounded-full bg-primary active:opacity-80"
                accessibilityRole="button"
                accessibilityLabel="بزرگ‌تر کردن متن"
              >
                <Plus
                  size={18}
                  color={colors.primaryForeground}
                  strokeWidth={2.2}
                />
              </Pressable>
            </View>
          </View>

          {/* Line spacing segmented */}
          <View className="gap-2">
            <Text variant="caption" className="font-medium">
              فاصله خطوط
            </Text>
            <Segmented
              value={settings.lineSpacing}
              onChange={(lineSpacing) => onUpdateSettings({ lineSpacing })}
              segments={LINE_SPACING_SEGMENTS}
            />
          </View>

          {/* Theme swatches */}
          <View className="gap-2">
            <Text variant="caption" className="font-medium">
              تم و کنتراست
            </Text>
            <View className="flex-row gap-2.5">
              {THEME_LIST.map((t) => {
                const selected = settings.theme === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      onUpdateSettings({ theme: t.id });
                    }}
                    style={{
                      backgroundColor: t.background,
                      borderColor: selected ? colors.primary : t.border,
                      borderWidth: selected ? 2 : 1,
                    }}
                    className="flex-1 gap-3 rounded-xl p-3"
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <View className="flex-row items-center justify-between">
                      <View
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: t.primary }}
                      />
                      {selected ? (
                        <View
                          className="h-4 w-4 items-center justify-center rounded-full"
                          style={{ backgroundColor: t.primary }}
                        >
                          <Check
                            size={10}
                            color={t.primaryForeground}
                            strokeWidth={3}
                          />
                        </View>
                      ) : null}
                    </View>
                    <RNText
                      style={{
                        fontFamily: 'IRANYekanX',
                        fontWeight: '600',
                        fontSize: 12.5,
                        color: t.foreground,
                        textAlign: 'left',
                      }}
                    >
                      {t.shortNameFa}
                    </RNText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Sheet>

      {/* Fullscreen Sheets */}
      <ReplyCardModal
        visible={replyModalVisible}
        initialText={replyInitialText}
        quickPhrases={settings.quickPhrases}
        onClose={() => setReplyModalVisible(false)}
      />

      <AudioTranscribeModal
        visible={audioModalVisible}
        fontSize={settings.fontSize}
        modelReady={modelReady}
        pendingSharedAudio={pendingSharedAudio}
        onTranscribeFile={handleTranscribeAudioFile}
        onConsumeSharedAudio={() => setPendingSharedAudio(null)}
        onClose={() => setAudioModalVisible(false)}
      />

      <HistoryModal
        visible={historyModalVisible}
        sessions={history}
        onDeleteSession={(id) => {
          void deleteSession(id).then(setHistory);
        }}
        onClearAllHistory={() => {
          void clearAllHistory().then(() => setHistory([]));
        }}
        onClose={() => setHistoryModalVisible(false)}
      />

      <SettingsModal
        visible={settingsModalVisible}
        settings={settings}
        modelReady={modelReady}
        modelSource={modelSource}
        onUpdateSettings={onUpdateSettings}
        onDeleteLocalModel={handleDeleteLocalModel}
        onClose={() => setSettingsModalVisible(false)}
      />
    </SafeAreaView>
  );
};
