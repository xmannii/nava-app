import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ModelDownloadProgress } from '../asr/modelManager';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY } from '../theme/themes';
import type { AsrModelSpec } from '../types';
import { formatBytesFa, toPersianDigits } from '../utils/persian';
import { ShadButton, ShadCard } from './ui/Primitives';

interface Props {
  model: AsrModelSpec;
  theme: AppTheme;
  isDownloading: boolean;
  progress: ModelDownloadProgress | null;
  errorMessage: string | null;
  onStartDownload: () => void;
  onCancelDownload: () => void;
}

export const ModelSetupBanner: React.FC<Props> = ({
  model,
  theme,
  isDownloading,
  progress,
  errorMessage,
  onStartDownload,
  onCancelDownload,
}) => {
  const percent = progress ? Math.round(progress.fraction * 100) : 0;

  return (
    <ShadCard theme={theme} style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="cloud-download-outline" size={20} color={theme.fg} />
        <Text
          style={[
            styles.title,
            { color: theme.fg, fontFamily: FONT_FAMILY.semiBold },
          ]}
        >
          دریافت یک‌باره مدل گفتار آفلاین
        </Text>
      </View>

      <Text
        style={[
          styles.desc,
          { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
        ]}
      >
        مدل «{model.shortNameFa}» ({model.approxSizeLabelFa}) فقط یک بار روی
        حافظه گوشی ذخیره می‌شود و پس از آن کاملاً بدون اینترنت کار می‌کند.
      </Text>

      {errorMessage ? (
        <Text
          style={[
            styles.errorText,
            { color: theme.destructive, fontFamily: FONT_FAMILY.medium },
          ]}
        >
          {errorMessage}
        </Text>
      ) : null}

      {isDownloading ? (
        <View style={styles.progressWrap}>
          <View style={[styles.track, { backgroundColor: theme.muted }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: theme.primary,
                  width: `${Math.max(4, percent)}%`,
                },
              ]}
            />
          </View>
          <View style={styles.progressMeta}>
            <Text
              style={[
                styles.percentText,
                { color: theme.fg, fontFamily: FONT_FAMILY.semiBold },
              ]}
            >
              {toPersianDigits(percent)}٪
            </Text>
            <Text
              style={[
                styles.bytesText,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
              ]}
            >
              {progress
                ? `${formatBytesFa(progress.downloadedBytes)} از ${formatBytesFa(progress.totalBytes)}`
                : 'در حال اتصال...'}
            </Text>
          </View>
          <ShadButton
            theme={theme}
            variant="outline"
            label="لغو دانلود"
            loading
            onPress={onCancelDownload}
            fullWidth
          />
        </View>
      ) : (
        <ShadButton
          theme={theme}
          variant="default"
          icon="download-outline"
          label={`دانلود مدل (${model.approxSizeLabelFa})`}
          onPress={onStartDownload}
          fullWidth
        />
      )}
    </ShadCard>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 15.5,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  progressWrap: {
    gap: 10,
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
  progressMeta: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  percentText: {
    fontSize: 13.5,
  },
  bytesText: {
    fontSize: 12.5,
    writingDirection: 'rtl',
  },
});
