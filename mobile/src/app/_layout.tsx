import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SiteNav } from '@/components/site-nav';
import { useIsWide } from '@/lib/layout';
import { configureNotificationHandler } from '@/lib/notifications';
import { cleanAppPath, trackWeb } from '@/lib/web-analytics';
import { AuthProvider } from '@/state/auth';
import { DiscoverProvider } from '@/state/discover';
import { ToastProvider } from '@/state/toast';
import { UserDataProvider } from '@/state/user-data';
import { Colors, FontAssets, Fonts } from '@/theme';

SplashScreen.preventAutoHideAsync();
configureNotificationHandler();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.accent,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.divider,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FontAssets);
  const wide = useIsWide();
  const pathname = usePathname();

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  // Website only: one anonymous page view per route (ids removed from the path).
  const appPath = cleanAppPath(pathname ?? '/');
  useEffect(() => {
    trackWeb({ event: 'website_page_view', path: appPath });
  }, [appPath]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <ToastProvider>
            <AuthProvider>
              <UserDataProvider>
                <DiscoverProvider>
                  <StatusBar style="light" />
                  {/* Website on a wide screen: a site header on every page, instead of the phone tab bar. */}
                  {wide ? <SiteNav /> : null}
                  <View style={{ flex: 1 }}>
                    <Stack
                      screenOptions={{
                        headerStyle: { backgroundColor: Colors.surface },
                        headerTintColor: Colors.text,
                        headerTitleStyle: { fontFamily: Fonts.display },
                        contentStyle: { backgroundColor: Colors.background },
                        // Wide website: the site header replaces the screen header; pages show their own back link.
                        headerShown: !wide,
                      }}>
                      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                      <Stack.Screen name="rv/[id]" options={{ title: 'RV Details' }} />
                      <Stack.Screen name="tow-fit/[id]" options={{ title: 'Tow-Fit Check' }} />
                      <Stack.Screen name="inquiry/[id]" options={{ title: 'Contact Dealer' }} />
                      <Stack.Screen name="compare" options={{ title: 'Compare RVs' }} />
                    </Stack>
                  </View>
                </DiscoverProvider>
              </UserDataProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
