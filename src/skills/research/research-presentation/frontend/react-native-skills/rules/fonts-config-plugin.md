---
title: Load fonts natively at build time
impact: LOW
impactDescription: fonts available at launch, no async loading
tags: fonts, expo, performance, config-plugin
---

## 使用 Expo 配置插件加载字体

使用 `expo-font` 配置插件在构建时嵌入字体，而不是用 `useFonts` 或 `Font.loadAsync`。嵌入的字体效率更高。

**错误（异步加载字体）：**

```tsx
import { useFonts } from 'expo-font'
import { Text, View } from 'react-native'

function App() {
  const [fontsLoaded] = useFonts({
    'Geist-Bold': require('./assets/fonts/Geist-Bold.otf'),
  })

  if (!fontsLoaded) {
    return null
  }

  return (
    <View>
      <Text style={{ fontFamily: 'Geist-Bold' }}>Hello</Text>
    </View>
  )
}
```

**正确（配置插件，字体在构建时嵌入）：**

```json
// app.json
{
  "expo": {
    "plugins": [
      [
        "expo-font",
        {
          "fonts": ["./assets/fonts/Geist-Bold.otf"]
        }
      ]
    ]
  }
}
```

```tsx
import { Text, View } from 'react-native'

function App() {
  // No loading state needed—font is already available
  return (
    <View>
      <Text style={{ fontFamily: 'Geist-Bold' }}>Hello</Text>
    </View>
  )
}
```

把字体添加到配置插件后，运行 `npx expo prebuild` 并重新构建原生应用。

参考：
[Expo Font 文档](https://docs.expo.dev/versions/latest/sdk/font/)
