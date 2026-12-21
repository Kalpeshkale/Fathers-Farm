import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { COLORS } from '../../constants/theme';
import { useFarm } from '../../context/FarmContext';

/**
 * Bottom navigation for the main sections (big icons + Marathi-first labels,
 * easy for father to tap). The module screens (farms, prep, inputs, crops,
 * workers, harvest, sync) stay in this tabs layout but are hidden from the
 * tab bar with href: null; they are opened from the home grid / quick entry
 * exactly as before, so existing routes do not change.
 */
export default function TabsLayout() {
  const { lang } = useFarm();
  const isMr = lang === 'mr';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.green,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1.5,
          height: 68,
          paddingTop: 6,
          paddingBottom: 10,
        },
        tabBarLabelStyle: {
          fontSize: 14,
          fontWeight: '700',
        },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isMr ? 'होम' : 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={28} color={typeof color === 'string' ? color : COLORS.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="entry"
        options={{
          title: isMr ? 'नोंद' : 'Entry',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'add-circle' : 'add-circle-outline'}
              size={30}
              color={typeof color === 'string' ? color : COLORS.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: isMr ? 'अहवाल' : 'Reports',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'bar-chart' : 'bar-chart-outline'}
              size={28}
              color={typeof color === 'string' ? color : COLORS.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: isMr ? 'सेटिंग्ज' : 'Settings',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={28}
              color={typeof color === 'string' ? color : COLORS.textSecondary}
            />
          ),
        }}
      />
      {/* Module screens: reachable from the grid, hidden from the tab bar. */}
      <Tabs.Screen name="farms" options={{ href: null }} />
      <Tabs.Screen name="prep" options={{ href: null }} />
      <Tabs.Screen name="inputs" options={{ href: null }} />
      <Tabs.Screen name="crops" options={{ href: null }} />
      <Tabs.Screen name="workers" options={{ href: null }} />
      <Tabs.Screen name="harvest" options={{ href: null }} />
      <Tabs.Screen name="sync" options={{ href: null }} />
    </Tabs>
  );
}
