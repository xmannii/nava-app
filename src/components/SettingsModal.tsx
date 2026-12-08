import * as Haptics from 'expo-haptics';
import {
  Check,
  Minus,
  Plus,
  Trash2,
  Vibrate,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import { Pressable, ScrollView, Text as RNText, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ASR_MODELS } from '@/asr/models';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ListGroup } from '@/components/ui/list-group';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { FullSheet } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { confirmDialog } from '@/lib/dialog';
import { CONTENT, LINE_SPACING_MULTIPLIER, THEME_LIST } from '@/lib/theme';
import { useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import type { AppSettings, LineSpacingPreset } from '@/types';
import { triggerKeywordAlertHaptic } from '@/utils/haptics';
import { toPersianDigits } from '@/utils/persian';

interface Props {
  visible: boolean;
  settings: AppSettings;
  modelReady: boolean;
  modelSource: 'asset' | 'file' | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDeleteLocalModel: () => void;
  onClose: () => void;
}

const LINE_SPACING_SEGMENTS: Array<{ value: LineSpacingPreset; label: string }> = [
  { value: 'compact', label: 'فشرده' },
  { value: 'comfortable', label: 'راحت' },
  { value: 'spacious', label: 'خیلی باز' },
];

export const SettingsModal: React.FC<Props> = ({
  visible,
  settings,
  modelReady,
  modelSource,
  onUpdateSettings,
  onDeleteLocalModel,
  onClose,
}) => {
  const colors = useThemeColors();
  const [newKeyword, setNewKeyword] = React.useState('');
  const [newPhrase, setNewPhrase] = React.useState('');

  const addKeyword = () => {
    const kw = newKeyword.trim();
    if (!kw) return;
    if (!settings.keywords.includes(kw)) {
      void Haptics.selectionAsync();
      onUpdateSettings({ keywords: [...settings.keywords, kw] });
    }
    setNewKeyword('');
  };

  const removeKeyword = (kw: string) => {
    void Haptics.selectionAsync();
    onUpdateSettings({
      keywords: settings.keywords.filter((item) => item !== kw),
    });
  };

  const addPhrase = () => {
    const phrase = newPhrase.trim();
    if (!phrase) return;
    void Haptics.selectionAsync();
    onUpdateSettings({
      quickPhrases: [phrase, ...settings.quickPhrases],
    });
    setNewPhrase('');
  };

  const removePhrase = (index: number) => {
    void Haptics.selectionAsync();
    onUpdateSettings({
      quickPhrases: settings.quickPhrases.filter((_, i) => i !== index),
    });
  };

  const handleDeleteModel = async () => {
    const confirmed = await confirmDialog({
      title: 'حذف فایل‌های مدل دانلودشده',
      message:
        'فایل‌های مدل از حافظه گوشی پاک می‌شوند و برای استفاده مجدد باید دوباره دانلود شوند.',
      confirmLabel: 'حذف مدل',
      cancelLabel: 'انصراف',
      tone: 'destructive',
      icon: Trash2,
    });
    if (confirmed) {
      onDeleteLocalModel();
    }
  };

  return (
    <FullSheet open={visible} onClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <ScreenHeader title="تنظیمات و دسترس‌پذیری" onBack={onClose} />

        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-12"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className={CONTENT}>
            {/* 1. Theme */}
            <Section title="ظاهر و کنتراست" className="mt-2">
              <View className="flex-row gap-2.5">
                {THEME_LIST.map((t) => {
                  const selected = settings.theme === t.id;
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onUpdateSettings({ theme: t.id });
                      }}
                      style={{
                        backgroundColor: t.background,
                        borderColor: selected ? colors.primary : t.border,
                        borderWidth: selected ? 2 : 1,
                      }}
                      className="flex-1 gap-3.5 rounded-xl p-3.5"
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                    >
                      <View className="flex-row items-center justify-between">
                        <View
                          className="h-5 w-5 rounded-full"
                          style={{ backgroundColor: t.primary }}
                        />
                        {selected ? (
                          <View
                            className="h-5 w-5 items-center justify-center rounded-full"
                            style={{ backgroundColor: t.primary }}
                          >
                            <Check
                              size={12}
                              color={t.primaryForeground}
                              strokeWidth={3}
                            />
                          </View>
                        ) : null}
                      </View>
                      <RNText
                        style={{
                          fontFamily: 'IRANYekanX',
                          fontWeight: '600',
                          fontSize: 13,
                          color: t.foreground,
                          textAlign: 'left',
                        }}
                      >
                        {t.shortNameFa}
                      </RNText>
                    </Pressable>
                  );
                })}
              </View>
            </Section>

            {/* 2. Typography */}
            <Section title="خوانایی زیرنویس">
              <Card className="gap-4">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="text-sm font-medium">اندازه متن</Text>
                  <View className="flex-row items-center gap-3">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="کوچک‌تر کردن متن"
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onUpdateSettings({
                          fontSize: Math.max(18, settings.fontSize - 2),
                        });
                      }}
                      className="h-10 w-10 items-center justify-center rounded-full bg-surface-2 active:bg-surface-3"
                    >
                      <Minus size={18} color={colors.foreground} strokeWidth={2} />
                    </Pressable>
                    <Text className="min-w-9 text-center text-lg font-bold">
                      {toPersianDigits(settings.fontSize)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="بزرگ‌تر کردن متن"
                      onPress={() => {
                        void Haptics.selectionAsync();
                        onUpdateSettings({
                          fontSize: Math.min(56, settings.fontSize + 2),
                        });
                      }}
                      className="h-10 w-10 items-center justify-center rounded-full bg-primary active:opacity-80"
                    >
                      <Plus
                        size={18}
                        color={colors.primaryForeground}
                        strokeWidth={2.2}
                      />
                    </Pressable>
                  </View>
                </View>

                <Segmented
                  value={settings.lineSpacing}
                  onChange={(lineSpacing) => onUpdateSettings({ lineSpacing })}
                  segments={LINE_SPACING_SEGMENTS}
                />

                <View className="rounded-lg border border-border bg-background p-3.5">
                  <RNText
                    style={{
                      width: '100%',
                      fontFamily: 'IRANYekanX',
                      fontWeight: '500',
                      color: colors.foreground,
                      fontSize: Math.min(34, settings.fontSize),
                      lineHeight: Math.round(
                        Math.min(34, settings.fontSize) *
                          LINE_SPACING_MULTIPLIER[settings.lineSpacing],
                      ),
                      textAlign: 'left',
                    }}
                  >
                    سلام، نوبت شما شماره دوازده است.
                  </RNText>
                </View>
              </Card>
            </Section>

            {/* 3. Keyword Alerts */}
            <Section title="هشدار نام و کلمات کلیدی">
              <Card className="gap-3.5">
                <Text variant="muted" className="text-xs leading-5">
                  نام خود یا کلمات مهم را اضافه کنید تا هنگام شنیده شدن با لرزش
                  ویژه و نور حاشیه صفحه به شما اطلاع داده شود.
                </Text>

                <View className="flex-row items-center gap-2">
                  <Input
                    value={newKeyword}
                    onChangeText={setNewKeyword}
                    onSubmitEditing={addKeyword}
                    placeholder="مثلاً نام شما یا «نوبت»..."
                    containerClassName="flex-1"
                  />
                  <Button
                    size="icon"
                    className="h-12 w-12 rounded-lg"
                    onPress={addKeyword}
                    accessibilityLabel="افزودن کلمه کلیدی"
                  >
                    <Plus
                      size={20}
                      color={colors.primaryForeground}
                      strokeWidth={2.2}
                    />
                  </Button>
                </View>

                {settings.keywords.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {settings.keywords.map((kw) => (
                      <Pressable
                        key={kw}
                        onPress={() => removeKeyword(kw)}
                        style={{ backgroundColor: colors.keywordBg }}
                        className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:opacity-80"
                        accessibilityRole="button"
                        accessibilityLabel={`حذف کلمه کلیدی ${kw}`}
                      >
                        <RNText
                          style={{
                            fontFamily: 'IRANYekanX',
                            fontWeight: '600',
                            fontSize: 13,
                            color: colors.keywordFg,
                          }}
                        >
                          {kw}
                        </RNText>
                        <X size={13} color={colors.keywordFg} strokeWidth={2.5} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View className="h-px bg-border" />

                <ToggleRow
                  label="لرزش ویژه کلمه کلیدی"
                  value={settings.keywordVibration}
                  onChange={(v) => onUpdateSettings({ keywordVibration: v })}
                />
                <ToggleRow
                  label="فلش بصری حاشیه صفحه"
                  value={settings.keywordScreenFlash}
                  onChange={(v) => onUpdateSettings({ keywordScreenFlash: v })}
                />

                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() => triggerKeywordAlertHaptic()}
                >
                  <Vibrate size={16} color={colors.foreground} strokeWidth={1.85} />
                  <Text>آزمایش لرزش هشدار</Text>
                </Button>
              </Card>
            </Section>

            {/* 4. Comfort & Privacy */}
            <Section title="آسایش و حریم خصوصی">
              <ListGroup>
                <ToggleRow
                  padded
                  label="لرزش ملایم هنگام شروع صحبت"
                  value={settings.speechStartHaptic}
                  onChange={(v) => onUpdateSettings({ speechStartHaptic: v })}
                />
                <ToggleRow
                  padded
                  label="روشن نگه داشتن صفحه هنگام شنیدن"
                  value={settings.keepScreenAwake}
                  onChange={(v) => onUpdateSettings({ keepScreenAwake: v })}
                />
                <ToggleRow
                  padded
                  label="حالت ناشناس (ذخیره نکردن تاریخچه)"
                  value={settings.incognitoMode}
                  onChange={(v) => onUpdateSettings({ incognitoMode: v })}
                />
                <ToggleRow
                  padded
                  label="کاهش انیمیشن‌ها"
                  value={settings.reducedMotion}
                  onChange={(v) => onUpdateSettings({ reducedMotion: v })}
                />
                <ToggleRow
                  padded
                  label="شروع خودکار شنیدن با باز کردن برنامه"
                  value={settings.autoStartListening}
                  onChange={(v) => onUpdateSettings({ autoStartListening: v })}
                />
              </ListGroup>
            </Section>

            {/* 5. Quick Phrases */}
            <Section title="جملات آماده پاسخ">
              <View className="gap-3">
                <View className="flex-row items-center gap-2">
                  <Input
                    value={newPhrase}
                    onChangeText={setNewPhrase}
                    onSubmitEditing={addPhrase}
                    placeholder="جمله پرکاربرد جدید..."
                    containerClassName="flex-1"
                  />
                  <Button
                    size="icon"
                    className="h-12 w-12 rounded-lg"
                    onPress={addPhrase}
                    accessibilityLabel="افزودن جمله آماده"
                  >
                    <Plus
                      size={20}
                      color={colors.primaryForeground}
                      strokeWidth={2.2}
                    />
                  </Button>
                </View>

                {settings.quickPhrases.length > 0 ? (
                  <ListGroup>
                    {settings.quickPhrases.map((phrase, idx) => (
                      <View
                        key={`${idx}-${phrase}`}
                        className="flex-row items-center justify-between gap-3 px-4 py-3"
                      >
                        <Text className="flex-1 text-sm">{phrase}</Text>
                        <Pressable
                          onPress={() => removePhrase(idx)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel="حذف جمله آماده"
                          className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-2"
                        >
                          <Trash2
                            size={16}
                            color={colors.mutedForeground}
                            strokeWidth={1.85}
                          />
                        </Pressable>
                      </View>
                    ))}
                  </ListGroup>
                ) : null}
              </View>
            </Section>

            {/* 6. Offline ASR Model */}
            <Section title="موتور آفلاین گفتار">
              <Card className="gap-4">
                <View className="gap-3">
                  {ASR_MODELS.map((m, idx) => {
                    const active = settings.selectedModelId === m.id;
                    return (
                      <View key={m.id} className="gap-3">
                        {idx > 0 ? <View className="h-px bg-border" /> : null}
                        <View
                          className={cn(
                            'gap-1',
                            m.comingSoon && 'opacity-55',
                          )}
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <Text className="flex-1 font-semibold">
                              {m.nameFa}
                            </Text>
                            {active && modelReady ? (
                              <Badge variant="success">
                                <Text>
                                  {modelSource === 'asset'
                                    ? 'داخلی'
                                    : 'نصب‌شده'}
                                </Text>
                              </Badge>
                            ) : m.comingSoon ? (
                              <Badge variant="outline">
                                <Text>به‌زودی</Text>
                              </Badge>
                            ) : null}
                          </View>
                          <Text variant="caption" className="leading-5">
                            {m.descriptionFa}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>

                <View className="h-px bg-border" />

                <View className="gap-2">
                  <Text variant="caption" className="font-medium">
                    حالت تشخیص گفتار
                  </Text>
                  <Segmented
                    value={settings.decodingMethod}
                    onChange={(decodingMethod) =>
                      onUpdateSettings({ decodingMethod })
                    }
                    segments={[
                      { value: 'greedy_search', label: 'سریع‌تر' },
                      {
                        value: 'modified_beam_search',
                        label: 'دقیق‌تر (Beam)',
                      },
                    ]}
                  />
                </View>

                {modelReady && modelSource === 'file' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={handleDeleteModel}
                  >
                    <Trash2
                      size={15}
                      color={colors.destructive}
                      strokeWidth={1.85}
                    />
                    <Text className="text-destructive">
                      حذف فایل مدل دانلودشده
                    </Text>
                  </Button>
                ) : null}
              </Card>
            </Section>
          </View>
        </ScrollView>
      </SafeAreaView>
    </FullSheet>
  );
};

function ToggleRow({
  label,
  value,
  onChange,
  padded,
}: {
  label: string;
  value: boolean;
  onChange: (val: boolean) => void;
  padded?: boolean;
}) {
  return (
    <View
      className={cn(
        'flex-row items-center justify-between gap-3',
        padded ? 'px-4 py-3.5' : 'py-1',
      )}
    >
      <Text className="flex-1 text-sm">{label}</Text>
      <Switch value={value} onChange={onChange} />
    </View>
  );
}
