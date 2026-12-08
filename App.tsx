import '@/global.css';

import * as React from 'react';
import { LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LiveCaptionScreen } from '@/screens/LiveCaptionScreen';

LogBox.ignoreLogs(['ImageBackground is deprecated']);

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LiveCaptionScreen />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
