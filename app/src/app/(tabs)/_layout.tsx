import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#f3e2c4',
        tabBarInactiveTintColor: '#8d7f70',
        tabBarStyle: {
          backgroundColor: colors.ink,
          borderTopColor: '#3a3128',
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Jobs', tabBarIcon: ({ color }) => <Mark color={color} label="J" /> }}
      />
      <Tabs.Screen
        name="pitch"
        options={{ title: 'Pitch', tabBarIcon: ({ color }) => <Mark color={color} label="P" /> }}
      />
      <Tabs.Screen
        name="pricing"
        options={{ title: 'Pricing', tabBarIcon: ({ color }) => <Mark color={color} label="$" /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: ({ color }) => <Mark color={color} label="S" /> }}
      />
    </Tabs>
  );
}

function Mark({ color, label }: { color: unknown; label: string }) {
  return <Text style={{ color: color as string, fontSize: 12, fontWeight: '700', lineHeight: 14 }}>{label}</Text>;
}
