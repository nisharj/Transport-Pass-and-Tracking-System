import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { CityBus, Masthead } from '@/components/transit';
import { hydrateSession, getHomeRouteForRoles } from '@/utils/session';

export default function SplashScreen() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== '/') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void hydrateSession().then((session) => {
        if (cancelled) return;
        if (session.isAuthenticated) {
          router.replace(getHomeRouteForRoles(session.user?.roles));
          return;
        }
        router.replace(
          session.isGuest ? { pathname: '/choose', params: { guest: 'true' } } : '/choose'
        );
      });
    }, 950);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pathname, router]);

  return (
    <Masthead style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: '58%', maxWidth: 260, height: '30%' }}><CityBus /></View>
      <Text style={{ fontSize: 36, letterSpacing: -1, fontWeight: '800', color: 'white' }}>
        Loop
      </Text>
    </Masthead>
  );
}
