import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { ToastBanner } from '../components/ToastBanner';
import { useFlowlyStore } from '../lib/store';
import { flowlyNavigationTheme, palette } from '../theme/tokens';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });

  const hydrate = useFlowlyStore((s) => s.hydrate);
  const hydrated = useFlowlyStore((s) => s.hydrated);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={flowlyNavigationTheme}>
          <StatusBar style="dark" />
          <View style={styles.root}>
            {fontsLoaded && hydrated ? (
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: palette.background },
                  animation: 'fade',
                }}
              >
                <Stack.Screen name="index" />
                <Stack.Screen name="recovery" />
                <Stack.Screen name="consent" />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="settings"
                  options={{ animation: 'slide_from_right' }}
                />
                <Stack.Screen
                  name="privacy"
                  options={{ animation: 'slide_from_right' }}
                />
                <Stack.Screen
                  name="rights-grievances"
                  options={{ animation: 'slide_from_right' }}
                />
                <Stack.Screen
                  name="privacy-policy"
                  options={{ animation: 'slide_from_right' }}
                />
                <Stack.Screen
                  name="terms"
                  options={{ animation: 'slide_from_right' }}
                />
                <Stack.Screen
                  name="medical-disclaimer"
                  options={{ animation: 'slide_from_right' }}
                />
              </Stack>
            ) : (
              <View style={styles.splashFill} />
            )}
            <ToastBanner />
          </View>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palette.background,
  },
  splashFill: {
    flex: 1,
    backgroundColor: palette.blush,
  },
});
