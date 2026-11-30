import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CelebrationOverlay } from '../components/Celebration';
import { AppProvider, useApp } from '../store';

function Root() {
  const { ready, error, colors: c } = useApp();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Image source={require('../../assets/splash-icon.png')} style={{ width: 120, height: 120 }} />
        <Text style={{ color: c.text, fontSize: 28, fontWeight: '900', letterSpacing: 0.5 }}>TaskFlow</Text>
        <ActivityIndicator color={c.accent2} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: c.danger, fontSize: 16, textAlign: 'center' }}>Не удалось открыть базу данных:{'\n'}{error}</Text>
      </View>
    );
  }
  return (
    <>
      <StatusBar style={c.mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="cats" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="focus" options={{ presentation: 'modal', animation: 'slide_from_bottom', gestureEnabled: false }} />
      </Stack>
      <CelebrationOverlay />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Root />
      </AppProvider>
    </SafeAreaProvider>
  );
}
