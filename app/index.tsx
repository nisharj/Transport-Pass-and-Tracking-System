import { usePathname, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { CityBus, Masthead } from '@/components/transit';

export default function SplashScreen() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== '/') return;
    const timer = setTimeout(() => router.replace({ pathname: '/home', params: { guest: 'true' } }), 950);
    return () => clearTimeout(timer);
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
