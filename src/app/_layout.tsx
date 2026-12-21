import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FarmProvider, useFarm } from '../context/FarmContext';
import { supabase } from '../lib/supabase';

function AuthGate() {
  const { authReady, session } = useFarm();
  const segments = useSegments();

  useEffect(() => {
    if (!authReady || !supabase) return;
    const onLoginRoute = segments[0] === 'login';
    if (!session && !onLoginRoute) {
      router.replace('/login');
    } else if (session && onLoginRoute) {
      router.replace('/(tabs)');
    }
  }, [authReady, segments, session]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FarmProvider>
        <StatusBar style="light" />
        <AuthGate />
      </FarmProvider>
    </SafeAreaProvider>
  );
}
