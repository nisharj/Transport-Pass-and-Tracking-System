import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { DesktopNav } from '@/components/desktop-transit';
import { transit, useDesktopWeb } from '@/components/transit';
import { LanguageProvider } from '@/utils/i18n';
import { hydrateSession } from '@/utils/session';
import { hydrateStores } from '@/utils/walletStore';

export default function RootLayout() {
  const desktop = useDesktopWeb();
  const path = usePathname();
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    void hydrateStores();
    void hydrateSession();
  }, []);
  const auth = ['/phone', '/otp', '/login', '/sign-in'].includes(path);
  const full = path === '/' || path === '/login' || path.startsWith('/bus/') || path === '/digital-twin';
  return (
    <LanguageProvider>
      <View style={{ flex: 1, backgroundColor: desktop ? transit.paper : transit.night }}>
        {desktop && path !== '/' && !auth && <DesktopNav />}
        <View
          style={{
            flex: 1,
            width: '100%',
            maxWidth: full || (desktop && (path === '/home' || path === '/choose')) ? undefined : auth ? 520 : 1120,
            alignSelf: 'center',
            overflow: 'hidden',
          }}
        >
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: transit.paper } }} />
        </View>
        {!full && top > 0 && (
          <View pointerEvents="none" style={{ position: "absolute", top: 0, width: "100%", height: top, backgroundColor: transit.night }} />
        )}
        <StatusBar style="light" />
      </View>
    </LanguageProvider>
  );
}
