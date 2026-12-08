import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import {
  ChevronLeft,
  Maximize2,
  Pencil,
  RotateCw,
  Square,
  Volume2,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListGroup } from '@/components/ui/list-group';
import { ScreenHeader } from '@/components/ui/screen-header';
import { FullSheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { CONTENT } from '@/lib/theme';
import { useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';

interface Props {
  visible: boolean;
  initialText?: string;
  quickPhrases: string[];
  onClose: () => void;
}

export const ReplyCardModal: React.FC<Props> = ({
  visible,
  initialText = '',
  quickPhrases,
  onClose,
}) => {
  const colors = useThemeColors();
  const [text, setText] = React.useState(initialText);
  const [flipped, setFlipped] = React.useState(false);
  const [fullscreenMode, setFullscreenMode] = React.useState(false);
  const [isSpeaking, setIsSpeaking] = React.useState(false);

  React.useEffect(() => {
    if (visible && initialText) {
      setText(initialText);
    }
    if (!visible) {
      void Speech.stop();
      setIsSpeaking(false);
      setFlipped(false);
      setFullscreenMode(false);
    }
  }, [visible, initialText]);

  const handleSpeak = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (isSpeaking) {
      void Speech.stop();
      setIsSpeaking(false);
      return;
    }

    setIsSpeaking(true);
    Speech.speak(trimmed, {
      language: 'fa-IR',
      rate: 0.92,
      onDone: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleSelectPhrase = (phrase: string) => {
    void Haptics.selectionAsync();
    setText(phrase);
    setFullscreenMode(true);
  };

  const displayFontSize =
    text.length > 90 ? 28 : text.length > 45 ? 36 : text.length > 20 ? 44 : 52;

  return (
    <FullSheet open={visible} onClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader
          title="پاسخ و نمایش بزرگ"
          subtitle="برای نشان دادن متن به طرف مقابل"
          onBack={onClose}
          actions={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="چرخش ۱۸۰ درجه صفحه برای طرف مقابل"
              onPress={() => {
                void Haptics.selectionAsync();
                setFlipped((f) => !f);
              }}
              className={cn(
                'h-10 flex-row items-center gap-1.5 rounded-full px-3.5',
                flipped
                  ? 'bg-primary'
                  : 'bg-surface-2 active:bg-surface-3',
              )}
            >
              <RotateCw
                size={15}
                color={flipped ? colors.primaryForeground : colors.foreground}
                strokeWidth={2}
              />
              <Text
                className={cn(
                  'text-xs font-semibold',
                  flipped ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                ۱۸۰°
              </Text>
            </Pressable>
          }
        />

        <KeyboardAvoidingView
          className={cn('flex-1 px-5', CONTENT)}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Karo Hero Display Board: warm cream in light mode, ink + cream in dark mode */}
          <Pressable
            onPress={() => {
              if (text.trim()) {
                void Haptics.selectionAsync();
                setFullscreenMode((m) => !m);
              }
            }}
            style={{
              transform: [{ rotate: flipped ? '180deg' : '0deg' }],
            }}
            className={cn(
              'my-2 flex-1 justify-center rounded-xl border bg-hero p-6 active:opacity-95',
              flipped ? 'border-primary' : 'border-border',
            )}
            accessibilityLabel="تخته نمایش بزرگ متن برای طرف مقابل"
          >
            <ScrollView
              contentContainerClassName="flex-grow justify-center"
              showsVerticalScrollIndicator={false}
            >
              {text.trim().length > 0 ? (
                <RNText
                  style={{
                    width: '100%',
                    textAlign: 'center',
                    fontFamily: 'IRANYekanX',
                    fontWeight: '700',
                    fontSize: displayFontSize,
                    lineHeight: Math.round(displayFontSize * 1.5),
                    color: colors.heroForeground,
                  }}
                >
                  {text.trim()}
                </RNText>
              ) : (
                <Text className="w-full text-center text-base text-hero-foreground/65">
                  متن خود را پایین بنویسید یا یک جمله آماده انتخاب کنید تا با
                  حروف بزرگ نمایش داده شود.
                </Text>
              )}
            </ScrollView>

            {text.trim().length > 0 ? (
              <Text className="mt-3 w-full text-center text-xs text-hero-foreground/60">
                {fullscreenMode
                  ? 'برای ویرایش دوباره، روی کادر لمس کنید'
                  : 'لمس برای تمام‌صفحه · دکمه ۱۸۰° صفحه را می‌چرخاند'}
              </Text>
            ) : null}
          </Pressable>

          {!fullscreenMode ? (
            <View className="max-h-[52%] gap-3 pb-3 pt-1">
              <Input
                value={text}
                onChangeText={setText}
                placeholder="پیام خود را بنویسید..."
                multiline
                containerClassName="min-h-[52px] max-h-24 py-2.5"
                end={
                  text.length > 0 ? (
                    <Pressable
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setText('');
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="پاک کردن متن"
                      className="h-7 w-7 items-center justify-center rounded-full bg-surface-2"
                    >
                      <X size={15} color={colors.mutedForeground} />
                    </Pressable>
                  ) : null
                }
              />

              <View className="flex-row gap-2.5">
                <Button
                  className="flex-1"
                  disabled={!text.trim()}
                  onPress={() => setFullscreenMode(true)}
                >
                  <Maximize2
                    size={17}
                    color={colors.primaryForeground}
                    strokeWidth={2}
                  />
                  <Text>نمایش بزرگ</Text>
                </Button>
                <Button
                  variant={isSpeaking ? 'destructive' : 'secondary'}
                  className="flex-1"
                  disabled={!text.trim()}
                  onPress={handleSpeak}
                >
                  {isSpeaking ? (
                    <Square size={16} color="#FFFFFF" fill="#FFFFFF" />
                  ) : (
                    <Volume2
                      size={18}
                      color={colors.foreground}
                      strokeWidth={1.85}
                    />
                  )}
                  <Text>{isSpeaking ? 'توقف صدا' : 'خواندن با صدا'}</Text>
                </Button>
              </View>

              <Text variant="caption" className="mt-1 font-medium">
                جملات آماده
              </Text>

              <ScrollView
                className="max-h-44"
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <ListGroup>
                  {quickPhrases.map((phrase, idx) => (
                    <Pressable
                      key={`${idx}-${phrase}`}
                      onPress={() => handleSelectPhrase(phrase)}
                      className="flex-row items-center justify-between gap-3 px-4 py-3 active:bg-surface-2"
                      accessibilityRole="button"
                      accessibilityLabel={`انتخاب جمله آماده: ${phrase}`}
                    >
                      <Text className="flex-1 text-sm">{phrase}</Text>
                      <ChevronLeft
                        size={16}
                        color={colors.mutedForeground}
                        strokeWidth={1.85}
                      />
                    </Pressable>
                  ))}
                </ListGroup>
              </ScrollView>
            </View>
          ) : (
            <View className="flex-row gap-2.5 py-3">
              <Button
                variant="secondary"
                className="flex-1"
                onPress={() => setFullscreenMode(false)}
              >
                <Pencil size={17} color={colors.foreground} strokeWidth={1.85} />
                <Text>ویرایش پیام</Text>
              </Button>
              <Button
                variant={isSpeaking ? 'destructive' : 'default'}
                className="flex-1"
                onPress={handleSpeak}
              >
                {isSpeaking ? (
                  <Square size={16} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <Volume2
                    size={18}
                    color={colors.primaryForeground}
                    strokeWidth={2}
                  />
                )}
                <Text>{isSpeaking ? 'توقف صدا' : 'خواندن با صدا'}</Text>
              </Button>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </FullSheet>
  );
};
