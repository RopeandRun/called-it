import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Oswald_500Medium, Oswald_700Bold, useFonts } from '@expo-google-fonts/oswald';
import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RevealOverlay } from '../components/RevealOverlay';
import { GameProvider } from '../state/game';
import { color, font } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Oswald_500Medium,
    Oswald_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  const head = (
    <Head>
      <meta name="theme-color" content="#0b0d12" />
      <meta name="color-scheme" content="dark" />
      <meta name="description" content="Fan theories for movie night. Vote, pitch your own, and see who called it." />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      <meta name="apple-mobile-web-app-title" content="Called It" />
      <link rel="manifest" href="/manifest.json" />
      <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    </Head>
  );
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: color.bg }}>{head}</View>;

  return (
    <SafeAreaProvider style={{ backgroundColor: color.bg }}>
      {head}
      <GameProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: color.bg },
            headerStyle: { backgroundColor: color.bg },
            headerTintColor: color.ink,
            headerTitleStyle: { fontFamily: font.headMed },
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: true, title: 'Settings' }} />
          <Stack.Screen name="privacy" options={{ headerShown: true, title: 'Privacy Policy' }} />
          <Stack.Screen name="terms" options={{ headerShown: true, title: 'Terms' }} />
          <Stack.Screen name="support" options={{ headerShown: true, title: 'Support' }} />
        </Stack>
        <RevealOverlay />
      </GameProvider>
    </SafeAreaProvider>
  );
}
