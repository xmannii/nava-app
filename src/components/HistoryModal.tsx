import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  AudioLines,
  Bookmark,
  Check,
  Copy,
  History,
  MessageSquareText,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { ListGroup } from '@/components/ui/list-group';
import { HeaderIconButton, ScreenHeader } from '@/components/ui/screen-header';
import { Segmented } from '@/components/ui/segmented';
import { FullSheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { confirmDialog } from '@/lib/dialog';
import { CONTENT } from '@/lib/theme';
import { useSafePadding, useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import type { SavedSession } from '@/types';
import { triggerActionHaptic, triggerSuccessHaptic } from '@/utils/haptics';
import {
  formatPersianDateTime,
  formatPersianTime,
  normalizePersian,
  toPersianDigits,
} from '@/utils/persian';

interface Props {
  visible: boolean;
  sessions: SavedSession[];
  onDeleteSession: (sessionId: string) => void;
  onClearAllHistory: () => void;
  onClose: () => void;
}

export const HistoryModal: React.FC<Props> = ({
  visible,
  sessions,
  onDeleteSession,
  onClearAllHistory,
  onClose,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();
  const [query, setQuery] = React.useState('');
  const [filterTab, setFilterTab] = React.useState<'all' | 'bookmarked'>('all');
  const [selectedSession, setSelectedSession] =
    React.useState<SavedSession | null>(null);
  const [copied, setCopied] = React.useState(false);

  const filteredSessions = React.useMemo(() => {
    const normQuery = normalizePersian(query);
    return sessions.filter((session) => {
      if (
        filterTab === 'bookmarked' &&
        !session.segments.some((seg) => seg.bookmarked)
      ) {
        return false;
      }
      if (!normQuery) return true;
      const inTitle = normalizePersian(session.title).includes(normQuery);
      const inBody = session.segments.some((seg) =>
        normalizePersian(seg.text).includes(normQuery),
      );
      return inTitle || inBody;
    });
  }, [sessions, query, filterTab]);

  const formatSessionAsText = (session: SavedSession): string =>
    session.segments
      .map((s) => `[${formatPersianTime(s.timestamp)}] ${s.text}`)
      .join('\n');

  const handleCopySession = async (session: SavedSession) => {
    await Clipboard.setStringAsync(formatSessionAsText(session));
    triggerSuccessHaptic();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareSession = async (session: SavedSession) => {
    triggerActionHaptic();
    await Share.share({ message: formatSessionAsText(session) });
  };

  const handleClearAll = async () => {
    const confirmed = await confirmDialog({
      title: 'پاک کردن کل تاریخچه',
      message:
        'همه گفتگوهای ذخیره‌شده روی گوشی برای همیشه حذف می‌شوند.',
      confirmLabel: 'حذف همه',
      cancelLabel: 'انصراف',
      tone: 'destructive',
      icon: Trash2,
    });
    if (confirmed) {
      onClearAllHistory();
      setSelectedSession(null);
    }
  };

  return (
    <FullSheet
      open={visible}
      onClose={() => {
        if (selectedSession) {
          setSelectedSession(null);
        } else {
          onClose();
        }
      }}
    >
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <ScreenHeader
          title={selectedSession ? 'متن گفتگو' : 'تاریخچه آفلاین'}
          subtitle={
            selectedSession
              ? formatPersianDateTime(selectedSession.updatedAt)
              : 'فقط روی حافظه گوشی شما ذخیره می‌شود'
          }
          onBack={() => {
            if (selectedSession) {
              setSelectedSession(null);
            } else {
              onClose();
            }
          }}
          actions={
            !selectedSession && sessions.length > 0 ? (
              <HeaderIconButton
                icon={Trash2}
                label="پاک کردن کل تاریخچه"
                tone="destructive"
                onPress={handleClearAll}
              />
            ) : undefined
          }
        />

        {selectedSession ? (
          <View className={cn('flex-1 gap-3 px-5 pb-4 pt-1', CONTENT)}>
            <ScrollView
              className="flex-1"
              contentContainerClassName="gap-2.5 pb-4"
              showsVerticalScrollIndicator={false}
            >
              {selectedSession.segments.map((seg) => (
                <View
                  key={seg.id}
                  style={
                    seg.bookmarked
                      ? {
                          backgroundColor: colors.bookmarkBg,
                          borderColor: colors.bookmarkAccent,
                        }
                      : undefined
                  }
                  className={cn(
                    'gap-1.5 rounded-xl border border-border bg-card p-4',
                  )}
                >
                  <View className="flex-row items-center justify-between">
                    <Text variant="caption">
                      {formatPersianTime(seg.timestamp)}
                    </Text>
                    {seg.bookmarked ? (
                      <Bookmark
                        size={14}
                        color={colors.bookmarkAccent}
                        fill={colors.bookmarkAccent}
                      />
                    ) : null}
                  </View>
                  <Text selectable className="text-base leading-7">
                    {seg.text}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View className="flex-row gap-2.5">
              <Button
                className="flex-1"
                onPress={() => handleCopySession(selectedSession)}
              >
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
                <Text>{copied ? 'کپی شد' : 'کپی کل متن'}</Text>
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onPress={() => handleShareSession(selectedSession)}
              >
                <Share2 size={17} color={colors.foreground} strokeWidth={1.85} />
                <Text>اشتراک‌گذاری</Text>
              </Button>
            </View>
          </View>
        ) : (
          <View className={cn('flex-1 px-5', CONTENT)}>
            <View className="gap-3 pb-4 pt-1">
              <Input
                value={query}
                onChangeText={setQuery}
                placeholder="جستجو در گفتگوها..."
                start={
                  <Search
                    size={18}
                    color={colors.mutedForeground}
                    strokeWidth={1.85}
                  />
                }
                end={
                  query.length > 0 ? (
                    <Pressable
                      onPress={() => setQuery('')}
                      hitSlop={8}
                      className="h-7 w-7 items-center justify-center rounded-full bg-surface-2"
                    >
                      <X size={14} color={colors.mutedForeground} />
                    </Pressable>
                  ) : null
                }
              />

              <Segmented
                value={filterTab}
                onChange={setFilterTab}
                segments={[
                  {
                    value: 'all',
                    label: `همه (${toPersianDigits(sessions.length)})`,
                  },
                  { value: 'bookmarked', label: 'نشان‌شده‌ها' },
                ]}
              />
            </View>

            <ScrollView
              className="flex-1"
              contentContainerClassName="pb-8"
              showsVerticalScrollIndicator={false}
            >
              {filteredSessions.length === 0 ? (
                <EmptyState
                  ghost="rows"
                  icon={History}
                  title={
                    sessions.length === 0
                      ? 'هنوز گفتگویی ذخیره نشده'
                      : 'موردی پیدا نشد'
                  }
                  description={
                    sessions.length === 0
                      ? 'گفتگوهای زنده و ویس‌های تبدیل‌شده به‌صورت آفلاین اینجا ذخیره می‌شوند.'
                      : 'عبارت جستجو یا فیلتر نشان‌شده‌ها را تغییر دهید.'
                  }
                />
              ) : (
                <ListGroup>
                  {filteredSessions.map((session) => {
                    const preview = session.segments
                      .map((s) => s.text)
                      .join(' ')
                      .slice(0, 110);
                    const bookmarkedCount = session.segments.filter(
                      (s) => s.bookmarked,
                    ).length;
                    const Icon =
                      session.source === 'audio-file'
                        ? AudioLines
                        : MessageSquareText;

                    return (
                      <Pressable
                        key={session.id}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          setSelectedSession(session);
                        }}
                        className="gap-2 p-4 active:bg-surface-2"
                      >
                        <View className="flex-row items-center gap-3">
                          <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-2">
                            <Icon
                              size={17}
                              color={colors.foreground}
                              strokeWidth={1.85}
                            />
                          </View>
                          <View className="flex-1 gap-0.5">
                            <Text className="font-semibold" numberOfLines={1}>
                              {session.title}
                            </Text>
                            <Text variant="caption">
                              {formatPersianDateTime(session.updatedAt)}
                            </Text>
                          </View>
                          {bookmarkedCount > 0 ? (
                            <Badge variant="default">
                              <Bookmark
                                size={11}
                                color={colors.foreground}
                                fill={colors.foreground}
                              />
                              <Text>{toPersianDigits(bookmarkedCount)}</Text>
                            </Badge>
                          ) : null}
                          <Pressable
                            onPress={() => onDeleteSession(session.id)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel="حذف این گفتگو"
                            className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-3"
                          >
                            <Trash2
                              size={16}
                              color={colors.mutedForeground}
                              strokeWidth={1.85}
                            />
                          </Pressable>
                        </View>

                        {preview ? (
                          <Text
                            variant="muted"
                            className="text-xs leading-5"
                            numberOfLines={2}
                          >
                            {preview}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ListGroup>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </FullSheet>
  );
};
