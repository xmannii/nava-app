import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY, LINE_SPACING_MULTIPLIER, RADIUS } from '../theme/themes';
import type { CaptionSegment, LineSpacingPreset } from '../types';
import { formatPersianTime, splitTextByKeywords } from '../utils/persian';
import { ShadButton } from './ui/Primitives';

interface Props {
  segments: CaptionSegment[];
  partialText: string;
  isListening: boolean;
  theme: AppTheme;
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
  theme,
  fontSize,
  lineSpacing,
  keywords,
  reducedMotion,
  onToggleBookmark,
  onCopySegment,
}) => {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const lineHeight = Math.round(fontSize * LINE_SPACING_MULTIPLIER[lineSpacing]);

  useEffect(() => {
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
      <Text
        style={[
          styles.captionText,
          {
            fontSize,
            lineHeight,
            color: isTentative ? theme.fgTentative : theme.fg,
            fontFamily: isTentative ? FONT_FAMILY.regular : FONT_FAMILY.medium,
          },
        ]}
        selectable
      >
        {parts.map((part, idx) =>
          part.isKeyword ? (
            <Text
              key={idx}
              style={{
                backgroundColor: theme.keywordBg,
                color: theme.keywordFg,
                fontFamily: FONT_FAMILY.bold,
              }}
            >
              {` ${part.text} `}
            </Text>
          ) : (
            <React.Fragment key={idx}>{part.text}</React.Fragment>
          )
        )}
        {isTentative ? (
          <Text style={{ color: theme.mutedFg }}> ▍</Text>
        ) : null}
      </Text>
    );
  };

  const isEmpty = segments.length === 0 && partialText.trim().length === 0;

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isEmpty && styles.emptyScrollContent,
        ]}
        onScroll={handleScroll}
        scrollEventThrottle={60}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isEmpty ? (
          <View style={styles.emptyBox}>
            <View
              style={[
                styles.emptyMark,
                {
                  backgroundColor: theme.secondary,
                  borderColor: theme.border,
                },
              ]}
            >
              <Ionicons
                name={isListening ? 'radio-outline' : 'mic-outline'}
                size={28}
                color={isListening ? theme.success : theme.fg}
              />
            </View>
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.fg, fontFamily: FONT_FAMILY.semiBold },
              ]}
            >
              {isListening ? 'در حال شنیدن...' : 'آماده برای زیرنویس زنده'}
            </Text>
            <Text
              style={[
                styles.emptySubtitle,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
              ]}
            >
              {isListening
                ? 'گفتار اطراف به‌صورت زنده و کاملاً آفلاین اینجا نوشته می‌شود.'
                : 'دکمه پایین را لمس کنید تا صحبت‌های اطراف بدون نیاز به اینترنت روی صفحه نمایش داده شود.'}
            </Text>
          </View>
        ) : (
          <>
            {segments.map((seg, index) => (
              <View key={seg.id}>
                {seg.isNewTurn && index > 0 ? (
                  <View style={styles.turnDividerWrap}>
                    <View
                      style={[
                        styles.turnDividerLine,
                        { backgroundColor: theme.border },
                      ]}
                    />
                    <Text
                      style={[
                        styles.turnTime,
                        {
                          color: theme.mutedFg,
                          fontFamily: FONT_FAMILY.regular,
                        },
                      ]}
                    >
                      {formatPersianTime(seg.timestamp)}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => onToggleBookmark(seg.id)}
                  onLongPress={() => onCopySegment(seg.text)}
                  style={({ pressed }) => [
                    styles.segmentRow,
                    seg.bookmarked && {
                      backgroundColor: theme.bookmarkBg,
                      borderRightColor: theme.bookmarkAccent,
                      borderRightWidth: 3,
                    },
                    pressed && { opacity: 0.78 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${seg.text} — لمس برای نشان‌گذاری، نگه داشتن برای کپی`}
                >
                  {seg.bookmarked ? (
                    <View style={styles.bookmarkMeta}>
                      <Ionicons
                        name="bookmark"
                        size={12}
                        color={theme.bookmarkAccent}
                      />
                      <Text
                        style={[
                          styles.bookmarkMetaText,
                          {
                            color: theme.mutedFg,
                            fontFamily: FONT_FAMILY.medium,
                          },
                        ]}
                      >
                        نشان‌شده · {formatPersianTime(seg.timestamp)}
                      </Text>
                    </View>
                  ) : null}

                  {renderHighlightedText(seg.text, false)}
                </Pressable>
              </View>
            ))}

            {partialText.trim().length > 0 ? (
              <View style={styles.partialRow}>
                {renderHighlightedText(partialText.trim(), true)}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {!autoScroll && !isEmpty ? (
        <View style={styles.jumpWrap}>
          <ShadButton
            theme={theme}
            variant="default"
            size="sm"
            icon="arrow-down"
            label="بازگشت به زنده"
            onPress={jumpToLive}
            style={styles.jumpBtn}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    position: 'relative',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 130, // leaves room for the floating bottom dock
    gap: 6,
  },
  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: 140,
  },
  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyMark: {
    width: 58,
    height: 58,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    width: '100%',
    fontSize: 20,
    lineHeight: 32,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  emptySubtitle: {
    width: '100%',
    fontSize: 14.5,
    lineHeight: 25,
    textAlign: 'center',
    writingDirection: 'rtl',
    maxWidth: 300,
  },
  turnDividerWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 6,
  },
  turnDividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  turnTime: {
    fontSize: 11.5,
  },
  segmentRow: {
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 4,
  },
  bookmarkMeta: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  bookmarkMetaText: {
    fontSize: 11.5,
    writingDirection: 'rtl',
  },
  captionText: {
    width: '100%',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  partialRow: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  jumpWrap: {
    position: 'absolute',
    bottom: 108,
    alignSelf: 'center',
  },
  jumpBtn: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    elevation: 4,
  },
});
