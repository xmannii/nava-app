import * as Haptics from 'expo-haptics';
import { CircleHelp, Trash2 } from 'lucide-react-native';
import * as React from 'react';
import { BackHandler, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { closeDialog, useActiveDialog } from '@/lib/dialog';
import { useThemeColors } from '@/lib/theme-context';

/** Karo-style confirm dialog rendered once at the app root. */
export function DialogHost() {
  const current = useActiveDialog();
  const colors = useThemeColors();

  React.useEffect(() => {
    if (!current) return;
    if (current.tone === 'destructive') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDialog(false);
      return true;
    });
    return () => sub.remove();
  }, [current]);

  if (!current) return null;
  const destructive = current.tone === 'destructive';
  const Icon = current.icon ?? (destructive ? Trash2 : CircleHelp);

  return (
    <View className="absolute inset-0 z-50 items-center justify-center px-6">
      <Pressable
        className="absolute inset-0 bg-black/60"
        onPress={() => closeDialog(false)}
      />
      <View className="w-full max-w-sm items-center gap-4 rounded-[28px] border border-border bg-card p-6">
        <View
          className={
            destructive
              ? 'h-14 w-14 items-center justify-center rounded-full bg-destructive/15'
              : 'h-14 w-14 items-center justify-center rounded-full bg-surface-2'
          }
        >
          <Icon
            size={26}
            color={destructive ? colors.destructive : colors.foreground}
            strokeWidth={1.85}
          />
        </View>
        <View className="w-full items-center gap-1.5">
          <Text variant="h3" className="w-full text-center">
            {current.title}
          </Text>
          {current.message ? (
            <Text variant="muted" className="w-full text-center">
              {current.message}
            </Text>
          ) : null}
        </View>
        <View className="mt-2 w-full flex-row gap-3">
          <Button
            variant={destructive ? 'destructive' : 'default'}
            className="flex-1"
            onPress={() => closeDialog(true)}
          >
            <Text>{current.confirmLabel ?? 'تأیید'}</Text>
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onPress={() => closeDialog(false)}
          >
            <Text>{current.cancelLabel ?? 'انصراف'}</Text>
          </Button>
        </View>
      </View>
    </View>
  );
}
