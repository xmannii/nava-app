import * as Haptics from 'expo-haptics';
import {
  BellRing,
  Check,
  Eye,
  EyeOff,
  Headphones,
  Layers,
  Mic,
  PictureInPicture2,
  Square,
} from 'lucide-react-native';
import * as React from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';

import {
  getLiveCaptionCapabilities,
  requestNotificationPermission,
  requestOverlayPermission,
  setFloatingOverlayVisible,
  type LiveCaptionCapabilities,
} from '@/asr/liveCaptionService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScreenHeader } from '@/components/ui/screen-header';
import { FullSheet } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { CONTENT } from '@/lib/theme';
import { useSafePadding, useThemeColors } from '@/lib/theme-context';
import { cn } from '@/lib/utils';

interface Props {
  visible: boolean;
  modelReady: boolean;
  bgRunning: boolean;
  bgMode: 'idle' | 'mic' | 'internal';
  bgOverlayVisible: boolean;
  onStartBackgroundMic: (showOverlay: boolean) => Promise<void>;
  onStartInternalAudio: (showOverlay: boolean) => Promise<void>;
  onStopBackground: () => Promise<void>;
  onNotify: (message: string) => void;
  onClose: () => void;
}

type AudioSourceChoice = 'mic' | 'internal';

export const FloatingModeModal: React.FC<Props> = ({
  visible,
  modelReady,
  bgRunning,
  bgMode,
  bgOverlayVisible,
  onStartBackgroundMic,
  onStartInternalAudio,
  onStopBackground,
  onNotify,
  onClose,
}) => {
  const colors = useThemeColors();
  const safe = useSafePadding();
  const [caps, setCaps] = React.useState<LiveCaptionCapabilities | null>(null);
  const [source, setSource] = React.useState<AudioSourceChoice>('internal');
  const [preferOverlay, setPreferOverlay] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const refreshCaps = React.useCallback(async () => {
    const next = await getLiveCaptionCapabilities();
    setCaps(next);
  }, []);

  React.useEffect(() => {
    if (visible) {
      void refreshCaps();
      if (bgRunning && (bgMode === 'mic' || bgMode === 'internal')) {
        setSource(bgMode);
      }
    }
  }, [visible, bgRunning, bgMode, bgOverlayVisible, refreshCaps]);

  React.useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshCaps();
      }
    });
    return () => sub.remove();
  }, [visible, refreshCaps]);

  const handleGrantOverlay = async () => {
    void Haptics.selectionAsync();
    const already = await requestOverlayPermission();
    if (already) {
      await refreshCaps();
    } else {
      onNotify('در صفحه تنظیمات اندروید، اجازه «نوا» را روشن کنید و برگردید');
    }
  };

  const handleGrantNotifications = async () => {
    void Haptics.selectionAsync();
    const granted = await requestNotificationPermission();
    await refreshCaps();
    if (granted) {
      onNotify('دسترسی اعلان فعال شد');
    }
  };

  const handleStart = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await requestNotificationPermission();
      const showOverlay = preferOverlay && Boolean(caps?.overlayGranted);
      if (source === 'internal') {
        await onStartInternalAudio(showOverlay);
      } else {
        await onStartBackgroundMic(showOverlay);
      }
      await refreshCaps();
    } finally {
      setBusy(false);
    }
  };

  const handleToggleOverlayLive = async () => {
    void Haptics.selectionAsync();
    if (!caps?.overlayGranted) {
      await handleGrantOverlay();
      return;
    }
    await setFloatingOverlayVisible(!bgOverlayVisible);
    await refreshCaps();
  };

  const overlayGranted = caps?.overlayGranted ?? false;
  const notificationGranted = caps?.notificationGranted ?? true;
  const internalSupported = caps?.internalAudioSupported !== false;

  const isSelectedModeRunning = bgRunning && bgMode === source;

  return (
    <FullSheet open={visible} onClose={onClose}>
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <ScreenHeader
          title="زیرنویس روی صفحه"
          subtitle="زیرنویس زنده روی همه برنامه‌ها و در پس‌زمینه"
          onBack={onClose}
        />

        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-6 pt-2"
          showsVerticalScrollIndicator={false}
        >
          <View className={cn('gap-4', CONTENT)}>
            {/* Active Live Control Card (shown only when running) */}
            {bgRunning ? (
              <View className="gap-3 rounded-2xl border border-primary/40 bg-hero p-4">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-2">
                    <View
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: '#E59A1A' }}
                    />
                    <Text className="text-sm font-bold text-hero-foreground">
                      {bgMode === 'internal'
                        ? 'صدای داخلی گوشی فعال است'
                        : 'میکروفون پس‌زمینه فعال است'}
                    </Text>
                  </View>
                  <Badge variant="success">
                    <Text>زنده</Text>
                  </Badge>
                </View>

                <View className="flex-row gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onPress={handleToggleOverlayLive}
                  >
                    {bgOverlayVisible ? (
                      <EyeOff
                        size={15}
                        color={colors.foreground}
                        strokeWidth={2}
                      />
                    ) : (
                      <Eye
                        size={15}
                        color={colors.foreground}
                        strokeWidth={2}
                      />
                    )}
                    <Text>
                      {bgOverlayVisible ? 'مخفی کردن پنجره' : 'نمایش پنجره'}
                    </Text>
                  </Button>

                  <Button
                    variant="destructive"
                    size="sm"
                    className="flex-1"
                    onPress={() => void onStopBackground()}
                  >
                    <Square size={14} color="#FFFFFF" fill="#FFFFFF" />
                    <Text>توقف</Text>
                  </Button>
                </View>
              </View>
            ) : null}

            {/* Slim missing-permission banner (auto-hides once granted) */}
            {!overlayGranted || !notificationGranted ? (
              <Card className="gap-3">
                {!overlayGranted ? (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1 gap-0.5">
                      <Text className="text-sm font-semibold">
                        اجازه نمایش روی برنامه‌ها
                      </Text>
                      <Text variant="caption">
                        برای نمایش پنجره زیرنویس روی تلگرام و یوتیوب
                      </Text>
                    </View>
                    <Button size="sm" onPress={handleGrantOverlay}>
                      <Text>فعالسازی</Text>
                    </Button>
                  </View>
                ) : null}

                {!overlayGranted && !notificationGranted ? (
                  <View className="h-px bg-border" />
                ) : null}

                {!notificationGranted ? (
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1 gap-0.5">
                      <Text className="text-sm font-semibold">
                        اجازه اعلان پس‌زمینه
                      </Text>
                      <Text variant="caption">
                        برای هشدار نام شما در حالت قفل صفحه
                      </Text>
                    </View>
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={handleGrantNotifications}
                    >
                      <BellRing
                        size={14}
                        color={colors.foreground}
                        strokeWidth={2}
                      />
                      <Text>اجازه</Text>
                    </Button>
                  </View>
                ) : null}
              </Card>
            ) : null}

            {/* Clean 2-Card Audio Source Picker */}
            <View className="gap-2.5">
              <Text variant="caption" className="font-semibold">
                منبع صدا را انتخاب کنید
              </Text>

              <View className="flex-row gap-2.5">
                {/* Internal Phone Audio */}
                <Pressable
                  onPress={() => {
                    if (!internalSupported) return;
                    void Haptics.selectionAsync();
                    setSource('internal');
                  }}
                  disabled={!internalSupported}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: source === 'internal' }}
                  style={{
                    borderColor:
                      source === 'internal' ? colors.primary : colors.border,
                    borderWidth: source === 'internal' ? 2 : 1,
                  }}
                  className={cn(
                    'flex-1 gap-3 rounded-2xl bg-card p-4 active:opacity-85',
                    !internalSupported && 'opacity-45',
                  )}
                >
                  <View className="flex-row items-center justify-between">
                    <View
                      className="h-10 w-10 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor:
                          source === 'internal'
                            ? 'rgba(229, 154, 26, 0.2)'
                            : colors.surface2,
                      }}
                    >
                      <Headphones
                        size={20}
                        color={
                          source === 'internal' ? '#E59A1A' : colors.foreground
                        }
                        strokeWidth={2}
                      />
                    </View>
                    {source === 'internal' ? (
                      <View className="h-5 w-5 items-center justify-center rounded-full bg-primary">
                        <Check
                          size={12}
                          color={colors.primaryForeground}
                          strokeWidth={3}
                        />
                      </View>
                    ) : null}
                  </View>

                  <View className="gap-1">
                    <Text className="text-sm font-bold">صدای گوشی</Text>
                    <Text variant="caption" className="leading-5">
                      یوتیوب، اینستاگرام، ویس تلگرام و ویدیو
                    </Text>
                  </View>
                </Pressable>

                {/* Microphone / Room */}
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSource('mic');
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: source === 'mic' }}
                  style={{
                    borderColor:
                      source === 'mic' ? colors.primary : colors.border,
                    borderWidth: source === 'mic' ? 2 : 1,
                  }}
                  className="flex-1 gap-3 rounded-2xl bg-card p-4 active:opacity-85"
                >
                  <View className="flex-row items-center justify-between">
                    <View
                      className="h-10 w-10 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor:
                          source === 'mic'
                            ? 'rgba(229, 154, 26, 0.2)'
                            : colors.surface2,
                      }}
                    >
                      <Mic
                        size={20}
                        color={source === 'mic' ? '#E59A1A' : colors.foreground}
                        strokeWidth={2}
                      />
                    </View>
                    {source === 'mic' ? (
                      <View className="h-5 w-5 items-center justify-center rounded-full bg-primary">
                        <Check
                          size={12}
                          color={colors.primaryForeground}
                          strokeWidth={3}
                        />
                      </View>
                    ) : null}
                  </View>

                  <View className="gap-1">
                    <Text className="text-sm font-bold">میکروفون اطراف</Text>
                    <Text variant="caption" className="leading-5">
                      گفتگو در پس‌زمینه و هشدار نام شما
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>

            {/* Compact Floating Window Switch + Short Note */}
            <Card className="gap-3">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1 flex-row items-center gap-2.5">
                  <PictureInPicture2
                    size={18}
                    color={colors.mutedForeground}
                    strokeWidth={1.9}
                  />
                  <Text className="flex-1 text-sm font-medium">
                    نمایش پنجره شناور روی صفحه
                  </Text>
                </View>
                <Switch
                  value={preferOverlay && overlayGranted}
                  onChange={(v) => {
                    if (v && !overlayGranted) {
                      void handleGrantOverlay();
                    } else {
                      setPreferOverlay(v);
                    }
                  }}
                />
              </View>

              <View className="h-px bg-border" />

              <Text variant="caption" className="leading-5">
                {source === 'internal'
                  ? 'صدای ویدیوها و ویس‌های داخل گوشی کاملاً آفلاین زیرنویس می‌شود. (تماس تلفنی به دلیل محدودیت امنیتی اندروید پشتیبانی نمی‌شود.)'
                  : 'حتی با خروج از برنامه یا قفل صفحه، نوا به شنیدن ادامه می‌دهد و با شنیده شدن نام یا کلمات کلیدی لرزش و اعلان فوری می‌فرستد.'}
              </Text>
            </Card>
          </View>
        </ScrollView>

        {/* Sticky Primary Bottom CTA */}
        <View className={cn('px-5 pb-3 pt-2', CONTENT)}>
          <Button
            size="lg"
            disabled={!modelReady || busy}
            variant={isSelectedModeRunning ? 'destructive' : 'default'}
            onPress={
              isSelectedModeRunning
                ? () => void onStopBackground()
                : handleStart
            }
          >
            {isSelectedModeRunning ? (
              <Square size={16} color="#FFFFFF" fill="#FFFFFF" />
            ) : source === 'internal' ? (
              <Layers
                size={19}
                color={colors.primaryForeground}
                strokeWidth={2}
              />
            ) : (
              <Mic
                size={19}
                color={colors.primaryForeground}
                strokeWidth={2}
              />
            )}
            <Text>
              {busy
                ? source === 'internal'
                  ? 'منتظر تایید اندروید...'
                  : 'در حال شروع...'
                : isSelectedModeRunning
                  ? 'توقف زیرنویس روی صفحه'
                  : source === 'internal'
                    ? 'شروع زیرنویس صدای گوشی'
                    : 'شروع زیرنویس با میکروفون'}
            </Text>
          </Button>
        </View>
      </View>
    </FullSheet>
  );
};
