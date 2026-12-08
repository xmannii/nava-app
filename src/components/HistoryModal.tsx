import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY, RADIUS } from '../theme/themes';
import type { SavedSession } from '../types';
import {
  triggerActionHaptic,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics';
import {
  formatPersianDateTime,
  formatPersianTime,
  normalizePersian,
  toPersianDigits,
} from '../utils/persian';
import {
  ShadButton,
  ShadCard,
  ShadInput,
  ShadSheetHeader,
} from './ui/Primitives';

interface Props {
  visible: boolean;
  sessions: SavedSession[];
  theme: AppTheme;
  onDeleteSession: (sessionId: string) => void;
  onClearAllHistory: () => void;
  onClose: () => void;
}

export const HistoryModal: React.FC<Props> = ({
  visible,
  sessions,
  theme,
  onDeleteSession,
  onClearAllHistory,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [selectedSession, setSelectedSession] = useState<SavedSession | null>(
    null
  );

  const filteredSessions = useMemo(() => {
    const normQuery = normalizePersian(query);
    return sessions.filter((session) => {
      if (onlyBookmarked && !session.segments.some((seg) => seg.bookmarked)) {
        return false;
      }
      if (!normQuery) return true;
      const inTitle = normalizePersian(session.title).includes(normQuery);
      const inBody = session.segments.some((seg) =>
        normalizePersian(seg.text).includes(normQuery)
      );
      return inTitle || inBody;
    });
  }, [sessions, query, onlyBookmarked]);

  const formatSessionAsText = (session: SavedSession): string =>
    session.segments
      .map((s) => `[${formatPersianTime(s.timestamp)}] ${s.text}`)
      .join('\n');

  const handleCopySession = async (session: SavedSession) => {
    await Clipboard.setStringAsync(formatSessionAsText(session));
    triggerSuccessHaptic();
    Alert.alert('کپی شد', 'متن گفتگو در حافظه گوشی کپی شد.');
  };

  const handleShareSession = async (session: SavedSession) => {
    triggerActionHaptic();
    await Share.share({ message: formatSessionAsText(session) });
  };

  const confirmClearAll = () => {
    Alert.alert(
      'پاک کردن کل تاریخچه',
      'همه گفتگوهای ذخیره‌شده روی گوشی برای همیشه حذف می‌شوند.',
      [
        { text: 'انصراف', style: 'cancel' },
        {
          text: 'حذف همه',
          style: 'destructive',
          onPress: () => {
            onClearAllHistory();
            setSelectedSession(null);
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <ShadSheetHeader
          theme={theme}
          title={selectedSession ? 'متن گفتگو' : 'تاریخچه آفلاین'}
          subtitle={
            selectedSession
              ? formatPersianDateTime(selectedSession.updatedAt)
              : 'فقط روی حافظه گوشی شما ذخیره می‌شود'
          }
          onClose={() => {
            if (selectedSession) {
              setSelectedSession(null);
            } else {
              onClose();
            }
          }}
          leftAction={
            !selectedSession && sessions.length > 0 ? (
              <ShadButton
                theme={theme}
                variant="ghost"
                size="icon"
                icon="trash-outline"
                iconSize={20}
                onPress={confirmClearAll}
                accessibilityLabel="پاک کردن کل تاریخچه"
              />
            ) : undefined
          }
        />

        {selectedSession ? (
          <View style={styles.detailWrap}>
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.detailScrollContent}
            >
              {selectedSession.segments.map((seg) => (
                <View
                  key={seg.id}
                  style={[
                    styles.detailLine,
                    {
                      backgroundColor: seg.bookmarked
                        ? theme.bookmarkBg
                        : theme.card,
                      borderColor: seg.bookmarked
                        ? theme.bookmarkAccent
                        : theme.border,
                    },
                  ]}
                >
                  <View style={styles.lineHeader}>
                    <Text
                      style={[
                        styles.lineTime,
                        { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                      ]}
                    >
                      {formatPersianTime(seg.timestamp)}
                    </Text>
                    {seg.bookmarked ? (
                      <Ionicons
                        name="bookmark"
                        size={14}
                        color={theme.bookmarkAccent}
                      />
                    ) : null}
                  </View>
                  <Text
                    selectable
                    style={[
                      styles.lineText,
                      { color: theme.fg, fontFamily: FONT_FAMILY.regular },
                    ]}
                  >
                    {seg.text}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.detailFooter}>
              <ShadButton
                theme={theme}
                variant="default"
                icon="copy-outline"
                label="کپی کل متن"
                onPress={() => handleCopySession(selectedSession)}
                style={styles.flex}
              />
              <ShadButton
                theme={theme}
                variant="outline"
                icon="share-outline"
                label="اشتراک‌گذاری"
                onPress={() => handleShareSession(selectedSession)}
                style={styles.flex}
              />
            </View>
          </View>
        ) : (
          <View style={styles.flex}>
            <View style={styles.searchSection}>
              <ShadInput
                theme={theme}
                value={query}
                onChangeText={setQuery}
                placeholder="جستجو در گفتگوها..."
                rightSlot={
                  <Ionicons name="search" size={18} color={theme.mutedFg} />
                }
              />

              {/* Segmented Tabs (shadcn/ui Tabs aesthetic) */}
              <View
                style={[
                  styles.segmentedTrack,
                  { backgroundColor: theme.secondary, borderColor: theme.border },
                ]}
              >
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setOnlyBookmarked(false);
                  }}
                  style={[
                    styles.segmentedTab,
                    !onlyBookmarked && {
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      borderWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: !onlyBookmarked ? theme.fg : theme.mutedFg,
                      fontFamily: !onlyBookmarked
                        ? FONT_FAMILY.semiBold
                        : FONT_FAMILY.regular,
                      fontSize: 13.5,
                    }}
                  >
                    همه ({toPersianDigits(sessions.length)})
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    setOnlyBookmarked(true);
                  }}
                  style={[
                    styles.segmentedTab,
                    onlyBookmarked && {
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      borderWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Ionicons
                    name="bookmark"
                    size={13}
                    color={onlyBookmarked ? theme.fg : theme.mutedFg}
                  />
                  <Text
                    style={{
                      color: onlyBookmarked ? theme.fg : theme.mutedFg,
                      fontFamily: onlyBookmarked
                        ? FONT_FAMILY.semiBold
                        : FONT_FAMILY.regular,
                      fontSize: 13.5,
                    }}
                  >
                    نشان‌شده‌ها
                  </Text>
                </Pressable>
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.sessionsContent}>
              {filteredSessions.length === 0 ? (
                <Text
                  style={[
                    styles.emptyText,
                    { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                  ]}
                >
                  {sessions.length === 0
                    ? 'هنوز گفتگویی ذخیره نشده است.'
                    : 'موردی با این جستجو پیدا نشد.'}
                </Text>
              ) : (
                filteredSessions.map((session) => {
                  const preview = session.segments
                    .map((s) => s.text)
                    .join(' ')
                    .slice(0, 110);
                  const bookmarkedCount = session.segments.filter(
                    (s) => s.bookmarked
                  ).length;

                  return (
                    <Pressable
                      key={session.id}
                      onPress={() => {
                        triggerSelectionHaptic();
                        setSelectedSession(session);
                      }}
                      style={({ pressed }) => ({
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <ShadCard theme={theme} style={styles.sessionCard}>
                        <View style={styles.sessionTop}>
                          <View style={styles.sessionTitleWrap}>
                            <Ionicons
                              name={
                                session.source === 'audio-file'
                                  ? 'musical-note-outline'
                                  : 'chatbubble-outline'
                              }
                              size={16}
                              color={theme.mutedFg}
                            />
                            <Text
                              style={[
                                styles.sessionTitle,
                                {
                                  color: theme.fg,
                                  fontFamily: FONT_FAMILY.semiBold,
                                },
                              ]}
                              numberOfLines={1}
                            >
                              {session.title}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => onDeleteSession(session.id)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel="حذف این گفتگو"
                          >
                            <Ionicons
                              name="trash-outline"
                              size={17}
                              color={theme.mutedFg}
                            />
                          </Pressable>
                        </View>

                        <Text
                          style={[
                            styles.sessionPreview,
                            {
                              color: theme.mutedFg,
                              fontFamily: FONT_FAMILY.regular,
                            },
                          ]}
                          numberOfLines={2}
                        >
                          {preview}
                        </Text>

                        <View style={styles.sessionFooter}>
                          <Text
                            style={[
                              styles.sessionDate,
                              {
                                color: theme.mutedFg,
                                fontFamily: FONT_FAMILY.regular,
                              },
                            ]}
                          >
                            {formatPersianDateTime(session.updatedAt)}
                          </Text>
                          {bookmarkedCount > 0 ? (
                            <View style={styles.bmBadge}>
                              <Ionicons
                                name="bookmark"
                                size={12}
                                color={theme.fg}
                              />
                              <Text
                                style={[
                                  styles.bmBadgeText,
                                  {
                                    color: theme.fg,
                                    fontFamily: FONT_FAMILY.medium,
                                  },
                                ]}
                              >
                                {toPersianDigits(bookmarkedCount)}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </ShadCard>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  searchSection: {
    padding: 16,
    gap: 10,
  },
  segmentedTrack: {
    flexDirection: 'row-reverse',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentedTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.sm,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sessionsContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  emptyText: {
    width: '100%',
    fontSize: 14.5,
    lineHeight: 24,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: 56,
  },
  sessionCard: {
    padding: 14,
    gap: 8,
  },
  sessionTop: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sessionTitleWrap: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  sessionTitle: {
    flex: 1,
    fontSize: 15,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sessionPreview: {
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sessionFooter: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionDate: { fontSize: 12 },
  bmBadge: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
  },
  bmBadgeText: { fontSize: 12 },
  detailWrap: { flex: 1, padding: 16, gap: 12 },
  detailScrollContent: { gap: 10, paddingBottom: 16 },
  detailLine: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  lineHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lineTime: { fontSize: 11.5 },
  lineText: {
    width: '100%',
    fontSize: 17,
    lineHeight: 29,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  detailFooter: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
});
