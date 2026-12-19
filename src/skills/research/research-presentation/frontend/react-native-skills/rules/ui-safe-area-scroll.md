---
title: Use contentInsetAdjustmentBehavior for Safe Areas
impact: MEDIUM
impactDescription: native safe area handling, no layout shifts
tags: safe-area, scrollview, layout
---

## 使用 contentInsetAdjustmentBehavior 处理安全区域

在根 ScrollView 上使用 `contentInsetAdjustmentBehavior="automatic"`，而不是把内容包在 SafeAreaView 里或手动添加内边距。这样可以让 iOS 以原生方式处理安全区域内边距，并获得正确的滚动行为。

**错误（用 SafeAreaView 包裹）：**

```tsx
import { SafeAreaView, ScrollView, View, Text } from 'react-native'

function MyScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView>
        <View>
          <Text>Content</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
```

**错误（手动设置安全区域内边距）：**

```tsx
import { ScrollView, View, Text } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

function MyScreen() {
  const insets = useSafeAreaInsets()

  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top }}>
      <View>
        <Text>Content</Text>
      </View>
    </ScrollView>
  )
}
```

**正确（使用原生的内容内边距调整）：**

```tsx
import { ScrollView, View, Text } from 'react-native'

function MyScreen() {
  return (
    <ScrollView contentInsetAdjustmentBehavior='automatic'>
      <View>
        <Text>Content</Text>
      </View>
    </ScrollView>
  )
}
```

原生的做法可以处理动态安全区域（键盘、工具栏），并让内容自然地滚动到状态栏后方。
