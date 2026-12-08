import { ArrowDown, Bookmark, Mic, Radio } from 'lucide-react-native';
import * as React from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
} from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { CONTENT, LINE_SPACING_MULTIPLIER } from '@/lib/theme';
import { useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import type { CaptionSegment, LineSpacingPreset } from '@/types';
import { formatPersianTime, splitTextByKeywords } from '@/utils/persian';

interface Props {
  segments: CaptionSegment[];
  partialText: string;
  isListening: boolean;
  fontSize: number;
  lineSpacing: LineSpacingPreset;
  keywords: string[];
  reducedMotion: boolean;
  onToggleBookmark: (segmentId: string) => void;
  onCopySegment: (text: string) => void;
}

export const CaptionView: React.FC<Props> = ({
  segments,
  partialText,
  isListening,
  fontSize,
  lineSpacing,
  keywords,
  reducedMotion,
  onToggleBookmark,
  onCopySegment,
}) => {
  const colors = useThemeColors();
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [autoScroll, setAutoScroll] = React.useState(true);

  const lineHeight = Math.round(fontSize * LINE_SPACING_MULTIPLIER[lineSpacing]);

  React.useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollToEnd({ animated: !reducedMotion });
    }
  }, [segments.length, partialText, autoScroll, reducedMotion]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height);
    const nearBottom = distanceFromBottom < 80;
    if (nearBottom && !autoScroll) {
      setAutoScroll(true);
    } else if (!nearBottom && autoScroll) {
      setAutoScroll(false);
    }
  };

  const jumpToLive = () => {
    setAutoScroll(true);
    scrollRef.current?.scrollToEnd({ animated: !reducedMotion });
  };

  const renderHighlightedText = (text: string, isTentative: boolean) => {
    const parts = splitTextByKeywords(text, keywords);
    return (
      <RNText
        selectable
        style={{
          width: '100%',
          fontFamily: 'IRANYekanX',
          fontWeight: isTentative ? '400' : '500',
          fontSize,
          lineHeight,
          color: isTentative ? colors.tentativeForeground : colors.foreground,
          textAlign: 'left',
        }}
      >
        {parts.map((part, idx) =>
          part.isKeyword ? (
            <RNText
              key={idx}
              style={{
                backgroundColor: colors.keywordBg,
                color: colors.keywordFg,
                fontFamily: 'IRANYekanX',
                fontWeight: '700',
              }}
            >
              {` ${part.text} `}
            </RNText>
          ) : (
            <React.Fragment key={idx}>{part.text}</React.Fragment>
          ),
        )}
        {isTentative ? (
          <RNText style={{ color: colors.primary }}> ▍</RNText>
        ) : null}
      </RNText>
    );
  };

  const isEmpty = segments.length === 0 && partialText.trim().length === 0;

  return (
    <View className="relative flex-1">
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName={cn(
          'px-5 pb-10 pt-3',
          isEmpty ? 'flex-grow justify-center' : 'gap-2',
        )}
        onScroll={handleScroll}
        scrollEventThrottle={60}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className={CONTENT}>
          {isEmpty ? (
            <EmptyState
              ghost="captions"
              icon={isListening ? Radio : Mic}
              activeIconTone={isListening ? 'success' : 'default'}
              title={isListening ? 'در حال شنیدن...' : 'آماده برای زیرنویس زنده'}
              description={
                isListening
                  ? 'گفتار اطراف به‌صورت زنده و کاملاً آفلاین اینجا نوشته می‌شود.'
                  : 'دکمه پایین را لمس کنید تا صحبت‌های اطراف بدون نیاز به اینترنت روی صفحه نمایش داده شود.'
              }
            />
          ) : (
            <View className="gap-1.5">
              {segments.map((seg, index) => (
                <View key={seg.id}>
                  {seg.isNewTurn && index > 0 ? (
                    <View className="mb-2 mt-4 flex-row items-center gap-3">
                      <View className="h-px flex-1 bg-border" />
                      <Text variant="caption">
                        {formatPersianTime(seg.timestamp)}
                      </Text>
                      <View className="h-px flex-1 bg-border" />
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => onToggleBookmark(seg.id)}
                    onLongPress={() => onCopySegment(seg.text)}
                    style={
                      seg.bookmarked
                        ? {
                            backgroundColor: colors.bookmarkBg,
                            borderColor: colors.border,
                          }
                        : undefined
                    }
                    className={cn(
                      'gap-1.5 rounded-xl px-3.5 py-2.5 active:opacity-75',
                      seg.bookmarked && 'border',
                    )}
                    accessibilityRole="button"
                    accessibilityLabel={`${seg.text} — لمس برای نشان‌گذاری، نگه داشتن برای کپی`}
                  >
                    {seg.bookmarked ? (
                      <View className="flex-row items-center gap-1.5">
                        <Bookmark
                          size={12}
                          color={colors.bookmarkAccent}
                          fill={colors.bookmarkAccent}
                        />
                        <Text variant="caption" className="font-medium">
                          نشان‌شده · {formatPersianTime(seg.timestamp)}
                        </Text>
                      </View>
                    ) : null}

                    {renderHighlightedText(seg.text, false)}
                  </Pressable>
                </View>
              ))}

              {partialText.trim().length > 0 ? (
                <View className="px-3.5 py-2">
                  {renderHighlightedText(partialText.trim(), true)}
                </View>
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>

      {!autoScroll && !isEmpty ? (
        <View className="absolute bottom-4 self-center">
          <Button
            size="sm"
            onPress={jumpToLive}
            className="rounded-full px-4 shadow-sm"
          >
            <ArrowDown
              size={15}
              color={colors.primaryForeground}
              strokeWidth={2.2}
            />
            <Text>بازگشت به زنده</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
};
