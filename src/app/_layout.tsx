import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getSudokuPersistenceRepository } from '../shared/data/sqliteClient';
import { DiagnosticErrorBoundary } from '../shared/diagnostics/DiagnosticErrorBoundary';
import { captureDiagnosticError, initializeSentry } from '../shared/diagnostics/sentry';
import { hydrateFromPersistence, useGameStore } from '../shared/state/gameStore';
import { themes } from '../shared/theme/tokens';

initializeSentry();

export default function RootLayout() {
  const hydrated = useGameStore((state) => state.hydrated);
  const themeId = useGameStore((state) => state.theme);
  const markHydrated = useGameStore((state) => state.markHydrated);

  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const repository = await getSudokuPersistenceRepository();
        if (!active) return;
        await hydrateFromPersistence(repository);
      } catch (error) {
        captureDiagnosticError(error, { area: 'hydration' });
        console.warn('Unable to hydrate local database:', error);
        if (active) {
          markHydrated();
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [markHydrated]);

  const statusBarStyle = themeId === 'midnight' ? 'light' : 'dark';
  const theme = themes[themeId];

  if (!hydrated) {
    return (
      <SafeAreaProvider>
        <StatusBar style={statusBarStyle} />
        <View style={[styles.loadingBackdrop, { backgroundColor: theme.background }]} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={statusBarStyle} />
      <DiagnosticErrorBoundary colors={theme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="game" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="profile" />
        </Stack>
      </DiagnosticErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingBackdrop: {
    flex: 1,
  },
});
