import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LayoutGrid,
  House,
  ReceiptText,
  ShoppingBag,
  Wallet,
  Users,
} from '../../src/components/ui/Icons';
import { useTheme } from '../../src/context/ThemeContext';
import { useAuthStore } from '../../src/store/authStore';
import { haptics } from '../../src/utils/haptics';

function TabIcon({ Icon, color, focused, activeBg }) {
  return (
    <View style={[styles.iconWrap, focused ? { backgroundColor: activeBg } : null]}>
      <Icon size={19} color={color} strokeWidth={focused ? 2.4 : 2} />
    </View>
  );
}

export default function TabsLayout() {
  const { theme } = useTheme();
  const { colors } = theme;
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.currentUser);
  const role = user?.role || 'STAFF';
  const isManagerOrOwner = role === 'OWNER' || role === 'MANAGER';

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.tabBarBorder,
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          marginTop: 2,
        },
      }}
      screenListeners={{
        tabPress: () => haptics.light(),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={House}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="billing"
        options={{
          title: 'Billing',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={ReceiptText}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="expenses"
        options={{
          title: 'Expenses',
          href: isManagerOrOwner ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={Wallet}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="purchases"
        options={{
          title: 'Purchases',
          href: isManagerOrOwner ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={ShoppingBag}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="parties"
        options={{
          title: 'Parties',
          href: isManagerOrOwner ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={Users}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              Icon={LayoutGrid}
              color={color}
              focused={focused}
              activeBg={colors.primarySoft}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 34,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
