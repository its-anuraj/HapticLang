import React from 'react';
import { Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontFamilies } from '@/theme/tokens';

function TabIcon({
  name,
  focused,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  focused: boolean;
}) {
  return (
    <View
      style={{
        width: 48,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? Colors.softMint : 'transparent',
      }}
    >
      <MaterialIcons
        name={name}
        size={21}
        color={focused ? Colors.primary : Colors.onSurfaceVariant}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.pureWhite,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 66 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
        },
        tabBarIconStyle: {
          width: 48,
          height: 32,
          marginBottom: 2,
        },
        tabBarItemStyle: {
          paddingHorizontal: 0,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.onSurfaceVariant,
        tabBarLabel: ({ focused, children }) => (
          <Text
            numberOfLines={1}
            style={{
              fontFamily: FontFamilies.medium,
              fontSize: 10.5,
              lineHeight: 14,
              color: focused ? Colors.primary : Colors.onSurfaceVariant,
            }}
          >
            {children}
          </Text>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <TabIcon name="home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Notifications',
          tabBarAccessibilityLabel: 'Notifications',
          tabBarIcon: ({ focused }) => <TabIcon name="notifications" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: 'Learn',
          tabBarIcon: ({ focused }) => <TabIcon name="school" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'Practice',
          tabBarIcon: ({ focused }) => <TabIcon name="fitness-center" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => <TabIcon name="settings" focused={focused} />,
        }}
      />
      <Tabs.Screen name="create" options={{ href: null }} />
      <Tabs.Screen name="history" options={{ href: null }} />
    </Tabs>
  );
}
