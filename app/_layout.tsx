import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DataProvider } from '@/features/data/DataProvider';
import { useIsDark } from '@/theme';

export default function RootLayout() {
  const dark = useIsDark();
  return (
    <SafeAreaProvider>
      <DataProvider>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="recipe/[id]" />
          <Stack.Screen name="recipe/edit" />
          <Stack.Screen name="cook/[id]" options={{ gestureEnabled: false }} />
        </Stack>
      </DataProvider>
    </SafeAreaProvider>
  );
}
