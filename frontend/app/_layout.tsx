import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAuthStore } from '@/src/store/authStore';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen from 'expo-splash-screen';
import { Asset } from 'expo-asset';

SplashScreen.preventAutoHideAsync();

// Prewarm icon assets for Android
const preloadAssets = async () => {
  try {
    const iconModules = [
      require('../assets/images/icon.png'),
      require('../assets/images/adaptive-icon.png'),
    ];
    
    const cacheImages = iconModules.map((icon) => {
      return Asset.fromModule(icon).downloadAsync();
    });

    await Promise.all(cacheImages);
  } catch (error) {
    console.warn('Error preloading assets:', error);
  }
};

export default function RootLayout() {
  const { initialize, isLoading, token, user } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        await preloadAssets();
        await initialize();
      } catch (e) {
        console.warn(e);
      } finally {
        setAppReady(true);
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    if (!appReady || isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inAppGroup = segments[0] === '(tabs)';

    if (!token && !inAuthGroup) {
      router.replace('/(auth)/welcome');
    } else if (token && !user?.profile_completed && segments[0] !== 'profile-setup') {
      router.replace('/profile-setup');
    } else if (token && user?.profile_completed && !inAppGroup) {
      router.replace('/(tabs)/discover');
    }
  }, [token, user, segments, appReady, isLoading]);

  if (!appReady || isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1a1a1a' }}>
        <ActivityIndicator size="large" color="#10B981" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="profile-setup" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
