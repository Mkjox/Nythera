import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createBottomTabNavigator, BottomTabBar, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, typography, spacing, radius } from '../theme';
import HomeScreen from '../screens/HomeScreen';
import SearchScreen from '../screens/SearchScreen';
import LibraryScreen from '../screens/LibraryScreen';
import QueueScreen from '../screens/QueueScreen';
import MiniPlayer from '../components/MiniPlayer';

const Tab = createBottomTabNavigator();

type TabIconProps = {
  name: string;
  focused: boolean;
};

function TabIcon({ name, focused }: TabIconProps) {
  return (
    <Ionicons
      name={name as any}
      size={22}
      color={focused ? colors.accentLight : colors.textMuted}
    />
  );
}

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return (
    <View style={styles.tabLabelContainer}>
      <Text
        style={[styles.tabLabel, focused && styles.tabLabelActive]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
      {focused && <View style={styles.tabDot} />}
    </View>
  );
}

export default function TabNavigator({ onMiniPlayerPress }: { onMiniPlayerPress: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.wrapper}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: Platform.OS === 'android'
            ? [styles.tabBar, { height: 68 + insets.bottom, paddingBottom: insets.bottom }]
            : styles.tabBar,
          tabBarShowLabel: true,
        }}
        tabBar={(props: BottomTabBarProps) => (
          <View>
            <MiniPlayer />
            <BottomTabBar {...props} />
          </View>
        )}
      >
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'home' : 'home-outline'} focused={focused} />,
            tabBarLabel: ({ focused }) => <TabLabel label={t('tabs.home')} focused={focused} />,
          }}
        />
        <Tab.Screen
          name="Search"
          component={SearchScreen}
          options={{
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'search' : 'search-outline'} focused={focused} />,
            tabBarLabel: ({ focused }) => <TabLabel label={t('tabs.search')} focused={focused} />,
          }}
        />
        <Tab.Screen
          name="Library"
          component={LibraryScreen}
          options={{
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'library' : 'library-outline'} focused={focused} />,
            tabBarLabel: ({ focused }) => <TabLabel label={t('tabs.library')} focused={focused} />,
          }}
        />
        <Tab.Screen
          name="Queue"
          component={QueueScreen}
          options={{
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'list' : 'list-outline'} focused={focused} />,
            tabBarLabel: ({ focused }) => <TabLabel label={t('tabs.queue')} focused={focused} />,
          }}
        />
      </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...(Platform.OS === 'ios' ? { height: 88, paddingBottom: 28 } : {}),
    paddingTop: 8,
    elevation: 0,
    shadowOpacity: 0,
  },
  tabLabelContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    width: '100%',
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: typography.medium,
    lineHeight: 12,
  },
  tabLabelActive: {
    color: colors.accentLight,
  },
  tabDot: {
    position: 'absolute',
    bottom: -6,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accentLight,
  },
});
