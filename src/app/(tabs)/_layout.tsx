import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../../state/game';
import { color, font } from '../../theme';

export default function TabsLayout() {
  const { ready, groupId, isHost } = useGame();
  const insets = useSafeAreaInsets();
  if (!ready) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  if (!groupId) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: color.bg },
        tabBarActiveTintColor: color.ink,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: {
          backgroundColor: color.card,
          borderTopColor: color.border,
          height: 56 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: font.headMed, textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="theories"
        options={{ title: 'Theories', tabBarIcon: ({ color: c, size }) => <Ionicons name="bulb-outline" color={c as string} size={size} /> }}
      />
      <Tabs.Screen
        name="crew"
        options={{ title: 'Crew', tabBarIcon: ({ color: c, size }) => <Ionicons name="people-outline" color={c as string} size={size} /> }}
      />
      <Tabs.Screen
        name="host"
        options={{
          title: 'Host',
          href: isHost ? undefined : null,
          tabBarIcon: ({ color: c, size }) => <Ionicons name="key-outline" color={c as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
