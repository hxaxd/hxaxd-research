---
title: Use Native Navigators for Navigation
impact: HIGH
impactDescription: native performance, platform-appropriate UI
tags: navigation, react-navigation, expo-router, native-stack, tabs
---

## 使用原生导航器进行导航

始终使用原生导航器，而不是基于 JS 的实现。原生导航器使用平台 API（iOS 上的 UINavigationController、Android 上的 Fragment），从而获得更好的性能和原生行为。

**对于堆栈：** 使用 `@react-navigation/native-stack` 或 expo-router 的默认堆栈（它使用 native-stack）。避免使用 `@react-navigation/stack`。

**对于标签页：** 使用 `react-native-bottom-tabs`（原生）或 expo-router 的原生标签页。当原生体验重要时，避免使用 `@react-navigation/bottom-tabs`。

### 堆栈导航

**错误（JS 堆栈导航器）：**

```tsx
import { createStackNavigator } from '@react-navigation/stack'

const Stack = createStackNavigator()

function App() {
  return (
    <Stack.Navigator>
      <Stack.Screen name='Home' component={HomeScreen} />
      <Stack.Screen name='Details' component={DetailsScreen} />
    </Stack.Navigator>
  )
}
```

**正确（使用 react-navigation 的原生堆栈）：**

```tsx
import { createNativeStackNavigator } from '@react-navigation/native-stack'

const Stack = createNativeStackNavigator()

function App() {
  return (
    <Stack.Navigator>
      <Stack.Screen name='Home' component={HomeScreen} />
      <Stack.Screen name='Details' component={DetailsScreen} />
    </Stack.Navigator>
  )
}
```

**正确（expo-router 默认使用原生堆栈）：**

```tsx
// app/_layout.tsx
import { Stack } from 'expo-router'

export default function Layout() {
  return <Stack />
}
```

### 标签页导航

**错误（JS 底部标签页）：**

```tsx
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'

const Tab = createBottomTabNavigator()

function App() {
  return (
    <Tab.Navigator>
      <Tab.Screen name='Home' component={HomeScreen} />
      <Tab.Screen name='Settings' component={SettingsScreen} />
    </Tab.Navigator>
  )
}
```

**正确（使用 react-navigation 的原生底部标签页）：**

```tsx
import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation'

const Tab = createNativeBottomTabNavigator()

function App() {
  return (
    <Tab.Navigator>
      <Tab.Screen
        name='Home'
        component={HomeScreen}
        options={{
          tabBarIcon: () => ({ sfSymbol: 'house' }),
        }}
      />
      <Tab.Screen
        name='Settings'
        component={SettingsScreen}
        options={{
          tabBarIcon: () => ({ sfSymbol: 'gear' }),
        }}
      />
    </Tab.Navigator>
  )
}
```

**正确（expo-router 原生标签页）：**

```tsx
// app/(tabs)/_layout.tsx
import { NativeTabs } from 'expo-router/unstable-native-tabs'

export default function TabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name='index'>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf='house.fill' md='home' />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name='settings'>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf='gear' md='settings' />
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
```

在 iOS 上，原生标签页会自动为每个标签页根部的第一个 `ScrollView` 启用 `contentInsetAdjustmentBehavior`，使内容能在半透明标签栏后方正确滚动。如果需要禁用这一点，请在 trigger 上使用 `disableAutomaticContentInsets`。

### 优先使用原生标题选项而非自定义组件

**错误（自定义标题组件）：**

```tsx
<Stack.Screen
  name='Profile'
  component={ProfileScreen}
  options={{
    header: () => <CustomHeader title='Profile' />,
  }}
/>
```

**正确（原生标题选项）：**

```tsx
<Stack.Screen
  name='Profile'
  component={ProfileScreen}
  options={{
    title: 'Profile',
    headerLargeTitleEnabled: true,
    headerSearchBarOptions: {
      placeholder: 'Search',
    },
  }}
/>
```

原生标题会自动支持 iOS 大标题、搜索栏、模糊效果以及恰当的安全区域处理。

### 为什么选择原生导航器

- **性能**：原生过渡与手势在 UI 线程上运行
- **平台行为**：自动的 iOS 大标题、Android Material Design
- **系统集成**：点击标签回到顶部、避免画中画干扰、正确的安全区域
- **无障碍**：平台无障碍特性自动生效

参考：

- [React Navigation Native Stack](https://reactnavigation.org/docs/native-stack-navigator)
- [React Native Bottom Tabs with React Navigation](https://oss.callstack.com/react-native-bottom-tabs/docs/guides/usage-with-react-navigation)
- [React Native Bottom Tabs with Expo Router](https://oss.callstack.com/react-native-bottom-tabs/docs/guides/usage-with-expo-router)
- [Expo Router Native Tabs](https://docs.expo.dev/router/advanced/native-tabs)
