import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@/i18n';
import { useColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; label: Parameters<typeof t>[0]; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', label: 'tabs.today', icon: 'sunny-outline', iconActive: 'sunny' },
  { name: 'recetas', label: 'tabs.recipes', icon: 'book-outline', iconActive: 'book' },
  { name: 'menu', label: 'tabs.menu', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'inspiracion', label: 'tabs.add', icon: 'add-circle-outline', iconActive: 'add-circle' },
  { name: 'perfil', label: 'tabs.profile', icon: 'person-outline', iconActive: 'person' },
];

/** Barra inferior con 5 pestañas; abre en Hoy (`index`). */
export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.label),
            tabBarAccessibilityLabel: t(tab.label),
            tabBarIcon: ({ focused }) => (
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={28} color={focused ? c.primary : c.textMuted} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
