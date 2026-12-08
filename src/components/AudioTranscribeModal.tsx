import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY, RADIUS } from '../theme/themes';
import type { SharedAudioIntent } from '../types';
import { triggerActionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { toPersianDigits } from '../utils/persian';
import {
  ShadButton,
  ShadCard,
  ShadSheetHeader,
} from './ui/Primitives';

interface Props {
  visible: boolean;
  theme: AppTheme;
  fontSize: number;
  modelReady: boolean;
  pendingSharedAudio: SharedAudioIntent | null;
  onTranscribeFile: (
    uri: string,
    fileName: string,
    onProgress: (fraction: number, preview: string) => void
  ) => Promise<string[]>;
  onConsumeSharedAudio: () => void;
  onClose: () => void;
}

export const AudioTranscribeModal: React.FC<Props> = ({
  visible,
  theme,
  fontSize,
  modelReady,
  pendingSharedAudio,
  onTranscribeFile,
  onConsumeSharedAudio,
  onClose,
}) => {
  const [fileName, setFileName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const runTranscription = async (uri: string, name: string) => {
    setFileName(name);
    setErrorMessage(null);
    setTranscript('');
    setProgress(0);
    setIsProcessing(true);
    setCopied(false);

    try {
      const utterances = await onTranscribeFile(uri, name, (frac, preview) => {
        setProgress(frac);
        setTranscript(preview);
      });
      const fullText = utterances.join('\n\n').trim();
      setTranscript(
        fullText.length > 0
          ? fullText
          : 'گفتار قابل تشخیصی در این فایل صوتی پیدا نشد.'
      );
      setProgress(1);
      triggerSuccessHaptic();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'خطا در تبدیل فایل صوتی به متن.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (visible && pendingSharedAudio && modelReady && !isProcessing) {
      const shared = pendingSharedAudio;
      onConsumeSharedAudio();
      void runTranscription(
        shared.uri,
        shared.fileName || 'پیام صوتی اشتراک‌گذاری‌شده'
      );
    }
  }, [visible, pendingSharedAudio, modelReady]);

  const handlePickAudio = async () => {
    if (!modelReady) {
      setErrorMessage('ابتدا مدل آفلاین فارسی را در صفحه اصلی نصب کنید.');
      return;
    }
    triggerActionHaptic();
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'application/ogg'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets || picked.assets.length === 0) {
        return;
      }
      const asset = picked.assets[0]!;
      await runTranscription(asset.uri, asset.name || 'فایل صوتی');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'انتخاب فایل با خطا مواجه شد.'
      );
    }
  };

  const handleCopy = async () => {
    if (!transcript.trim()) return;
    await Clipboard.setStringAsync(transcript.trim());
    triggerSuccessHaptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareText = async () => {
    if (!transcript.trim()) return;
    triggerActionHaptic();
    await Share.share({ message: transcript.trim() });
  };

  const displaySize = Math.min(30, Math.max(17, fontSize - 6));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <ShadSheetHeader
          theme={theme}
          title="تبدیل ویس به متن"
          subtitle="آفلاین · پشتیبانی از پیام‌های صوتی تلگرام و واتساپ"
          onClose={onClose}
        />

        <View style={styles.body}>
          <ShadCard theme={theme} style={styles.tipCard}>
            <View style={styles.tipRow}>
              <Ionicons
                name="share-social-outline"
                size={18}
                color={theme.fg}
              />
              <Text
                style={[
                  styles.tipText,
                  { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                ]}
              >
                در تلگرام یا واتساپ روی ویس بزنید و «اشتراک‌گذاری ← نوا» را
                انتخاب کنید تا مستقیم اینجا تبدیل شود.
              </Text>
            </View>
          </ShadCard>

          <ShadButton
            theme={theme}
            variant="default"
            size="lg"
            icon="document-attach-outline"
            label="انتخاب فایل صوتی یا ویس"
            disabled={isProcessing}
            onPress={handlePickAudio}
            fullWidth
            style={styles.pickBtn}
          />

          {fileName ? (
            <View style={styles.fileRow}>
              <Ionicons
                name="musical-note-outline"
                size={16}
                color={theme.mutedFg}
              />
              <Text
                style={[
                  styles.fileName,
                  { color: theme.fg, fontFamily: FONT_FAMILY.medium },
                ]}
                numberOfLines={1}
              >
                {fileName}
              </Text>
            </View>
          ) : null}

          {isProcessing ? (
            <ShadCard theme={theme}>
              <View style={styles.progressHeader}>
                <ActivityIndicator size="small" color={theme.fg} />
                <Text
                  style={[
                    styles.progressTitle,
                    { color: theme.fg, fontFamily: FONT_FAMILY.semiBold },
                  ]}
                >
                  در حال پردازش آفلاین (
                  {toPersianDigits(Math.round(progress * 100))}٪)
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: theme.muted }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: theme.primary,
                      width: `${Math.max(5, Math.round(progress * 100))}%`,
                    },
                  ]}
                />
              </View>
            </ShadCard>
          ) : null}

          {errorMessage ? (
            <View
              style={[
                styles.errorBox,
                {
                  borderColor: theme.destructive,
                  backgroundColor: theme.destructiveSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.errorText,
                  { color: theme.fg, fontFamily: FONT_FAMILY.medium },
                ]}
              >
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <ScrollView
            style={[
              styles.resultBox,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
            contentContainerStyle={styles.resultContent}
          >
            {transcript ? (
              <Text
                selectable
                style={[
                  styles.resultText,
                  {
                    color: theme.fg,
                    fontSize: displaySize,
                    lineHeight: Math.round(displaySize * 1.65),
                    fontFamily: FONT_FAMILY.regular,
                  },
                ]}
              >
                {transcript}
              </Text>
            ) : (
              <Text
                style={[
                  styles.emptyResult,
                  { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                ]}
              >
                متن فایل صوتی شما اینجا نمایش داده می‌شود.
              </Text>
            )}
          </ScrollView>

          {transcript && !isProcessing ? (
            <View style={styles.footerActions}>
              <ShadButton
                theme={theme}
                variant="default"
                icon={copied ? 'checkmark' : 'copy-outline'}
                label={copied ? 'کپی شد' : 'کپی متن'}
                onPress={handleCopy}
                style={styles.flex}
              />
              <ShadButton
                theme={theme}
                variant="outline"
                icon="share-outline"
                label="ارسال متن"
                onPress={handleShareText}
                style={styles.flex}
              />
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  body: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  tipCard: {
    padding: 12,
  },
  tipRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    gap: 10,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  pickBtn: {
    borderRadius: RADIUS.md,
  },
  fileRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  fileName: {
    flex: 1,
    fontSize: 13.5,
    textAlign: 'right',
  },
  progressHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  progressTitle: {
    fontSize: 14,
    writingDirection: 'rtl',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  errorBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
  },
  errorText: {
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  resultBox: {
    flex: 1,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  resultContent: {
    padding: 16,
    flexGrow: 1,
  },
  resultText: {
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  emptyResult: {
    width: '100%',
    fontSize: 14,
    lineHeight: 24,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: 48,
  },
  footerActions: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
});
