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
  SlidersHorizontal,
  Square,
} from 'lucide-react-native';
import * as React from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';

import {
  getLiveCaptionCapabilities,
  requestAddQuickSettingsTile,
  requestNotificationPermission,
  requestOverlayPermission,
  setFloatingOverlayVisible,
  type LiveCaptionCapabilities,
} from '@/asr/liveCaptionService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Section } from '@/components/ui/section';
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
  const [preferOverlay, setPreferOverlay] = React.useState(true);
  const [busyMode, setBusyMode] = React.useState<'mic' | 'internal' | null>(
    null,
  );

  const refreshCaps = React.useCallback(async () => {
    const next = await getLiveCaptionCapabilities();
    setCaps(next);
  }, []);

  React.useEffect(() => {
    if (visible) {
      void refreshCaps();
    }
  }, [visible, bgRunning, bgMode, bgOverlayVisible, refreshCaps]);

  // Refresh permissions automatically when returning from Android Overlay settings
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

  const handleStartMic = async () => {
    if (busyMode) return;
    setBusyMode('mic');
    try {
      await requestNotificationPermission();
      const showOverlay = preferOverlay && Boolean(caps?.overlayGranted);
      await onStartBackgroundMic(showOverlay);
      await refreshCaps();
    } finally {
      setBusyMode(null);
    }
  };

  const handleStartInternal = async () => {
    if (busyMode) return;
    setBusyMode('internal');
    try {
      await requestNotificationPermission();
      const showOverlay = preferOverlay && Boolean(caps?.overlayGranted);
      await onStartInternalAudio(showOverlay);
      await refreshCaps();
    } finally {
      setBusyMode(null);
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

  const overlayGranted = caps?.overlayGranted ?? false;
  const notificationGranted = caps?.notificationGranted ?? true;

  return (
    <FullSheet open={visible} onClose={onClose}>
      <View
        className="flex-1 bg-background"
        style={{ paddingTop: safe.top, paddingBottom: safe.bottom }}
      >
        <ScreenHeader
          title="شناور و پس‌زمینه"
          subtitle="زیرنویس زنده روی همه برنامه‌ها و صدای داخلی گوشی"
          onBack={onClose}
        />

        <ScrollView
          className="flex-1"
          contentContainerClassName="px-5 pb-10 pt-1"
          showsVerticalScrollIndicator={false}
        >
          <View className={CONTENT}>
            {/* Active Running Banner */}
            {bgRunning ? (
              <View className="mt-2 gap-3 rounded-2xl border border-primary/40 bg-hero p-4">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-row items-center gap-2">
                    <View
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: '#E59A1A' }}
                    />
                    <Text className="text-sm font-bold text-hero-foreground">
                      {bgMode === 'internal'
                        ? 'زیرنویس صدای گوشی فعال است'
                        : 'شنیدن پس‌زمینه (میکروفون) فعال است'}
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

            {/* Permissions checklist (only shows action buttons when needed) */}
            <Section title="دسترسی‌های مورد نیاز" className="mt-3">
              <Card className="gap-3">
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold">
                      نمایش روی برنامه‌های دیگر
                    </Text>
                    <Text variant="caption">
                      برای نمایش پنجره شناور زیرنویس روی تلگرام، یوتیوب و...
                    </Text>
                  </View>
                  {overlayGranted ? (
                    <Badge variant="success">
                      <Check size={12} color={colors.success} strokeWidth={3} />
                      <Text>فعال</Text>
                    </Badge>
                  ) : (
                    <Button size="sm" onPress={handleGrantOverlay}>
                      <Text>فعالسازی</Text>
                    </Button>
                  )}
                </View>

                {!notificationGranted ? (
                  <>
                    <View className="h-px bg-border" />
                    <View className="flex-row items-center justify-between gap-3">
                      <View className="flex-1 gap-0.5">
                        <Text className="text-sm font-semibold">
                          اعلان و هشدار پس‌زمینه
                        </Text>
                        <Text variant="caption">
                          برای نمایش نوار وضعیت و هشدار نام شما در حالت قفل صفحه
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
                  </>
                ) : null}

                <View className="h-px bg-border" />

                <View className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 text-sm">
                    نمایش پنجره شناور هنگام شروع
                  </Text>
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
              </Card>
            </Section>

            {/* 1. Background Mic + Floating Overlay */}
            <Section title="شنیدن در پس‌زمینه (میکروفون)">
              <Card className="gap-3.5">
                <View className="flex-row items-start gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-surface-2">
                    <PictureInPicture2
                      size={20}
                      color={colors.foreground}
                      strokeWidth={1.9}
                    />
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-sm font-bold">
                      زیرنویس شناور و هشدار نام در پس‌زمینه
                    </Text>
                    <Text variant="muted" className="text-xs leading-5">
                      حتی وقتی از برنامه بیرون می‌روید یا صفحه را قفل می‌کنید،
                      نوا به شنیدن ادامه می‌دهد و با شنیده شدن نام یا کلمات مهم
                      شما لرزش و اعلان فوری می‌فرستد.
                    </Text>
                  </View>
                </View>

                <Button
                  disabled={!modelReady || busyMode !== null}
                  variant={
                    bgRunning && bgMode === 'mic' ? 'destructive' : 'default'
                  }
                  onPress={
                    bgRunning && bgMode === 'mic'
                      ? () => void onStopBackground()
                      : handleStartMic
                  }
                >
                  {bgRunning && bgMode === 'mic' ? (
                    <Square size={15} color="#FFFFFF" fill="#FFFFFF" />
                  ) : (
                    <Mic
                      size={18}
                      color={colors.primaryForeground}
                      strokeWidth={2}
                    />
                  )}
                  <Text>
                    {busyMode === 'mic'
                      ? 'در حال شروع...'
                      : bgRunning && bgMode === 'mic'
                        ? 'توقف حالت میکروفون پس‌زمینه'
                        : 'شروع زیرنویس شناور (میکروفون)'}
                  </Text>
                </Button>
              </Card>
            </Section>

            {/* 2. Internal System Audio Live Captioning */}
            <Section title="زیرنویس صدای داخلی گوشی">
              <Card className="gap-3.5">
                <View className="flex-row items-start gap-3">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: 'rgba(229, 154, 26, 0.16)' }}
                  >
                    <Headphones
                      size={20}
                      color="#E59A1A"
                      strokeWidth={2}
                    />
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-sm font-bold">
                      زیرنویس زنده برای یوتیوب، اینستاگرام و تلگرام
                    </Text>
                    <Text variant="muted" className="text-xs leading-5">
                      صدای داخل گوشی (ویدیو، ریلز، ویس تلگرام و پادکست) را
                      مستقیم و کاملاً آفلاین به زیرنویس فارسی تبدیل می‌کند.
                      (تماس تلفنی به دلیل محدودیت امنیتی اندروید پشتیبانی
                      نمی‌شود.)
                    </Text>
                  </View>
                </View>

                <Button
                  disabled={
                    !modelReady ||
                    busyMode !== null ||
                    caps?.internalAudioSupported === false
                  }
                  variant={
                    bgRunning && bgMode === 'internal'
                      ? 'destructive'
                      : 'default'
                  }
                  onPress={
                    bgRunning && bgMode === 'internal'
                      ? () => void onStopBackground()
                      : handleStartInternal
                  }
                >
                  {bgRunning && bgMode === 'internal' ? (
                    <Square size={15} color="#FFFFFF" fill="#FFFFFF" />
                  ) : (
                    <Layers
                      size={18}
                      color={colors.primaryForeground}
                      strokeWidth={2}
                    />
                  )}
                  <Text>
                    {busyMode === 'internal'
                      ? 'منتظر تایید اندروید...'
                      : bgRunning && bgMode === 'internal'
                        ? 'توقف زیرنویس صدای گوشی'
                        : 'شروع زیرنویس صدای داخلی گوشی'}
                  </Text>
                </Button>
              </Card>
            </Section>

            {/* 3. Android Quick Settings Tile */}
            <Section title="شروع سریع از نوار اعلان اندروید">
              <Card className="gap-3.5">
                <View className="flex-row items-start gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-surface-2">
                    <SlidersHorizontal
                      size={19}
                      color={colors.foreground}
                      strokeWidth={1.9}
                    />
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-sm font-bold">
                      دکمه «زیرنویس نوا» در نوار سریع
                    </Text>
                    <Text variant="muted" className="text-xs leading-5">
                      این دکمه را کنار Wi-Fi و چراغ‌قوه اضافه کنید تا از هر جای
                      گوشی تنها با یک لمس زیرنویس شناور را روشن یا خاموش کنید.
                    </Text>
                  </View>
                </View>

                <Button variant="secondary" onPress={handleAddQuickTile}>
                  <Text>افزودن به نوار سریع اندروید</Text>
                </Button>
              </Card>
            </Section>
          </View>
        </ScrollView>
      </View>
    </FullSheet>
  );
};
