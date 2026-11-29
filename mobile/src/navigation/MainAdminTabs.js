/**
 * MainAdminTabs.js
 * Dedicated bottom tab navigator for Main Administrator (Super Admin).
 * Replaces GP-level tabs with state-wide executive command tabs:
 * - Overview: State platform metrics & water alerts
 * - Approvals: Incoming Gram Panchayat verification queue
 * - Panchayats: Directory of all Gram Panchayats with operational inspection
 * - Governance: Super Admin profile, audit logs & system controls
 */

import React from 'react';
import { Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import MainAdminOverviewScreen from '../screens/MainAdminOverviewScreen';
import MainAdminApprovalsScreen from '../screens/MainAdminApprovalsScreen';
import MainAdminPanchayatsScreen from '../screens/MainAdminPanchayatsScreen';
import MainAdminProfileScreen from '../screens/MainAdminProfileScreen';
import { colors } from '../theme';

const Tab = createBottomTabNavigator();

export default function MainAdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: colors.primary, // signature JalSetu blue, matching Admin and Worker
        tabBarInactiveTintColor: colors.muted,
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          height: Platform.OS === 'ios' ? 88 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName = 'ellipse-outline';
          if (route.name === 'OverviewTab') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'ApprovalsTab') {
            iconName = focused ? 'checkbox' : 'checkbox-outline';
          } else if (route.name === 'PanchayatsTab') {
            iconName = focused ? 'business' : 'business-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'shield' : 'shield-outline';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="OverviewTab"
        component={MainAdminOverviewScreen}
        options={{
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="ApprovalsTab"
        component={MainAdminApprovalsScreen}
        options={{
          tabBarLabel: 'Approvals',
        }}
      />
      <Tab.Screen
        name="PanchayatsTab"
        component={MainAdminPanchayatsScreen}
        options={{
          tabBarLabel: 'Panchayats',
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={MainAdminProfileScreen}
        options={{
          tabBarLabel: 'Governance',
        }}
      />
    </Tab.Navigator>
  );
}
