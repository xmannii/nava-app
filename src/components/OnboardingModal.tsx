import * as Haptics from 'expo-haptics';
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Mic,
  PictureInPicture2,
  Plus,
  WifiOff,
  X,
  Zap,
} from 'lucide-react-native';
import * as React from 'react';
import {
  AppState,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  Text as RNText,
  View,
} from 'react-native';

import {
  getLiveCaptionCapabilities,
  requestNotificationPermission,
  requestOverlayPermission,
} from '@/asr/liveCaptionService';
import { AmbientBackdrop } from '@/components/AmbientBackdrop';
import { NavaMark } from '@/components/NavaMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { FullSheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { CONTENT, LINE_SPACING_MULTIPLIER, THEME_LIST } from '@/lib/theme';
import { useSafePadding, useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';
import type { AppSettings } from '@/types';

interface Props {
  visible: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onComplete: () => void;
}

const TOTAL_STEPS = 4;

const SIZE_PRESETS: Array<{ label: string; size: number }> = [
  { label: 'کوچک', size: 22 },
  { label: 'متوسط', size: 28 },
  { label: 'بزرگ', size: 36 },
  { label: 'خیلی بزرگ', size: 46 },
];

export const OnboardingModal: React.FC<Props> = ({
  visible,
  settings,
  onUpdateSettings,
  onComplete,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();
  const [step, setStep] = React.useState(0);
  const [nameInput, setNameInput] = React.useState('');
  const [requestingMic, setRequestingMic] = React.useState(false);
  const [overlayGranted, setOverlayGranted] = React.useState(false);

  const refreshOverlayCap = React.useCallback(async () => {
    const caps = await getLiveCaptionCapabilities();
    setOverlayGranted(caps.overlayGranted);
  }, []);

  React.useEffect(() => {
    if (visible) {
      setStep(0);
      setNameInput('');
      setRequestingMic(false);
      void refreshOverlayCap();
    }
  }, [visible, refreshOverlayCap]);

  React.useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshOverlayCap();
      }
    });
    return () => sub.remove();
  }, [visible, refreshOverlayCap]);

  const addKeyword = () => {
    const kw = nameInput.trim();
    if (!kw) return;
    if (!settings.keywords.includes(kw)) {
      void Haptics.selectionAsync();
      onUpdateSettings({ keywords: [kw, ...settings.keywords] });
    }
    setNameInput('');
  };

  const removeKeyword = (kw: string) => {
    void Haptics.selectionAsync();
    onUpdateSettings({
      keywords: settings.keywords.filter((k) => k !== kw),
    });
  };

  const handleFinish = async (askMic: boolean) => {
    // Save any typed name the user didn't tap "+" on yet
    const pendingName = nameInput.trim();
    if (pendingName && !settings.keywords.includes(pendingName)) {
      onUpdateSettings({ keywords: [pendingName, ...settings.keywords] });
    }

    if (askMic && Platform.OS === 'android') {
      setRequestingMic(true);
      try {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'دسترسی میکروفون برای نوا',
            message:
              'نوا برای تبدیل گفتار زنده اطراف به زیرنویس کاملاً آفلاین به میکروفون نیاز دارد.',
            buttonPositive: 'اجازه دادن',
            buttonNegative: 'بعداً',
          },
        );
        await requestNotificationPermission();
      } catch {
        // Non-fatal: permission will be requested again when user taps Start
      } finally {
        setRequestingMic(false);
      }
    }

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  const goNext = () => {
    void Haptics.selectionAsync();
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    } else {
      void handleFinish(true);
    }
  };

  const goBack = () => {
    if (step > 0) {
      void Haptics.selectionAsync();
      setStep((s) => s - 1);
    }
  };

  return (
    <FullSheet open={visible} onClose={() => void handleFinish(false)}>
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <AmbientBackdrop
          isListening={false}
          reducedMotion={settings.reducedMotion}
        />

        {/* Top Progress Bar + Skip */}
        <View
          className={cn(
            'flex-row items-center justify-between px-5 pb-2 pt-3',
            CONTENT,
          )}
        >
          <View className="flex-row items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <View
                key={idx}
                className={cn(
                  'h-1.5 rounded-full',
                  idx === step
                    ? 'w-8 bg-primary'
                    : idx < step
                      ? 'w-4 bg-primary/50'
                      : 'w-4 bg-surface-3',
                )}
              />
            ))}
          </View>

          <Pressable
            onPress={() => void handleFinish(false)}
            accessibilityRole="button"
            accessibilityLabel="رد کردن راهنمای شروع"
            className="h-10 items-center justify-center rounded-full px-3 active:bg-surface-2"
          >
            <Text variant="muted" className="text-xs font-semibold">
              رد شدن
            </Text>
          </Pressable>
        </View>

        {/* Step Content */}
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-5 py-4"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className={cn('gap-6', CONTENT)}>
            {/* STEP 0: Welcome & Mission */}
            {step === 0 ? (
              <View className="gap-6">
                <View className="items-start gap-2.5">
                  <View
                    className="h-14 w-14 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: '#E59A1A' }}
                  >
                    <NavaMark size={34} color="#160D00" />
                  </View>
                  <Text variant="h1" className="mt-2">
                    به نوا خوش آمدید
                  </Text>
                  <Text
                    variant="muted"
                    className="text-sm leading-7 text-foreground/80"
                  >
                    زیرنویس زنده و کاملاً آفلاین فارسی برای گفتگوهای روزمره —
                    ساخته‌شده توسط گروه نیمروز، ویژه همراهی با دوستان ناشنوا و
                    کم‌شنوا.
                  </Text>
                </View>

                <View className="gap-3">
                  <FeatureRow
                    icon={WifiOff}
                    title="۱۰۰٪ آفلاین روی گوشی"
                    description="صدای شما هرگز به اینترنت یا هیچ سروری ارسال نمی‌شود."
                  />
                  <FeatureRow
                    icon={PictureInPicture2}
                    title="زیرنویس روی همه برنامه‌ها"
                    description="زیرنویس زنده برای گفتگوی اطراف، یوتیوب، اینستاگرام و ویس تلگرام — حتی در پس‌زمینه."
                  />
                  <FeatureRow
                    icon={Bell}
                    title="هشدار نام و کلمات مهم"
                    description="هر وقت نام شما صدا زده شود، حتی در حالت قفل صفحه با لرزش و اعلان مطلع می‌شوید."
                  />
                </View>
              </View>
            ) : null}

            {/* STEP 1: Interactive Readability & Theme Setup */}
            {step === 1 ? (
              <View className="gap-5">
                <View className="gap-1.5">
                  <Text variant="h2">راحت‌ترین حالت خواندن</Text>
                  <Text variant="muted" className="text-sm leading-6">
                    تم و اندازه زیرنویس را همین الان تنظیم کنید. هر زمان بخواهید
                    قابل تغییر است.
                  </Text>
                </View>

                {/* Live Caption Sample */}
                <View className="rounded-2xl border border-border bg-card p-4">
                  <RNText
                    style={{
                      width: '100%',
                      fontFamily: 'Dastkhat',
                      fontWeight: '500',
                      color: colors.foreground,
                      fontSize: Math.min(36, settings.fontSize),
                      lineHeight: Math.round(
                        Math.min(36, settings.fontSize) *
                          LINE_SPACING_MULTIPLIER[settings.lineSpacing],
                      ),
                      textAlign: 'left',
                    }}
                  >
                    سلام، نوبت شما شماره دوازده است.
                  </RNText>
                </View>

                {/* Theme Swatches */}
                <View className="gap-2">
                  <Text variant="caption" className="font-semibold">
                    ظاهر صفحه
                  </Text>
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
                          className="flex-1 gap-3 rounded-xl p-3.5"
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
                </View>

                {/* Font Size Presets */}
                <View className="gap-2">
                  <Text variant="caption" className="font-semibold">
                    اندازه متن زیرنویس
                  </Text>
                  <View className="flex-row gap-1.5">
                    {SIZE_PRESETS.map((preset) => {
                      const selected = settings.fontSize === preset.size;
                      return (
                        <Pressable
                          key={preset.size}
                          onPress={() => {
                            void Haptics.selectionAsync();
                            onUpdateSettings({ fontSize: preset.size });
                          }}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          className={cn(
                            'h-11 flex-1 items-center justify-center rounded-xl',
                            selected
                              ? 'bg-primary'
                              : 'bg-surface-2 active:bg-surface-3',
                          )}
                        >
                          <Text
                            className={cn(
                              'text-xs',
                              selected
                                ? 'font-bold text-primary-foreground'
                                : 'font-medium text-foreground',
                            )}
                          >
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            ) : null}

            {/* STEP 2: Decoding Speed vs Accuracy based on phone performance */}
            {step === 2 ? (
              <View className="gap-5">
                <View className="gap-1.5">
                  <Text variant="h2">قدرت پردازش گوشی شما چقدر است؟</Text>
                  <Text variant="muted" className="text-sm leading-6">
                    حالت تشخیص گفتار را بر اساس گوشی خود انتخاب کنید. هر زمان
                    بخواهید از بخش «سیستم» در تنظیمات قابل تغییر است.
                  </Text>
                </View>

                <View className="gap-3">
                  {(
                    [
                      {
                        value: 'greedy_search' as const,
                        title: 'حالت سریع و سبک',
                        badge: 'پیشنهادی برای اکثر گوشی‌ها',
                        description:
                          'مناسب گوشی‌های معمولی و قدیمی‌تر · پاسخ فوری، روان و با مصرف باتری کمتر.',
                        Icon: Zap,
                      },
                      {
                        value: 'modified_beam_search' as const,
                        title: 'حالت دقیق‌تر (Beam)',
                        badge: 'برای گوشی‌های جدید و قوی',
                        description:
                          'اگر گوشی شما جدید و پرسرعت است، این حالت دقت بالاتری در تشخیص کلمات دارد.',
                        Icon: Cpu,
                      },
                    ] as const
                  ).map(({ value, title, badge, description, Icon }) => {
                    const selected = settings.decodingMethod === value;
                    return (
                      <Pressable
                        key={value}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          onUpdateSettings({ decodingMethod: value });
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        style={{
                          borderColor: selected ? colors.primary : colors.border,
                          borderWidth: selected ? 2 : 1,
                        }}
                        className="gap-3 rounded-2xl bg-card p-4 active:opacity-85"
                      >
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="flex-row items-center gap-2.5">
                            <View
                              className={cn(
                                'h-10 w-10 items-center justify-center rounded-xl',
                                selected ? 'bg-primary' : 'bg-surface-2',
                              )}
                            >
                              <Icon
                                size={19}
                                color={
                                  selected
                                    ? colors.primaryForeground
                                    : colors.foreground
                                }
                                strokeWidth={2}
                              />
                            </View>
                            <View className="gap-0.5">
                              <Text className="text-sm font-bold">{title}</Text>
                              <Text variant="caption" className="font-medium">
                                {badge}
                              </Text>
                            </View>
                          </View>

                          {selected ? (
                            <View className="h-6 w-6 items-center justify-center rounded-full bg-primary">
                              <Check
                                size={13}
                                color={colors.primaryForeground}
                                strokeWidth={3}
                              />
                            </View>
                          ) : (
                            <View className="h-6 w-6 rounded-full border border-border" />
                          )}
                        </View>

                        <Text variant="muted" className="text-xs leading-6">
                          {description}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* STEP 3: Name Alert & Mic Permission */}
            {step === 3 ? (
              <View className="gap-5">
                <View className="gap-1.5">
                  <Text variant="h2">نام شما را صدا زدند؟</Text>
                  <Text variant="muted" className="text-sm leading-6">
                    نام خود را اضافه کنید تا هر وقت در گفتگو شنیده شد، گوشی با
                    لرزش و نور حاشیه صفحه به شما خبر دهد.
                  </Text>
                </View>

                <Card className="gap-3.5">
                  <View className="flex-row items-center gap-2">
                    <Input
                      value={nameInput}
                      onChangeText={setNameInput}
                      onSubmitEditing={addKeyword}
                      placeholder="نام خود را بنویسید (اختیاری)..."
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
                          accessibilityLabel={`حذف ${kw}`}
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
                          <X
                            size={13}
                            color={colors.keywordFg}
                            strokeWidth={2.5}
                          />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </Card>

                <Card className="gap-3">
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1 flex-row items-center gap-3">
                      <View className="h-9 w-9 items-center justify-center rounded-xl bg-surface-2">
                        <PictureInPicture2
                          size={18}
                          color={colors.foreground}
                          strokeWidth={1.9}
                        />
                      </View>
                      <View className="flex-1 gap-0.5">
                        <Text className="text-sm font-semibold">
                          زیرنویس روی برنامه‌ها (اختیاری)
                        </Text>
                        <Text variant="caption">
                          برای پنجره شناور روی یوتیوب، تلگرام و...
                        </Text>
                      </View>
                    </View>
                    {overlayGranted ? (
                      <Badge variant="success">
                        <Check size={12} color={colors.success} strokeWidth={3} />
                        <Text>فعال</Text>
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => {
                          void Haptics.selectionAsync();
                          void requestOverlayPermission().then((ok) => {
                            if (ok) void refreshOverlayCap();
                          });
                        }}
                      >
                        <Text>فعالسازی</Text>
                      </Button>
                    )}
                  </View>

                  <View className="h-px bg-border" />

                  <View className="flex-row items-start gap-3">
                    <View className="h-9 w-9 items-center justify-center rounded-xl bg-surface-2">
                      <Mic
                        size={18}
                        color={colors.foreground}
                        strokeWidth={1.9}
                      />
                    </View>
                    <View className="flex-1 gap-0.5">
                      <Text className="text-sm font-semibold">
                        دسترسی میکروفون و اعلان
                      </Text>
                      <Text variant="muted" className="text-xs leading-5">
                        در مرحله آخر برای شروع زیرنویس زنده و هشدار پس‌زمینه
                        درخواست می‌شود. تمام پردازش روی گوشی است.
                      </Text>
                    </View>
                  </View>
                </Card>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Bottom Navigation Bar */}
        <View className={cn('px-5 pb-3 pt-2', CONTENT)}>
          <View className="flex-row items-center gap-2.5">
            {step > 0 ? (
              <Button
                variant="secondary"
                className="h-14 px-4"
                onPress={goBack}
                accessibilityLabel="مرحله قبل"
              >
                <ChevronRight
                  size={20}
                  color={colors.foreground}
                  strokeWidth={2}
                />
                <Text>قبلی</Text>
              </Button>
            ) : null}

            <Button
              size="lg"
              className="flex-1"
              disabled={requestingMic}
              onPress={goNext}
            >
              <Text>
                {step < TOTAL_STEPS - 1
                  ? 'ادامه'
                  : requestingMic
                    ? 'در حال آماده‌سازی...'
                    : 'اجازه میکروفون و شروع'}
              </Text>
              {step < TOTAL_STEPS - 1 ? (
                <ChevronLeft
                  size={20}
                  color={colors.primaryForeground}
                  strokeWidth={2.1}
                />
              ) : null}
            </Button>
          </View>
        </View>
      </View>
    </FullSheet>
  );
};

function FeatureRow({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
  title: string;
  description: string;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-start gap-3.5 rounded-2xl border border-border bg-card/85 p-4">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-surface-2">
        <Icon size={19} color={colors.foreground} strokeWidth={1.9} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-bold">{title}</Text>
        <Text variant="muted" className="text-xs leading-5">
          {description}
        </Text>
      </View>
    </View>
  );
}
