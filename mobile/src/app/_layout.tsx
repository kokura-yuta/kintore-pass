import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfigurationRequiredScreen } from '@/components/ConfigurationRequiredScreen';
import { AppActivityTracker } from '@/components/AppActivityTracker';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { TrainingDraftProvider } from '@/contexts/TrainingDraftContext';
import { TrainingHistoryProvider } from '@/contexts/TrainingHistoryContext';
import { WeightHistoryProvider } from '@/contexts/WeightHistoryContext';
import { ChatHistoryProvider } from '@/contexts/ChatHistoryContext';
import { PlanAccessProvider } from '@/contexts/PlanAccessContext';
import { AccountReadinessProvider } from '@/contexts/AccountReadinessContext';
import {FriendNotificationCoordinator} from '@/components/FriendNotificationCoordinator';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

// Do not fade the native launch surface over the already-rendered brand screen.
SplashScreen.setOptions({ fade: false, duration: 0 });

const musclePasTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: '#0A7EA4',
    background: '#F2F2F7',
    card: '#FFFFFF',
    text: '#000000',
    border: '#E5E5EA',
    notification: '#0A7EA4',
  },
};

export default function RootLayout() {
  if (!publishableKey) {
    return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        <ConfigurationRequiredScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}
      __experimental_disableNativeClientSync={__DEV__ && process.env.EXPO_PUBLIC_SCREENSHOT_MODE === 'true'}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider value={musclePasTheme}>
          <StatusBar style="dark" />
          <UserScopedApp />
        </ThemeProvider>
      </SafeAreaProvider>
    </ClerkProvider>
  );
}

function UserScopedApp() {
  const { userId } = useAuth({ treatPendingAsSignedOut: false });
  return <><AppActivityTracker /><UserDataProviders key={userId ?? 'signed-out'} /></>;
}

function UserDataProviders() {
  return (
    <AccountReadinessProvider><PlanAccessProvider><OnboardingProvider>
      <TrainingDraftProvider>
        <TrainingHistoryProvider>
          <WeightHistoryProvider>
            <ChatHistoryProvider>
              <FriendNotificationCoordinator />
              <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false, contentStyle: { backgroundColor: '#F2F2F7' } }}>
                <Stack.Screen name="index" options={{ animation: 'none' }} />
                <Stack.Screen name="auth-gate" options={{ animation: 'none' }} />
                <Stack.Screen name="bootstrap" options={{ animation: 'none' }} />
                <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
              </Stack>
            </ChatHistoryProvider>
          </WeightHistoryProvider>
        </TrainingHistoryProvider>
      </TrainingDraftProvider>
    </OnboardingProvider></PlanAccessProvider></AccountReadinessProvider>
  );
}
