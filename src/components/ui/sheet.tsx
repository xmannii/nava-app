import { Portal } from '@rn-primitives/portal';
import * as React from 'react';
import {
  BackHandler,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
};

const OPEN = { duration: 300, easing: Easing.out(Easing.cubic) };
const CLOSE = { duration: 210, easing: Easing.in(Easing.cubic) };
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

/**
 * Karo edge-to-edge bottom drawer rendered through root <PortalHost />.
 * Slides up on open, supports drag-down-to-dismiss on the grabber, and lifts above the keyboard.
 */
function Sheet({ open, onClose, ...rest }: SheetProps) {
  const name = React.useId();
  const [mounted, setMounted] = React.useState(open);
  if (open && !mounted) setMounted(true);

  React.useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <Portal name={`sheet${name}`}>
      <SheetPanel
        open={open}
        onClose={onClose}
        onExited={() => setMounted(false)}
        {...rest}
      />
    </Portal>
  );
}

function SheetPanel({
  open,
  onClose,
  onExited,
  title,
  children,
  className,
}: SheetProps & { onExited: () => void }) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const keyboard = useAnimatedKeyboard();

  const height = useSharedValue(screenHeight);
  const offset = useSharedValue(screenHeight);

  React.useEffect(() => {
    if (open) {
      offset.set(withTiming(0, OPEN));
    } else {
      offset.set(
        withTiming(height.get(), CLOSE, (done) => {
          if (done) runOnJS(onExited)();
        }),
      );
    }
  }, [open, offset, height, onExited]);

  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onChange((e) => {
      offset.set(Math.max(0, offset.get() + e.changeY));
    })
    .onEnd((e) => {
      if (offset.get() > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        runOnJS(onClose)();
      } else {
        offset.set(withTiming(0, OPEN));
      }
    });

  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
    paddingBottom: Math.max(keyboard.height.get(), insets.bottom) + 16,
  }));

  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(offset.get(), [0, height.get()], [1, 0], 'clamp'),
  }));

  return (
    <View
      className="absolute inset-0 z-40 justify-end"
      pointerEvents={open ? 'auto' : 'none'}
    >
      <Animated.View style={backdrop} className="absolute inset-0">
        <Pressable className="flex-1 bg-black/60" onPress={onClose} />
      </Animated.View>
      <Animated.View
        style={panel}
        onLayout={(e) => {
          height.set(e.nativeEvent.layout.height);
        }}
        className={cn(
          'max-h-[90%] w-full max-w-[640px] self-center rounded-t-[28px] border-x border-t border-border bg-card px-5',
          className,
        )}
      >
        <GestureDetector gesture={drag}>
          <View className="pb-1 pt-3">
            <View className="mb-3 h-1 w-10 self-center rounded-full bg-surface-3" />
            {title ? (
              <Text variant="title" className="mb-3 w-full text-center">
                {title}
              </Text>
            ) : null}
          </View>
        </GestureDetector>
        {children}
      </Animated.View>
    </View>
  );
}

type FullSheetProps = {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Edge-to-edge full-screen overlay rendered through <PortalHost /> with smooth vertical slide.
 * Inherits NativeWind theme + high-contrast CSS vars without RN <Modal>'s Android window gap.
 */
function FullSheet({ open, onClose, children }: FullSheetProps) {
  const name = React.useId();
  const [mounted, setMounted] = React.useState(open);
  if (open && !mounted) setMounted(true);

  React.useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <Portal name={`fullsheet${name}`}>
      <FullSheetPanel open={open} onExited={() => setMounted(false)}>
        {children}
      </FullSheetPanel>
    </Portal>
  );
}

function FullSheetPanel({
  open,
  onExited,
  children,
}: {
  open: boolean;
  onExited: () => void;
  children: React.ReactNode;
}) {
  const { height: screenHeight } = useWindowDimensions();
  const offset = useSharedValue(screenHeight);

  React.useEffect(() => {
    if (open) {
      offset.set(withTiming(0, OPEN));
    } else {
      offset.set(
        withTiming(screenHeight, CLOSE, (done) => {
          if (done) runOnJS(onExited)();
        }),
      );
    }
  }, [open, offset, screenHeight, onExited]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
  }));

  return (
    <Animated.View
      style={anim}
      pointerEvents={open ? 'auto' : 'none'}
      className="absolute inset-0 z-30 bg-background"
    >
      {children}
    </Animated.View>
  );
}

export { FullSheet, Sheet };
