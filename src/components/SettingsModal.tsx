import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ASR_MODELS } from '../asr/models';
import type { AppTheme } from '../theme/themes';
import {
  FONT_FAMILY,
  LINE_SPACING_MULTIPLIER,
  RADIUS,
  THEME_LIST,
} from '../theme/themes';
import type { AppSettings, LineSpacingPreset } from '../types';
import {
  triggerActionHaptic,
  triggerKeywordAlertHaptic,
  triggerSelectionHaptic,
} from '../utils/haptics';
import { toPersianDigits } from '../utils/persian';
import {
  ShadButton,
  ShadCard,
  ShadInput,
  ShadSeparator,
  ShadSheetHeader,
} from './ui/Primitives';

interface Props {
  visible: boolean;
  settings: AppSettings;
  theme: AppTheme;
  modelReady: boolean;
  modelSource: 'asset' | 'file' | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDeleteLocalModel: () => void;
  onClose: () => void;
}

const LINE_SPACING_OPTIONS: Array<{ id: LineSpacingPreset; label: string }> = [
  { id: 'compact', label: 'فشرده' },
  { id: 'comfortable', label: 'راحت' },
  { id: 'spacious', label: 'خیلی باز' },
];

export const SettingsModal: React.FC<Props> = ({
  visible,
  settings,
  theme,
  modelReady,
  modelSource,
  onUpdateSettings,
  onDeleteLocalModel,
  onClose,
}) => {
  const [newKeyword, setNewKeyword] = useState('');
  const [newPhrase, setNewPhrase] = useState('');

  const addKeyword = () => {
    const kw = newKeyword.trim();
    if (!kw) return;
    if (!settings.keywords.includes(kw)) {
      triggerSelectionHaptic();
      onUpdateSettings({ keywords: [...settings.keywords, kw] });
    }
    setNewKeyword('');
  };

  const removeKeyword = (kw: string) => {
    triggerSelectionHaptic();
    onUpdateSettings({
      keywords: settings.keywords.filter((item) => item !== kw),
    });
  };

  const addPhrase = () => {
    const phrase = newPhrase.trim();
    if (!phrase) return;
    triggerSelectionHaptic();
    onUpdateSettings({
      quickPhrases: [phrase, ...settings.quickPhrases],
    });
    setNewPhrase('');
  };

  const removePhrase = (index: number) => {
    triggerSelectionHaptic();
    onUpdateSettings({
      quickPhrases: settings.quickPhrases.filter((_, i) => i !== index),
    });
  };

  const confirmDeleteModel = () => {
    Alert.alert(
      'حذف فایل‌های مدل دانلودشده',
      'فایل‌های مدل از حافظه گوشی پاک می‌شوند و برای استفاده مجدد باید دوباره دانلود شوند.',
      [
        { text: 'انصراف', style: 'cancel' },
        {
          text: 'حذف مدل',
          style: 'destructive',
          onPress: onDeleteLocalModel,
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <ShadSheetHeader
          theme={theme}
          title="تنظیمات و دسترس‌پذیری"
          onClose={onClose}
        />

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 1. Theme */}
          <SectionHeading theme={theme} title="ظاهر و کنتراست" />
          <View style={styles.themeGrid}>
            {THEME_LIST.map((t) => {
              const selected = settings.theme === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    onUpdateSettings({ theme: t.id });
                  }}
                  style={[
                    styles.themeCard,
                    {
                      backgroundColor: t.bg,
                      borderColor: selected ? theme.fg : t.border,
                      borderWidth: selected ? 2 : 1,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <View style={styles.themeSwatchRow}>
                    <View
                      style={[
                        styles.themeSwatchDot,
                        { backgroundColor: t.primary },
                      ]}
                    />
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={t.fg}
                      />
                    ) : null}
                  </View>
                  <Text
                    style={{
                      color: t.fg,
                      fontFamily: FONT_FAMILY.semiBold,
                      fontSize: 13.5,
                      textAlign: 'right',
                    }}
                  >
                    {t.shortNameFa}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 2. Typography */}
          <SectionHeading theme={theme} title="خوانایی زیرنویس" />
          <ShadCard theme={theme}>
            <View style={styles.stepperRow}>
              <ShadButton
                theme={theme}
                variant="outline"
                size="sm"
                icon="remove"
                label="کوچک‌تر"
                onPress={() => {
                  triggerSelectionHaptic();
                  onUpdateSettings({
                    fontSize: Math.max(18, settings.fontSize - 2),
                  });
                }}
                style={styles.flex}
              />
              <Text
                style={[
                  styles.fontSizeValue,
                  { color: theme.fg, fontFamily: FONT_FAMILY.bold },
                ]}
              >
                {toPersianDigits(settings.fontSize)}
              </Text>
              <ShadButton
                theme={theme}
                variant="default"
                size="sm"
                icon="add"
                label="بزرگ‌تر"
                onPress={() => {
                  triggerSelectionHaptic();
                  onUpdateSettings({
                    fontSize: Math.min(56, settings.fontSize + 2),
                  });
                }}
                style={styles.flex}
              />
            </View>

            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: theme.secondary, borderColor: theme.border },
              ]}
            >
              {LINE_SPACING_OPTIONS.map((opt) => {
                const active = settings.lineSpacing === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => {
                      triggerSelectionHaptic();
                      onUpdateSettings({ lineSpacing: opt.id });
                    }}
                    style={[
                      styles.segmentedTab,
                      active && {
                        backgroundColor: theme.bg,
                        borderColor: theme.border,
                        borderWidth: StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.fg : theme.mutedFg,
                        fontFamily: active
                          ? FONT_FAMILY.semiBold
                          : FONT_FAMILY.regular,
                        fontSize: 13,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.previewBox,
                { backgroundColor: theme.bg, borderColor: theme.border },
              ]}
            >
              <Text
                style={{
                  color: theme.fg,
                  fontSize: Math.min(34, settings.fontSize),
                  lineHeight: Math.round(
                    Math.min(34, settings.fontSize) *
                      LINE_SPACING_MULTIPLIER[settings.lineSpacing]
                  ),
                  fontFamily: FONT_FAMILY.medium,
                  textAlign: 'right',
                  writingDirection: 'rtl',
                }}
              >
                سلام، نوبت شما شماره دوازده است.
              </Text>
            </View>
          </ShadCard>

          {/* 3. Keyword Alerts */}
          <SectionHeading theme={theme} title="هشدار نام و کلمات کلیدی" />
          <ShadCard theme={theme}>
            <Text
              style={[
                styles.helperText,
                { color: theme.mutedFg, fontFamily: FONT_FAMILY.regular },
              ]}
            >
              نام خود یا کلمات مهم را اضافه کنید تا هنگام شنیده شدن با لرزش ویژه
              و نور حاشیه صفحه به شما اطلاع داده شود.
            </Text>

            <View style={styles.addRow}>
              <ShadInput
                theme={theme}
                value={newKeyword}
                onChangeText={setNewKeyword}
                onSubmitEditing={addKeyword}
                placeholder="مثلاً نام شما یا «نوبت»..."
                containerStyle={styles.flex}
              />
              <ShadButton
                theme={theme}
                variant="default"
                size="icon"
                icon="add"
                onPress={addKeyword}
                style={styles.squareAddBtn}
                accessibilityLabel="افزودن کلمه کلیدی"
              />
            </View>

            <View style={styles.chipsWrap}>
              {settings.keywords.map((kw) => (
                <Pressable
                  key={kw}
                  onPress={() => removeKeyword(kw)}
                  style={[
                    styles.kwChip,
                    { backgroundColor: theme.keywordBg },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`حذف کلمه کلیدی ${kw}`}
                >
                  <Text
                    style={{
                      color: theme.keywordFg,
                      fontFamily: FONT_FAMILY.semiBold,
                      fontSize: 13.5,
                    }}
                  >
                    {kw}
                  </Text>
                  <Ionicons name="close" size={14} color={theme.keywordFg} />
                </Pressable>
              ))}
            </View>

            <ShadSeparator theme={theme} />

            <SettingToggleRow
              label="لرزش ویژه کلمه کلیدی"
              value={settings.keywordVibration}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ keywordVibration: v })}
            />
            <SettingToggleRow
              label="فلش بصری حاشیه صفحه"
              value={settings.keywordScreenFlash}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ keywordScreenFlash: v })}
            />

            <ShadButton
              theme={theme}
              variant="outline"
              size="sm"
              icon="notifications-outline"
              label="آزمایش لرزش هشدار"
              onPress={() => triggerKeywordAlertHaptic()}
              fullWidth
            />
          </ShadCard>

          {/* 4. Comfort & Privacy */}
          <SectionHeading theme={theme} title="آسایش و حریم خصوصی" />
          <ShadCard theme={theme}>
            <SettingToggleRow
              label="لرزش ملایم هنگام شروع صحبت"
              value={settings.speechStartHaptic}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ speechStartHaptic: v })}
            />
            <ShadSeparator theme={theme} />
            <SettingToggleRow
              label="روشن نگه داشتن صفحه هنگام شنیدن"
              value={settings.keepScreenAwake}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ keepScreenAwake: v })}
            />
            <ShadSeparator theme={theme} />
            <SettingToggleRow
              label="حالت ناشناس (ذخیره نکردن تاریخچه)"
              value={settings.incognitoMode}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ incognitoMode: v })}
            />
            <ShadSeparator theme={theme} />
            <SettingToggleRow
              label="کاهش انیمیشن‌ها"
              value={settings.reducedMotion}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ reducedMotion: v })}
            />
            <ShadSeparator theme={theme} />
            <SettingToggleRow
              label="شروع خودکار شنیدن با باز کردن برنامه"
              value={settings.autoStartListening}
              theme={theme}
              onValueChange={(v) => onUpdateSettings({ autoStartListening: v })}
            />
          </ShadCard>

          {/* 5. Quick Phrases */}
          <SectionHeading theme={theme} title="جملات آماده پاسخ" />
          <ShadCard theme={theme}>
            <View style={styles.addRow}>
              <ShadInput
                theme={theme}
                value={newPhrase}
                onChangeText={setNewPhrase}
                onSubmitEditing={addPhrase}
                placeholder="جمله پرکاربرد جدید..."
                containerStyle={styles.flex}
              />
              <ShadButton
                theme={theme}
                variant="default"
                size="icon"
                icon="add"
                onPress={addPhrase}
                style={styles.squareAddBtn}
                accessibilityLabel="افزودن جمله آماده"
              />
            </View>

            {settings.quickPhrases.map((phrase, idx) => (
              <View key={`${idx}-${phrase}`}>
                {idx > 0 ? <ShadSeparator theme={theme} /> : null}
                <View style={styles.phraseRow}>
                  <Text
                    style={[
                      styles.phraseText,
                      { color: theme.fg, fontFamily: FONT_FAMILY.regular },
                    ]}
                  >
                    {phrase}
                  </Text>
                  <Pressable
                    onPress={() => removePhrase(idx)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="حذف جمله آماده"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={17}
                      color={theme.mutedFg}
                    />
                  </Pressable>
                </View>
              </View>
            ))}
          </ShadCard>

          {/* 6. Offline ASR Model */}
          <SectionHeading theme={theme} title="موتور آفلاین گفتار" />
          <ShadCard theme={theme}>
            {ASR_MODELS.map((m, idx) => {
              const active = settings.selectedModelId === m.id;
              return (
                <View key={m.id}>
                  {idx > 0 ? (
                    <ShadSeparator theme={theme} style={{ marginVertical: 10 }} />
                  ) : null}
                  <View style={{ opacity: m.comingSoon ? 0.55 : 1, gap: 4 }}>
                    <View style={styles.modelHeader}>
                      <Text
                        style={{
                          color: theme.fg,
                          fontFamily: FONT_FAMILY.semiBold,
                          fontSize: 14.5,
                          textAlign: 'right',
                          flex: 1,
                        }}
                      >
                        {m.nameFa}
                      </Text>
                      {active && modelReady ? (
                        <Text
                          style={{
                            color: theme.success,
                            fontFamily: FONT_FAMILY.medium,
                            fontSize: 12,
                          }}
                        >
                          {modelSource === 'asset' ? 'داخلی' : 'نصب‌شده'}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={{
                        color: theme.mutedFg,
                        fontFamily: FONT_FAMILY.regular,
                        fontSize: 12.5,
                        lineHeight: 20,
                        textAlign: 'right',
                        writingDirection: 'rtl',
                      }}
                    >
                      {m.descriptionFa}
                    </Text>
                  </View>
                </View>
              );
            })}

            <ShadSeparator theme={theme} />

            <View
              style={[
                styles.segmentedTrack,
                { backgroundColor: theme.secondary, borderColor: theme.border },
              ]}
            >
              <Pressable
                onPress={() => {
                  triggerActionHaptic();
                  onUpdateSettings({ decodingMethod: 'greedy_search' });
                }}
                style={[
                  styles.segmentedTab,
                  settings.decodingMethod === 'greedy_search' && {
                    backgroundColor: theme.bg,
                    borderColor: theme.border,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      settings.decodingMethod === 'greedy_search'
                        ? theme.fg
                        : theme.mutedFg,
                    fontFamily:
                      settings.decodingMethod === 'greedy_search'
                        ? FONT_FAMILY.semiBold
                        : FONT_FAMILY.regular,
                    fontSize: 13,
                  }}
                >
                  سریع‌تر
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerActionHaptic();
                  onUpdateSettings({ decodingMethod: 'modified_beam_search' });
                }}
                style={[
                  styles.segmentedTab,
                  settings.decodingMethod === 'modified_beam_search' && {
                    backgroundColor: theme.bg,
                    borderColor: theme.border,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      settings.decodingMethod === 'modified_beam_search'
                        ? theme.fg
                        : theme.mutedFg,
                    fontFamily:
                      settings.decodingMethod === 'modified_beam_search'
                        ? FONT_FAMILY.semiBold
                        : FONT_FAMILY.regular,
                    fontSize: 13,
                  }}
                >
                  دقیق‌تر (Beam)
                </Text>
              </Pressable>
            </View>

            {modelReady && modelSource === 'file' ? (
              <ShadButton
                theme={theme}
                variant="outline"
                size="sm"
                icon="trash-outline"
                label="حذف فایل مدل دانلودشده"
                onPress={confirmDeleteModel}
                fullWidth
              />
            ) : null}
          </ShadCard>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const SectionHeading: React.FC<{ theme: AppTheme; title: string }> = ({
  theme,
  title,
}) => (
  <Text
    style={[
      styles.sectionHeading,
      { color: theme.mutedFg, fontFamily: FONT_FAMILY.medium },
    ]}
  >
    {title}
  </Text>
);

interface ToggleProps {
  label: string;
  value: boolean;
  theme: AppTheme;
  onValueChange: (val: boolean) => void;
}

const SettingToggleRow: React.FC<ToggleProps> = ({
  label,
  value,
  theme,
  onValueChange,
}) => (
  <View style={styles.toggleRow}>
    <Text
      style={[
        styles.toggleLabel,
        { color: theme.fg, fontFamily: FONT_FAMILY.regular },
      ]}
    >
      {label}
    </Text>
    <Switch
      value={value}
      onValueChange={(v) => {
        triggerSelectionHaptic();
        onValueChange(v);
      }}
      trackColor={{ false: theme.muted, true: theme.primary }}
      thumbColor={value ? theme.primaryFg : theme.fg}
    />
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 42,
    gap: 10,
  },
  sectionHeading: {
    fontSize: 13,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 10,
    paddingHorizontal: 2,
  },
  themeGrid: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
  themeCard: {
    flex: 1,
    borderRadius: RADIUS.lg,
    padding: 12,
    gap: 12,
  },
  themeSwatchRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  themeSwatchDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  stepperRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  fontSizeValue: {
    fontSize: 18,
    minWidth: 36,
    textAlign: 'center',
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
    minHeight: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  addRow: {
    flexDirection: 'row-reverse',
    gap: 8,
    alignItems: 'center',
  },
  squareAddBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
  },
  chipsWrap: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 8,
  },
  kwChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  toggleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 38,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  phraseRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  phraseText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  modelHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
});
