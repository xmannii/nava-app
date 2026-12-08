import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ModelPathConfig } from 'react-native-sherpa-onnx';
import {
  checkModelAvailability,
  deleteDownloadedModel,
  downloadModel,
  type ModelDownloadProgress,
} from '../asr/modelManager';
import { getModelSpec } from '../asr/models';
import {
  getInitialSharedAudio,
  subscribeToSharedAudio,
} from '../asr/shareIntent';
import { NavaAsrController } from '../asr/streamingEngine';
import { AudioLevelMeter } from '../components/AudioLevelMeter';
import { AudioTranscribeModal } from '../components/AudioTranscribeModal';
import { CaptionView } from '../components/CaptionView';
import { HistoryModal } from '../components/HistoryModal';
import { ModelSetupBanner } from '../components/ModelSetupBanner';
import { ReplyCardModal } from '../components/ReplyCardModal';
import { SettingsModal } from '../components/SettingsModal';
import { ShadButton } from '../components/ui/Primitives';
import {
  clearAllHistory,
  DEFAULT_SETTINGS,
  deleteSession,
  loadHistory,
  loadSettings,
  saveSettings,
  upsertSession,
} from '../storage/storage';
import { FONT_FAMILY, RADIUS, THEME_LIST, THEMES } from '../theme/themes';
import type {
  AppSettings,
  AudioMetrics,
  CaptionSegment,
  KeywordAlertEvent,
  SavedSession,
  SharedAudioIntent,
} from '../types';
import {
  triggerActionHaptic,
  triggerKeywordAlertHaptic,
  triggerSelectionHaptic,
  triggerSpeechStartHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics';
import {
  findMatchedKeywords,
  formatPersianTime,
  toPersianDigits,
} from '../utils/persian';

const INITIAL_METRICS: AudioMetrics = {
  level: 0,
  rms: 0,
  status: 'silent',
};

const KEEP_AWAKE_TAG = 'nava-live-captions';

export const LiveCaptionScreen: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [history, setHistory] = useState<SavedSession[]>([]);
  const [segments, setSegments] = useState<CaptionSegment[]>([]);
  const [partialText, setPartialText] = useState('');
  const [audioMetrics, setAudioMetrics] =
    useState<AudioMetrics>(INITIAL_METRICS);

  const [modelReady, setModelReady] = useState(false);
  const [modelSource, setModelSource] = useState<'asset' | 'file' | null>(null);
  const [modelPathConfig, setModelPathConfig] =
    useState<ModelPathConfig | null>(null);
  const [isCheckingModel, setIsCheckingModel] = useState(true);
  const [isDownloadingModel, setIsDownloadingModel] = useState(false);
  const [downloadProgress, setDownloadProgress] =
    useState<ModelDownloadProgress | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [isStartingEngine, setIsStartingEngine] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const [keywordAlert, setKeywordAlert] = useState<KeywordAlertEvent | null>(
    null
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quickStyleOpen, setQuickStyleOpen] = useState(false);

  // Modals / Sheets
  const [replyModalVisible, setReplyModalVisible] = useState(false);
  const [replyInitialText, setReplyInitialText] = useState('');
  const [audioModalVisible, setAudioModalVisible] = useState(false);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);
  const [pendingSharedAudio, setPendingSharedAudio] =
    useState<SharedAudioIntent | null>(null);

  const controllerRef = useRef<NavaAsrController | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const currentSessionIdRef = useRef<string>(`session_${Date.now()}`);
  const lastKeywordFireRef = useRef<Record<string, number>>({});
  const settingsRef = useRef<AppSettings>(settings);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashOpacity = useRef(new Animated.Value(0)).current;

  settingsRef.current = settings;

  const theme = THEMES[settings.theme];
  const activeModelSpec = getModelSpec(settings.selectedModelId);

  const getController = () => {
    if (!controllerRef.current) {
      controllerRef.current = new NavaAsrController();
    }
    return controllerRef.current;
  };

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const triggerKeywordAlert = useCallback(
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
        setKeywordAlert((prev) => (prev && prev.timestamp === now ? null : prev));
      }, 4500);
    },
    [flashOpacity]
  );

  // 1. Load local settings & history
  useEffect(() => {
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

  // 2. Check offline model availability
  const refreshModelAvailability = useCallback(async () => {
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

  useEffect(() => {
    if (settingsLoaded) {
      void refreshModelAvailability();
    }
  }, [settingsLoaded, refreshModelAvailability]);

  // 3. Receive Android Share Sheet voice notes (Telegram / WhatsApp)
  useEffect(() => {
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

  // 4. Keep screen awake while live captioning is active
  useEffect(() => {
    if (isListening && settings.keepScreenAwake) {
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    } else {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    }
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [isListening, settings.keepScreenAwake]);

  // 5. Save session locally (unless incognito)
  useEffect(() => {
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
  }, [segments, settings.incognitoMode]);

  // 6. Cleanup on unmount
  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
      void controllerRef.current?.dispose();
    };
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const appendFinalSegment = useCallback(
    (text: string, isNewTurn: boolean) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const matched = findMatchedKeywords(
        cleaned,
        settingsRef.current.keywords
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
    [triggerKeywordAlert]
  );

  const handleStartListening = useCallback(async () => {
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
        settingsRef.current.decodingMethod
      );

      await controller.startListening({
        onPartialText: (text) => {
          setPartialText(text);
          if (text) {
            const matched = findMatchedKeywords(
              text,
              settingsRef.current.keywords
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
        err instanceof Error ? err.message : 'خطا در شروع شنیدن زنده.'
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

  const handleStopListening = useCallback(async () => {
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
  const autoStartAttemptedRef = useRef(false);
  useEffect(() => {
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
        abortController.signal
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
      })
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
    onProgress: (fraction: number, preview: string) => void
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
      settingsRef.current.decodingMethod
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
            settingsRef.current.keywords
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
    handleUpdateSettings({ fontSize: next });
  };

  const hasContent = segments.length > 0 || partialText.trim().length > 0;

  const statusMeta = isListening
    ? { label: 'زنده', dotColor: theme.success }
    : settings.incognitoMode
      ? { label: 'ناشناس', dotColor: theme.warning }
      : { label: 'آفلاین', dotColor: theme.success };

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: theme.bg }]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style={theme.statusBarStyle} />

      {/* Screen-border flash overlay for Name/Keyword alerts */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.flashOverlay,
          {
            borderColor: theme.flashBorder,
            opacity: flashOpacity,
          },
        ]}
      />

      {/* Minimal shadcn/ui Top Bar — zero heavy boxes */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.brandGroup}>
          <Text
            style={[
              styles.brandTitle,
              { color: theme.fg, fontFamily: FONT_FAMILY.bold },
            ]}
          >
            نوا
          </Text>
          <View style={styles.statusDotGroup}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: statusMeta.dotColor },
              ]}
            />
            <Text
              style={[
                styles.statusDotLabel,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.medium },
              ]}
            >
              {statusMeta.label}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {hasContent ? (
            <ShadButton
              theme={theme}
              variant="ghost"
              size="icon"
              icon="trash-outline"
              iconSize={20}
              onPress={handleClearLive}
              accessibilityLabel="پاک کردن صفحه زیرنویس"
            />
          ) : null}

          <ShadButton
            theme={theme}
            variant="ghost"
            size="icon"
            icon="document-text-outline"
            iconSize={21}
            onPress={() => {
              triggerSelectionHaptic();
              setQuickStyleOpen(false);
              setAudioModalVisible(true);
            }}
            accessibilityLabel="تبدیل ویس و فایل صوتی"
          />

          <ShadButton
            theme={theme}
            variant="ghost"
            size="icon"
            icon="time-outline"
            iconSize={21}
            onPress={() => {
              triggerSelectionHaptic();
              setQuickStyleOpen(false);
              setHistoryModalVisible(true);
            }}
            accessibilityLabel="تاریخچه گفتگوها"
          />

          <ShadButton
            theme={theme}
            variant="ghost"
            size="icon"
            icon="options-outline"
            iconSize={21}
            onPress={() => {
              triggerSelectionHaptic();
              setQuickStyleOpen(false);
              setSettingsModalVisible(true);
            }}
            accessibilityLabel="تنظیمات و دسترس‌پذیری"
          />
        </View>
      </View>

      {/* Whisper-thin live audio indicator (only shown while listening) */}
      <AudioLevelMeter
        isListening={isListening}
        metrics={audioMetrics}
        theme={theme}
        reducedMotion={settings.reducedMotion}
      />

      {/* Keyword Alert Banner */}
      {keywordAlert ? (
        <View
          style={[
            styles.alertBanner,
            { backgroundColor: theme.keywordBg },
          ]}
          accessibilityLiveRegion="assertive"
        >
          <Ionicons name="notifications" size={18} color={theme.keywordFg} />
          <Text
            style={[
              styles.alertBannerText,
              { color: theme.keywordFg, fontFamily: FONT_FAMILY.bold },
            ]}
          >
            کلمه کلیدی شنیده شد: «{keywordAlert.keyword}» ·{' '}
            {formatPersianTime(keywordAlert.timestamp)}
          </Text>
        </View>
      ) : null}

      {/* Runtime Error Banner */}
      {runtimeError ? (
        <Pressable
          onPress={() => setRuntimeError(null)}
          style={[
            styles.errorBanner,
            {
              backgroundColor: theme.destructiveSoft,
              borderColor: theme.destructive,
            },
          ]}
        >
          <Ionicons
            name="alert-circle-outline"
            size={18}
            color={theme.destructive}
          />
          <Text
            style={[
              styles.errorBannerText,
              { color: theme.fg, fontFamily: FONT_FAMILY.medium },
            ]}
          >
            {runtimeError}
          </Text>
          <Ionicons name="close" size={16} color={theme.mutedFg} />
        </Pressable>
      ) : null}

      {/* Model Setup Card (only if not bundled/downloaded) */}
      {!isCheckingModel && !modelReady ? (
        <ModelSetupBanner
          model={activeModelSpec}
          theme={theme}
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
        theme={theme}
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
          style={[
            styles.toast,
            {
              backgroundColor: theme.popover,
              borderColor: theme.border,
            },
          ]}
        >
          <Text
            style={[
              styles.toastText,
              { color: theme.fg, fontFamily: FONT_FAMILY.medium },
            ]}
          >
            {toastMessage}
          </Text>
        </View>
      ) : null}

      {/* Quick Font & Theme Popover (shadcn/ui floating popover above dock) */}
      {quickStyleOpen ? (
        <View
          style={[
            styles.popoverCard,
            {
              backgroundColor: theme.popover,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.popoverRow}>
            <Text
              style={[
                styles.popoverLabel,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.medium },
              ]}
            >
              اندازه متن
            </Text>
            <View style={styles.stepperGroup}>
              <Pressable
                onPress={() => adjustFontSize(-3)}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.secondary,
                    borderColor: theme.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="کوچک‌تر کردن متن"
              >
                <Ionicons name="remove" size={18} color={theme.fg} />
              </Pressable>
              <Text
                style={[
                  styles.stepValue,
                  { color: theme.fg, fontFamily: FONT_FAMILY.semiBold },
                ]}
              >
                {toPersianDigits(settings.fontSize)}
              </Text>
              <Pressable
                onPress={() => adjustFontSize(3)}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.secondary,
                    borderColor: theme.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="بزرگ‌تر کردن متن"
              >
                <Ionicons name="add" size={18} color={theme.fg} />
              </Pressable>
            </View>
          </View>

          <View
            style={[
              styles.popoverDivider,
              { backgroundColor: theme.border },
            ]}
          />

          <View style={styles.popoverRow}>
            <Text
              style={[
                styles.popoverLabel,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.medium },
              ]}
            >
              تم
            </Text>
            <View style={styles.themePillsRow}>
              {THEME_LIST.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      handleUpdateSettings({ theme: t.id });
                    }}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: active
                          ? theme.primary
                          : theme.secondary,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <Text
                      style={{
                        color: active ? theme.primaryFg : theme.fg,
                        fontFamily: active
                          ? FONT_FAMILY.semiBold
                          : FONT_FAMILY.regular,
                        fontSize: 12.5,
                      }}
                    >
                      {t.shortNameFa}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}

      {/* Floating Sculpted Bottom Capsule Dock (shadcn/ui aesthetic) */}
      <View style={styles.dockAnchor} pointerEvents="box-none">
        <View
          style={[
            styles.floatingDock,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Left: Quick Font/Theme Popover Toggle */}
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setQuickStyleOpen((v) => !v);
            }}
            style={({ pressed }) => [
              styles.dockSideBtn,
              quickStyleOpen && { backgroundColor: theme.secondary },
              pressed && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="تنظیم سریع اندازه متن و تم"
          >
            <Text
              style={[
                styles.dockAaText,
                {
                  color: theme.fg,
                  fontFamily: FONT_FAMILY.bold,
                },
              ]}
            >
              آ
            </Text>
            <Text
              style={[
                styles.dockSideLabel,
                {
                  color: theme.fg,
                  fontFamily: FONT_FAMILY.medium,
                },
              ]}
            >
              نمایش
            </Text>
          </Pressable>

          {/* Center: Iconic shadcn/ui Primary Mic CTA */}
          <Pressable
            onPress={isListening ? handleStopListening : handleStartListening}
            disabled={isStartingEngine || (!modelReady && !isListening)}
            style={({ pressed }) => [
              styles.dockPrimaryBtn,
              {
                backgroundColor: isListening
                  ? theme.destructive
                  : modelReady
                    ? theme.primary
                    : theme.muted,
                opacity:
                  isStartingEngine || (!modelReady && !isListening)
                    ? 0.55
                    : pressed
                      ? 0.88
                      : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isListening ? 'توقف شنیدن زنده' : 'شروع شنیدن زنده'
            }
          >
            {isStartingEngine ? (
              <ActivityIndicator size="small" color={theme.primaryFg} />
            ) : (
              <Ionicons
                name={isListening ? 'stop' : 'mic'}
                size={22}
                color={
                  isListening
                    ? theme.destructiveFg
                    : modelReady
                      ? theme.primaryFg
                      : theme.mutedFg
                }
              />
            )}
            <Text
              style={[
                styles.dockPrimaryLabel,
                {
                  color: isListening
                    ? theme.destructiveFg
                    : modelReady
                      ? theme.primaryFg
                      : theme.mutedFg,
                  fontFamily: FONT_FAMILY.semiBold,
                },
              ]}
              numberOfLines={1}
            >
              {isStartingEngine
                ? 'صبر کنید...'
                : isListening
                  ? 'توقف'
                  : 'شروع شنیدن'}
            </Text>
          </Pressable>

          {/* Right: Two-Way Fullscreen Reply Sheet */}
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setQuickStyleOpen(false);
              setReplyInitialText('');
              setReplyModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.dockSideBtn,
              pressed && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="پاسخ نوشتاری و نمایش بزرگ برای طرف مقابل"
          >
            <Ionicons
              name="chatbubble-outline"
              size={20}
              color={theme.fg}
            />
            <Text
              style={[
                styles.dockSideLabel,
                { color: theme.fg, fontFamily: FONT_FAMILY.medium },
              ]}
            >
              پاسخ
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Bottom Sheets / Modals */}
      <ReplyCardModal
        visible={replyModalVisible}
        initialText={replyInitialText}
        quickPhrases={settings.quickPhrases}
        theme={theme}
        onClose={() => setReplyModalVisible(false)}
      />

      <AudioTranscribeModal
        visible={audioModalVisible}
        theme={theme}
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
        theme={theme}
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
        theme={theme}
        modelReady={modelReady}
        modelSource={modelSource}
        onUpdateSettings={handleUpdateSettings}
        onDeleteLocalModel={handleDeleteLocalModel}
        onClose={() => setSettingsModalVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flashOverlay: {
    borderWidth: 6,
    zIndex: 999,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  brandTitle: {
    fontSize: 21,
    letterSpacing: -0.3,
  },
  statusDotGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusDotLabel: {
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 2,
  },
  alertBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  alertBannerText: {
    flex: 1,
    fontSize: 13.5,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  errorBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  toast: {
    position: 'absolute',
    bottom: 102,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    elevation: 5,
  },
  toastText: {
    fontSize: 13,
    writingDirection: 'rtl',
  },
  popoverCard: {
    position: 'absolute',
    bottom: 98,
    left: 20,
    right: 20,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    elevation: 10,
  },
  popoverRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  popoverLabel: {
    fontSize: 13.5,
    writingDirection: 'rtl',
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
  },
  stepperGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 16,
    minWidth: 28,
    textAlign: 'center',
  },
  themePillsRow: {
    flexDirection: 'row-reverse',
    gap: 6,
  },
  themePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  dockAnchor: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 26,
    alignItems: 'center',
  },
  floatingDock: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    gap: 6,
    elevation: 8,
  },
  dockSideBtn: {
    width: 66,
    height: 54,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dockAaText: {
    fontSize: 18,
    lineHeight: 21,
  },
  dockSideLabel: {
    fontSize: 11,
  },
  dockPrimaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: RADIUS.pill,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 18,
  },
  dockPrimaryLabel: {
    fontSize: 16,
    writingDirection: 'rtl',
  },
});
