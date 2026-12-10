import * as React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { useNavaTheme } from '@/lib/theme-context';

interface Props {
  isListening: boolean;
  /** Normalized 0..1 audio level to gently lift the live mist while speech happens. */
  audioLevel?: number;
  reducedMotion?: boolean;
}

/**
 * Soft, ethereal blueish-purple ambient clouds floating behind the canvas.
 * Uses layered asymmetric elliptical gradients so it reads like gentle mist
 * rather than a single circular spotlight.
 */
export const AmbientBackdrop: React.FC<Props> = ({
  isListening,
  audioLevel = 0,
  reducedMotion = false,
}) => {
  const { isDark } = useNavaTheme();
  const drift = React.useRef(new Animated.Value(0)).current;
  const liveLift = React.useRef(new Animated.Value(isListening ? 1 : 0)).current;

  React.useEffect(() => {
    Animated.timing(liveLift, {
      toValue: isListening ? 1 : 0,
      duration: reducedMotion ? 150 : 600,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [isListening, reducedMotion, liveLift]);

  React.useEffect(() => {
    if (reducedMotion) {
      drift.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 7500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, drift]);

  // Soft, airy blueish-purple cloud palette (lighter than a spotlight)
  const blueCloud = isDark ? '#6D96FF' : '#7CA4FF';
  const purpleCloud = isDark ? '#9E7BFF' : '#B294FF';
  const indigoMist = isDark ? '#68B4FF' : '#8CC5FF';

  const basePeak = isDark ? 0.11 : 0.16;
  const secondaryPeak = isDark ? 0.09 : 0.14;
  const mistPeak = isDark ? 0.07 : 0.11;

  // Very subtle voice-reactive lift when listening
  const voiceLift = isListening ? Math.min(0.06, audioLevel * 0.08) : 0;

  const driftX = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [-10, 12],
  });
  const driftY = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 10],
  });
  const reverseX = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [10, -10],
  });

  const liveCloudOpacity = liveLift.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Layer 1: Upper-right lavender-purple cloud + lower-left soft blue cloud */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX: driftX }, { translateY: driftY }],
          },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <RadialGradient id="cloudPurple" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={purpleCloud}
                stopOpacity={basePeak + voiceLift}
              />
              <Stop
                offset="45%"
                stopColor={purpleCloud}
                stopOpacity={(basePeak + voiceLift) * 0.45}
              />
              <Stop
                offset="78%"
                stopColor={purpleCloud}
                stopOpacity={(basePeak + voiceLift) * 0.12}
              />
              <Stop offset="100%" stopColor={purpleCloud} stopOpacity={0} />
            </RadialGradient>

            <RadialGradient id="cloudBlue" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={blueCloud}
                stopOpacity={secondaryPeak + voiceLift}
              />
              <Stop
                offset="48%"
                stopColor={blueCloud}
                stopOpacity={(secondaryPeak + voiceLift) * 0.42}
              />
              <Stop offset="100%" stopColor={blueCloud} stopOpacity={0} />
            </RadialGradient>
          </Defs>

          {/* Wide organic cloud shapes (elliptical, off-center, overlapping) */}
          <Ellipse cx="78" cy="22" rx="58" ry="26" fill="url(#cloudPurple)" />
          <Ellipse cx="24" cy="56" rx="62" ry="28" fill="url(#cloudBlue)" />
        </Svg>
      </Animated.View>

      {/* Layer 2: Counter-drifting cool sky-indigo & violet mist */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: liveCloudOpacity,
            transform: [{ translateX: reverseX }],
          },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <RadialGradient id="cloudIndigo" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={indigoMist}
                stopOpacity={mistPeak + voiceLift}
              />
              <Stop
                offset="50%"
                stopColor={indigoMist}
                stopOpacity={(mistPeak + voiceLift) * 0.38}
              />
              <Stop offset="100%" stopColor={indigoMist} stopOpacity={0} />
            </RadialGradient>

            <RadialGradient id="cloudLowerViolet" cx="50%" cy="50%" r="50%">
              <Stop
                offset="0%"
                stopColor={purpleCloud}
                stopOpacity={mistPeak + voiceLift}
              />
              <Stop
                offset="52%"
                stopColor={blueCloud}
                stopOpacity={(mistPeak + voiceLift) * 0.35}
              />
              <Stop offset="100%" stopColor={purpleCloud} stopOpacity={0} />
            </RadialGradient>
          </Defs>

          <Ellipse cx="30" cy="18" rx="52" ry="22" fill="url(#cloudIndigo)" />
          <Ellipse cx="72" cy="70" rx="56" ry="24" fill="url(#cloudLowerViolet)" />
        </Svg>
      </Animated.View>
    </View>
  );
};
