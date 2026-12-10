import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import {
  AudioLines,
  Check,
  Copy,
  FileAudio,
  Share2,
} from 'lucide-react-native';
import * as React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Share,
  Text as RNText,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScreenHeader } from '@/components/ui/screen-header';
import { FullSheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { CONTENT } from '@/lib/theme';
import { useSafePadding, useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import type { SharedAudioIntent } from '@/types';
import { triggerActionHaptic, triggerSuccessHaptic } from '@/utils/haptics';
import { toPersianDigits } from '@/utils/persian';

interface Props {
  visible: boolean;
  fontSize: number;
  modelReady: boolean;
  pendingSharedAudio: SharedAudioIntent | null;
  onTranscribeFile: (
    uri: string,
    fileName: string,
    onProgress: (fraction: number, preview: string) => void,
  ) => Promise<string[]>;
  onConsumeSharedAudio: () => void;
  onClose: () => void;
}

export const AudioTranscribeModal: React.FC<Props> = ({
  visible,
  fontSize,
  modelReady,
  pendingSharedAudio,
  onTranscribeFile,
  onConsumeSharedAudio,
  onClose,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();
  const [fileName, setFileName] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [transcript, setTranscript] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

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
          : 'گفتار قابل تشخیصی در این فایل صوتی پیدا نشد.',
      );
      setProgress(1);
      triggerSuccessHaptic();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'خطا در تبدیل فایل صوتی به متن.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  React.useEffect(() => {
    if (visible && pendingSharedAudio && modelReady && !isProcessing) {
      const shared = pendingSharedAudio;
      onConsumeSharedAudio();
      void runTranscription(
        shared.uri,
        shared.fileName || 'پیام صوتی اشتراک‌گذاری‌شده',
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
        err instanceof Error ? err.message : 'انتخاب فایل با خطا مواجه شد.',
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
    <FullSheet open={visible} onClose={onClose}>
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <ScreenHeader
          title="تبدیل ویس به متن"
          subtitle="آفلاین · پشتیبانی از پیام‌های صوتی تلگرام و واتساپ"
          onBack={onClose}
        />

        <View className={cn('flex-1 gap-3 px-5 pb-4 pt-1', CONTENT)}>
          <View className="flex-row items-start gap-3 rounded-xl bg-surface-2 p-3.5">
            <View className="mt-0.5 h-8 w-8 items-center justify-center rounded-full bg-card">
              <Share2 size={15} color={colors.foreground} strokeWidth={1.85} />
            </View>
            <Text variant="muted" className="flex-1 text-xs leading-5">
              در تلگرام یا واتساپ روی ویس بزنید و «اشتراک‌گذاری ← نوا» را انتخاب
              کنید تا مستقیم و آفلاین اینجا تبدیل شود.
            </Text>
          </View>

          <Button
            size="lg"
            disabled={isProcessing}
            onPress={handlePickAudio}
          >
            <FileAudio
              size={20}
              color={colors.primaryForeground}
              strokeWidth={2}
            />
            <Text>انتخاب فایل صوتی یا ویس</Text>
          </Button>

          {fileName ? (
            <Badge className="max-w-full py-1">
              <AudioLines size={13} color={colors.foreground} strokeWidth={2} />
              <Text className="shrink text-xs" numberOfLines={1}>
                {fileName}
              </Text>
            </Badge>
          ) : null}

          {isProcessing ? (
            <Card className="gap-3">
              <View className="flex-row items-center gap-2.5">
                <ActivityIndicator size="small" color={colors.primary} />
                <Text className="flex-1 text-sm font-semibold">
                  در حال پردازش آفلاین (
                  {toPersianDigits(Math.round(progress * 100))}٪)
                </Text>
              </View>
              <Progress value={progress} />
            </Card>
          ) : null}

          {errorMessage ? (
            <View className="rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3">
              <Text className="text-sm font-medium text-destructive">
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <ScrollView
            className="flex-1 rounded-xl border border-border bg-card"
            contentContainerClassName="flex-grow p-4"
            showsVerticalScrollIndicator={false}
          >
            {transcript ? (
              <RNText
                selectable
                style={{
                  width: '100%',
                  fontFamily: 'IRANYekanX',
                  fontWeight: '400',
                  fontSize: displaySize,
                  lineHeight: Math.round(displaySize * 1.65),
                  color: colors.foreground,
                  textAlign: 'left',
                }}
              >
                {transcript}
              </RNText>
            ) : (
              <View className="flex-1 items-center justify-center py-12">
                <Text variant="muted" className="w-full text-center">
                  متن فایل صوتی شما اینجا نمایش داده می‌شود.
                </Text>
              </View>
            )}
          </ScrollView>

          {transcript && !isProcessing ? (
            <View className="flex-row gap-2.5">
              <Button className="flex-1" onPress={handleCopy}>
                {copied ? (
                  <Check
                    size={18}
                    color={colors.primaryForeground}
                    strokeWidth={2.2}
                  />
                ) : (
                  <Copy
                    size={17}
                    color={colors.primaryForeground}
                    strokeWidth={2}
                  />
                )}
                <Text>{copied ? 'کپی شد' : 'کپی متن'}</Text>
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onPress={handleShareText}
              >
                <Share2 size={17} color={colors.foreground} strokeWidth={1.85} />
                <Text>ارسال متن</Text>
              </Button>
            </View>
          ) : null}
        </View>
      </View>
    </FullSheet>
  );
};
