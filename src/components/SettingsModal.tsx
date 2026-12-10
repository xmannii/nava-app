import * as Haptics from 'expo-haptics';
import {
  Bell,
  Check,
  Cpu,
  ExternalLink,
  Globe,
  Heart,
  Info,
  Minus,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Type,
  Vibrate,
  X,
} from 'lucide-react-native';
import * as React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
} from 'react-native';

import appConfig from '../../app.json';

import { requestAddQuickSettingsTile } from '@/asr/liveCaptionService';
import { ASR_MODELS } from '@/asr/models';
import { NavaMark } from '@/components/NavaMark';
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
import { useSafePadding, useThemeColors } from '@/lib/theme-context';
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
  onReplayOnboarding: () => void;
  onNotify: (message: string) => void;
  onClose: () => void;
}

const LINE_SPACING_SEGMENTS: Array<{ value: LineSpacingPreset; label: string }> = [
  { value: 'compact', label: 'فشرده' },
  { value: 'comfortable', label: 'راحت' },
  { value: 'spacious', label: 'خیلی باز' },
];

type SettingsTabId = 'display' | 'alerts' | 'system' | 'about';

const SETTINGS_TABS: Array<{
  id: SettingsTabId;
  label: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { id: 'display', label: 'نمایش', Icon: Type },
  { id: 'alerts', label: 'هشدارها', Icon: Bell },
  { id: 'system', label: 'سیستم', Icon: Cpu },
  { id: 'about', label: 'درباره', Icon: Info },
];

const APP_VERSION = appConfig.expo.version ?? '1.0.0';
const NIMRUZ_URL = 'https://nimruz.site';
const SHENAVA_HF_URL = 'https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6-sherpa-onnx';

export const SettingsModal: React.FC<Props> = ({
  visible,
  settings,
  modelReady,
  modelSource,
  onUpdateSettings,
  onDeleteLocalModel,
  onReplayOnboarding,
  onNotify,
  onClose,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();
  const [activeTab, setActiveTab] = React.useState<SettingsTabId>('display');
  const [newKeyword, setNewKeyword] = React.useState('');
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);

  const selectTab = (tab: SettingsTabId) => {
    if (tab === activeTab) return;
    void Haptics.selectionAsync();
    setActiveTab(tab);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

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

  const handleAddQuickTile = async () => {
    void Haptics.selectionAsync();
    const result = await requestAddQuickSettingsTile();
    if (result === 'added') {
      onNotify('دکمه «زیرنویس نوا» به نوار سریع اندروید اضافه شد');
    } else if (result === 'already_added') {
      onNotify('دکمه «زیرنویس نوا» قبلاً به نوار سریع اضافه شده است');
    } else if (result === 'manual') {
      onNotify(
        'نوار بالای گوشی را دو بار پایین بکشید، «ویرایش» را بزنید و «زیرنویس نوا» را اضافه کنید',
      );
    }
  };

  return (
    <FullSheet open={visible} onClose={onClose}>
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <ScreenHeader title="تنظیمات" onBack={onClose} />

        {/* Sticky 4-tab navigation bar */}
        <View className="border-b border-border/60 px-5 pb-3 pt-1">
          <View className={cn(CONTENT, 'flex-row gap-1.5 rounded-2xl bg-surface-2 p-1')}>
            {SETTINGS_TABS.map(({ id, label, Icon }) => {
              const selected = activeTab === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => selectTab(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  className={cn(
                    'flex-1 items-center justify-center gap-1 rounded-xl py-2.5',
                    selected ? 'bg-primary' : 'active:bg-surface-3',
                  )}
                >
                  <Icon
                    size={17}
                    color={
                      selected ? colors.primaryForeground : colors.mutedForeground
                    }
                    strokeWidth={selected ? 2.1 : 1.8}
                  />
                  <Text
                    className={cn(
                      'text-xs',
                      selected
                        ? 'font-semibold text-primary-foreground'
                        : 'font-medium text-muted-foreground',
                    )}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerClassName="px-5 pb-10 pt-2"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className={CONTENT}>
            {/* TAB 1: Display & Readability */}
            {activeTab === 'display' ? (
              <>
                <Section title="ظاهر" className="mt-2">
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
                              fontFamily: 'Dastkhat',
                              fontWeight: '600',
                              fontSize: 13,
                              color: t.foreground,
                              textAlign: 'left',
                            }}
                          >
                            {t.nameFa}
                          </RNText>
                        </Pressable>
                      );
                    })}
                  </View>
                </Section>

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
                          fontFamily: 'Dastkhat',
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
              </>
            ) : null}

            {/* TAB 2: Alerts & Haptics */}
            {activeTab === 'alerts' ? (
              <>
                <Section title="هشدار نام و کلمات کلیدی" className="mt-2">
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
                                fontFamily: 'Dastkhat',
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
                  </Card>
                </Section>

                <Section title="لرزش و اعلان بصری">
                  <ListGroup>
                    <ToggleRow
                      padded
                      label="لرزش ویژه هنگام شنیده شدن کلمه کلیدی"
                      value={settings.keywordVibration}
                      onChange={(v) => onUpdateSettings({ keywordVibration: v })}
                    />
                    <ToggleRow
                      padded
                      label="فلش بصری حاشیه صفحه"
                      value={settings.keywordScreenFlash}
                      onChange={(v) => onUpdateSettings({ keywordScreenFlash: v })}
                    />
                    <ToggleRow
                      padded
                      label="لرزش ملایم هنگام شروع صحبت"
                      value={settings.speechStartHaptic}
                      onChange={(v) => onUpdateSettings({ speechStartHaptic: v })}
                    />
                  </ListGroup>

                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onPress={() => triggerKeywordAlertHaptic()}
                  >
                    <Vibrate size={16} color={colors.foreground} strokeWidth={1.85} />
                    <Text>آزمایش لرزش هشدار</Text>
                  </Button>
                </Section>
              </>
            ) : null}

            {/* TAB 3: Offline Engine & System */}
            {activeTab === 'system' ? (
              <>
                <Section title="موتور آفلاین گفتار" className="mt-2">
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

                <Section title="رفتار برنامه و حریم خصوصی">
                  <ListGroup>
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
                      label="شروع خودکار شنیدن با باز کردن برنامه"
                      value={settings.autoStartListening}
                      onChange={(v) => onUpdateSettings({ autoStartListening: v })}
                    />
                    <ToggleRow
                      padded
                      label="کاهش انیمیشن‌ها"
                      value={settings.reducedMotion}
                      onChange={(v) => onUpdateSettings({ reducedMotion: v })}
                    />
                  </ListGroup>
                </Section>

                <Section title="شروع سریع اندروید">
                  <Card className="flex-row items-center justify-between gap-3">
                    <View className="flex-1 flex-row items-center gap-3">
                      <View className="h-9 w-9 items-center justify-center rounded-xl bg-surface-2">
                        <SlidersHorizontal
                          size={17}
                          color={colors.foreground}
                          strokeWidth={1.9}
                        />
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="text-sm font-semibold">
                          دکمه سریع نوار اعلان
                        </Text>
                        <Text variant="caption">
                          شروع زیرنویس با یک لمس از بالای صفحه
                        </Text>
                      </View>
                    </View>
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={handleAddQuickTile}
                    >
                      <Text>افزودن</Text>
                    </Button>
                  </Card>
                </Section>
              </>
            ) : null}

            {/* TAB 4: About Nava, Nimruz & Credits */}
            {activeTab === 'about' ? (
              <>
                {/* Hero Intro Card */}
                <View className="mt-4 gap-3 rounded-2xl border border-border bg-hero p-5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-3">
                      <View
                        className="h-11 w-11 items-center justify-center rounded-xl"
                        style={{ backgroundColor: '#E59A1A' }}
                      >
                        <NavaMark size={26} color="#160D00" />
                      </View>
                      <View className="gap-0.5">
                        <Text className="text-2xl font-extrabold text-hero-foreground">
                          نوا
                        </Text>
                        <Text className="text-xs font-medium text-hero-foreground/75">
                          زیرنویس زنده و کاملاً آفلاین فارسی
                        </Text>
                      </View>
                    </View>
                    <View className="rounded-full border border-hero-foreground/20 bg-hero-foreground/10 px-3 py-1">
                      <Text className="text-xs font-semibold text-hero-foreground">
                        نسخه {toPersianDigits(APP_VERSION)}
                      </Text>
                    </View>
                  </View>

                  <Text className="text-sm leading-6 text-hero-foreground/90">
                    نوا توسط گروه نیمروز ساخته شده تا گفتگوهای روزمره را برای
                    همه—به‌ویژه دوستان ناشنوا و کم‌شنوا—آسان‌تر، آرام‌تر و
                    دسترس‌پذیرتر کند. تمام پردازش صدا روی خود گوشی انجام می‌شود
                    و هیچ نیازی به اینترنت ندارد.
                  </Text>

                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      void Linking.openURL(NIMRUZ_URL);
                    }}
                    accessibilityRole="link"
                    accessibilityLabel="باز کردن وب‌سایت نیمروز"
                    className="mt-1 h-11 flex-row items-center justify-between rounded-xl border border-hero-foreground/20 bg-hero-foreground/10 px-4 active:opacity-80"
                  >
                    <View className="flex-row items-center gap-2">
                      <Globe
                        size={16}
                        color={colors.heroForeground}
                        strokeWidth={1.9}
                      />
                      <Text className="text-sm font-semibold text-hero-foreground">
                        nimruz.site
                      </Text>
                    </View>
                    <ExternalLink
                      size={15}
                      color={colors.heroForeground}
                      strokeWidth={1.9}
                    />
                  </Pressable>
                </View>

                {/* Credits & Special Thanks to Reza (Shenava) */}
                <Section title="قدردانی ویژه">
                  <Card className="gap-3.5">
                    <View className="flex-row items-center gap-2.5">
                      <View className="h-9 w-9 items-center justify-center rounded-full bg-surface-2">
                        <Heart
                          size={17}
                          color={colors.destructive}
                          strokeWidth={2}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="text-sm font-bold">
                          سپاس صمیمانه از رضا (سازنده شنوا)
                        </Text>
                        <Text variant="caption">
                          مدل بازمتن Shenava-Rizeh
                        </Text>
                      </View>
                    </View>

                    <Text variant="muted" className="text-xs leading-6">
                      از رضا (Reza2kn) برای ساخت و انتشار رایگان مدل فارسی
                      «شنوا ریزه» بی‌نهایت سپاسگزاریم. تلاش ارزشمند او در ارائه
                      یک مدل سریع، دقیق و سبک فارسی، اجرای زیرنویس زنده و کاملاً
                      آفلاین روی موبایل را برای جامعه فارسی‌زبان ممکن کرد.
                    </Text>

                    <Pressable
                      onPress={() => {
                        void Haptics.selectionAsync();
                        void Linking.openURL(SHENAVA_HF_URL);
                      }}
                      accessibilityRole="link"
                      accessibilityLabel="مشاهده صفحه مدل شنوا در Hugging Face"
                      className="h-10 flex-row items-center justify-between rounded-xl bg-surface-2 px-3.5 active:bg-surface-3"
                    >
                      <Text className="text-xs font-semibold text-foreground">
                        صفحه مدل Shenava-Rizeh در Hugging Face
                      </Text>
                      <ExternalLink
                        size={14}
                        color={colors.mutedForeground}
                        strokeWidth={2}
                      />
                    </Pressable>

                    <View className="h-px bg-border" />

                    <Text variant="caption" className="leading-5">
                      موتور اجرای آفلاین روی دستگاه با تکیه بر پروژه بازمتن
                      sherpa-onnx (k2-fsa) پیاده‌سازی شده است.
                    </Text>
                  </Card>
                </Section>

                {/* Privacy & Values */}
                <Section title="ارزش‌های ما">
                  <Card className="gap-2.5">
                    <View className="flex-row items-center gap-2">
                      <ShieldCheck
                        size={17}
                        color={colors.success}
                        strokeWidth={2}
                      />
                      <Text className="text-sm font-semibold">
                        ۱۰۰٪ رایگان، آفلاین و حافظ حریم خصوصی
                      </Text>
                    </View>
                    <Text variant="muted" className="text-xs leading-6">
                      صدای شما هرگز به هیچ سروری ارسال نمی‌شود. نوا بدون تبلیغات،
                      بدون ردیابی و بدون نیاز به حساب کاربری طراحی شده است.
                    </Text>
                  </Card>
                </Section>

                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onPress={onReplayOnboarding}
                >
                  <Text>نمایش دوباره راهنمای شروع</Text>
                </Button>

                <Text
                  variant="caption"
                  className="mt-5 text-center text-muted-foreground/80"
                >
                  ساخته‌شده با عشق توسط تیم نیمروز · nimruz.site
                </Text>
              </>
            ) : null}
          </View>
        </ScrollView>
      </View>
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
