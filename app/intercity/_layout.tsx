import { Stack } from 'expo-router';
import { transit } from '@/components/transit';

export default function IntercityLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: transit.paper },
      }}
    />
  );
}
