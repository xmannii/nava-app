import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AppTheme } from '../theme/themes';
import { FONT_FAMILY, RADIUS } from '../theme/themes';
import { triggerActionHaptic, triggerSelectionHaptic } from '../utils/haptics';
import {
  ShadButton,
  ShadInput,
  ShadSheetHeader,
} from './ui/Primitives';

interface Props {
  visible: boolean;
  initialText?: string;
  quickPhrases: string[];
  theme: AppTheme;
  onClose: () => void;
}

export const ReplyCardModal: React.FC<Props> = ({
  visible,
  initialText = '',
  quickPhrases,
  theme,
  onClose,
}) => {
  const [text, setText] = useState(initialText);
  const [flipped, setFlipped] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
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
    triggerActionHaptic();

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
    triggerSelectionHaptic();
    setText(phrase);
    setFullscreenMode(true);
  };

  const displayFontSize =
    text.length > 90 ? 28 : text.length > 45 ? 36 : text.length > 20 ? 44 : 52;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <ShadSheetHeader
          theme={theme}
          title="پاسخ و نمایش بزرگ"
          subtitle="برای نشان دادن متن به طرف مقابل"
          onClose={onClose}
          leftAction={
            <ShadButton
              theme={theme}
              variant={flipped ? 'default' : 'outline'}
              size="sm"
              icon="sync-outline"
              label="۱۸۰°"
              onPress={() => {
                triggerSelectionHaptic();
                setFlipped((f) => !f);
              }}
              accessibilityLabel="چرخش ۱۸۰ درجه صفحه برای طرف مقابل"
            />
          }
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* High-contrast display surface */}
          <Pressable
            onPress={() => {
              if (text.trim()) {
                triggerSelectionHaptic();
                setFullscreenMode((m) => !m);
              }
            }}
            style={[
              styles.board,
              {
                backgroundColor: theme.card,
                borderColor: flipped ? theme.primary : theme.border,
                transform: [{ rotate: flipped ? '180deg' : '0deg' }],
              },
            ]}
            accessibilityLabel="تخته نمایش بزرگ متن برای طرف مقابل"
          >
            <ScrollView
              contentContainerStyle={styles.boardScroll}
              showsVerticalScrollIndicator={false}
            >
              {text.trim().length > 0 ? (
                <Text
                  style={[
                    styles.boardText,
                    {
                      color: theme.fg,
                      fontSize: displayFontSize,
                      lineHeight: Math.round(displayFontSize * 1.48),
                      fontFamily: FONT_FAMILY.bold,
                    },
                  ]}
                >
                  {text.trim()}
                </Text>
              ) : (
                <Text
                  style={[
                    styles.boardPlaceholder,
                    { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                  ]}
                >
                  متن خود را پایین بنویسید یا یک جمله آماده انتخاب کنید تا با
                  حروف بزرگ نمایش داده شود.
                </Text>
              )}
            </ScrollView>

            {text.trim().length > 0 ? (
              <Text
                style={[
                  styles.boardHint,
                  { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
                ]}
              >
                {fullscreenMode
                  ? 'برای ویرایش دوباره، روی کادر لمس کنید'
                  : 'لمس برای تمام‌صفحه · دکمه ۱۸۰° صفحه را می‌چرخاند'}
              </Text>
            ) : null}
          </Pressable>

          {!fullscreenMode ? (
            <View style={styles.editorSection}>
              <ShadInput
                theme={theme}
                value={text}
                onChangeText={setText}
                placeholder="پیام خود را بنویسید..."
                multiline
                style={styles.multilineInput}
                leftSlot={
                  text.length > 0 ? (
                    <Pressable
                      onPress={() => {
                        triggerSelectionHaptic();
                        setText('');
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="پاک کردن متن"
                    >
                      <Ionicons
                        name="close-circle"
                        size={20}
                        color={theme.mutedFg}
                      />
                    </Pressable>
                  ) : null
                }
              />

              <View style={styles.actionsRow}>
                <ShadButton
                  theme={theme}
                  variant="default"
                  icon="expand-outline"
                  label="نمایش بزرگ"
                  disabled={!text.trim()}
                  onPress={() => {
                    triggerActionHaptic();
                    setFullscreenMode(true);
                  }}
                  style={styles.flex}
                />
                <ShadButton
                  theme={theme}
                  variant={isSpeaking ? 'destructive' : 'outline'}
                  icon={
                    isSpeaking ? 'stop-circle-outline' : 'volume-high-outline'
                  }
                  label={isSpeaking ? 'توقف صدا' : 'خواندن با صدا'}
                  disabled={!text.trim()}
                  onPress={handleSpeak}
                  style={styles.flex}
                />
              </View>

              <Text
                style={[
                  styles.sectionLabel,
                  { color: theme.mutedFg, fontFamily: FONT_FAMILY.medium },
                ]}
              >
                جملات آماده
              </Text>

              <ScrollView
                style={styles.phrasesList}
                contentContainerStyle={styles.phrasesContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {quickPhrases.map((phrase, idx) => (
                  <Pressable
                    key={`${idx}-${phrase}`}
                    onPress={() => handleSelectPhrase(phrase)}
                    style={({ pressed }) => [
                      styles.phraseRow,
                      {
                        backgroundColor: theme.secondary,
                        borderColor: theme.border,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`انتخاب جمله آماده: ${phrase}`}
                  >
                    <Text
                      style={[
                        styles.phraseText,
                        { color: theme.fg, fontFamily: FONT_FAMILY.regular },
                      ]}
                    >
                      {phrase}
                    </Text>
                    <Ionicons
                      name="chevron-back"
                      size={16}
                      color={theme.mutedFg}
                    />
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.fullscreenFooter}>
              <ShadButton
                theme={theme}
                variant="outline"
                icon="create-outline"
                label="ویرایش پیام"
                onPress={() => setFullscreenMode(false)}
                style={styles.flex}
              />
              <ShadButton
                theme={theme}
                variant={isSpeaking ? 'destructive' : 'default'}
                icon={
                  isSpeaking ? 'stop-circle-outline' : 'volume-high-outline'
                }
                label={isSpeaking ? 'توقف صدا' : 'خواندن با صدا'}
                onPress={handleSpeak}
                style={styles.flex}
              />
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  board: {
    flex: 1,
    margin: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: 22,
    justifyContent: 'center',
  },
  boardScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  boardText: {
    width: '100%',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  boardPlaceholder: {
    width: '100%',
    fontSize: 15,
    lineHeight: 26,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  boardHint: {
    width: '100%',
    fontSize: 12,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: 12,
  },
  editorSection: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
    maxHeight: '52%',
  },
  multilineInput: {
    minHeight: 44,
    maxHeight: 88,
  },
  actionsRow: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
  fullscreenFooter: {
    flexDirection: 'row-reverse',
    gap: 10,
    padding: 16,
  },
  sectionLabel: {
    fontSize: 12.5,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  },
  phrasesList: {
    maxHeight: 168,
  },
  phrasesContent: {
    gap: 8,
    paddingBottom: 6,
  },
  phraseRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  phraseText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
