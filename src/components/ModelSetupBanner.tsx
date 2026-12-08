import { CloudDownload, Download, X } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { ModelDownloadProgress } from '@/asr/modelManager';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/theme-context';
import type { AsrModelSpec } from '@/types';
import { formatBytesFa, toPersianDigits } from '@/utils/persian';

interface Props {
  model: AsrModelSpec;
  isDownloading: boolean;
  progress: ModelDownloadProgress | null;
  errorMessage: string | null;
  onStartDownload: () => void;
  onCancelDownload: () => void;
}

export const ModelSetupBanner: React.FC<Props> = ({
  model,
  isDownloading,
  progress,
  errorMessage,
  onStartDownload,
  onCancelDownload,
}) => {
  const colors = useThemeColors();
  const fraction = progress ? progress.fraction : 0;
  const percent = Math.round(fraction * 100);

  return (
    <Card className="mx-5 mb-3 gap-3">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
          <CloudDownload size={20} color={colors.foreground} strokeWidth={1.85} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="title" className="text-base">
            دریافت یک‌باره مدل گفتار آفلاین
          </Text>
          <Text variant="caption">
            {model.shortNameFa} · {model.approxSizeLabelFa}
          </Text>
        </View>
      </View>

      <Text variant="muted" className="text-sm">
        این مدل فقط یک بار روی حافظه گوشی ذخیره می‌شود و پس از آن کاملاً بدون
        اینترنت کار می‌کند.
      </Text>

      {errorMessage ? (
        <View className="rounded-lg bg-destructive/15 px-3 py-2">
          <Text className="text-xs font-medium text-destructive">
            {errorMessage}
          </Text>
        </View>
      ) : null}

      {isDownloading ? (
        <View className="gap-3">
          <Progress value={fraction} />
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold">
              {toPersianDigits(percent)}٪
            </Text>
            <Text variant="caption">
              {progress
                ? `${formatBytesFa(progress.downloadedBytes)} از ${formatBytesFa(progress.totalBytes)}`
                : 'در حال اتصال...'}
            </Text>
          </View>
          <Button variant="outline" onPress={onCancelDownload}>
            <ActivityIndicator size="small" color={colors.foreground} />
            <Text>لغو دانلود</Text>
            <X size={16} color={colors.foreground} />
          </Button>
        </View>
      ) : (
        <Button onPress={onStartDownload}>
          <Download size={18} color={colors.primaryForeground} strokeWidth={2} />
          <Text>دانلود مدل ({model.approxSizeLabelFa})</Text>
        </Button>
      )}
    </Card>
  );
};
