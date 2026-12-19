---
title: 把静态 I/O 提升到模块层
impact: HIGH
impactDescription: 避免每次请求都重复文件/网络 I/O
tags: server, io, performance, next.js, route-handlers, og-image
---

## 把静态 I/O 提升到模块层

**影响：HIGH（避免每次请求都重复文件/网络 I/O）**

在路由处理函数或服务端函数中加载静态资源（字体、logo、图片、配置文件）时，把 I/O 操作提升到模块层。模块层代码在模块首次被导入时执行一次，而不是每次请求都执行。这样就去掉了那些否则会在每次调用时都执行的冗余文件系统读取或网络获取。

**错误（每次请求都读取字体文件）：**

```typescript
// app/api/og/route.tsx
import { ImageResponse } from 'next/og'

export async function GET(request: Request) {
  // Runs on EVERY request - expensive!
  const fontData = await fetch(
    new URL('./fonts/Inter.ttf', import.meta.url)
  ).then(res => res.arrayBuffer())

  const logoData = await fetch(
    new URL('./images/logo.png', import.meta.url)
  ).then(res => res.arrayBuffer())

  return new ImageResponse(
    <div style={{ fontFamily: 'Inter' }}>
      <img src={logoData} />
      Hello World
    </div>,
    { fonts: [{ name: 'Inter', data: fontData }] }
  )
}
```

**正确（在模块初始化时加载一次）：**

```typescript
// app/api/og/route.tsx
import { ImageResponse } from 'next/og'

// Module-level: runs ONCE when module is first imported
const fontData = fetch(
  new URL('./fonts/Inter.ttf', import.meta.url)
).then(res => res.arrayBuffer())

const logoData = fetch(
  new URL('./images/logo.png', import.meta.url)
).then(res => res.arrayBuffer())

export async function GET(request: Request) {
  // Await the already-started promises
  const [font, logo] = await Promise.all([fontData, logoData])

  return new ImageResponse(
    <div style={{ fontFamily: 'Inter' }}>
      <img src={logo} />
      Hello World
    </div>,
    { fonts: [{ name: 'Inter', data: font }] }
  )
}
```

**正确（在模块层做同步 fs 读取）：**

```typescript
// app/api/og/route.tsx
import { ImageResponse } from 'next/og'
import { readFileSync } from 'fs'
import { join } from 'path'

// Synchronous read at module level - blocks only during module init
const fontData = readFileSync(
  join(process.cwd(), 'public/fonts/Inter.ttf')
)

const logoData = readFileSync(
  join(process.cwd(), 'public/images/logo.png')
)

export async function GET(request: Request) {
  return new ImageResponse(
    <div style={{ fontFamily: 'Inter' }}>
      <img src={logoData} />
      Hello World
    </div>,
    { fonts: [{ name: 'Inter', data: fontData }] }
  )
}
```

**错误（每次调用都读取配置）：**

```typescript
import fs from 'node:fs/promises'

export async function processRequest(data: Data) {
  const config = JSON.parse(
    await fs.readFile('./config.json', 'utf-8')
  )
  const template = await fs.readFile('./template.html', 'utf-8')

  return render(template, data, config)
}
```

**正确（把配置与模板提升到模块层）：**

```typescript
import fs from 'node:fs/promises'

const configPromise = fs
  .readFile('./config.json', 'utf-8')
  .then(JSON.parse)
const templatePromise = fs.readFile('./template.html', 'utf-8')

export async function processRequest(data: Data) {
  const [config, template] = await Promise.all([
    configPromise,
    templatePromise,
  ])

  return render(template, data, config)
}
```

适合使用这个模式的场景：

- 为生成 OG 图片加载字体
- 加载静态 logo、图标或水印
- 读取运行时不会变化的配置文件
- 加载邮件模板或其他静态模板
- 任何在所有请求中都保持不变的静态资源

不适合使用这个模式的场景：

- 随请求或用户变化的资源
- 运行时可能变化的文件（改用带 TTL 的缓存）
- 常驻内存会占用过多内存的大文件
- 不应长期驻留在内存中的敏感数据

在 Vercel 的 [Fluid Compute](https://vercel.com/docs/fluid-compute) 下，模块层缓存尤其有效，因为多个并发请求共享同一个函数实例。静态资源会跨请求常驻内存，没有冷启动的额外代价。

在传统 serverless 下，每次冷启动都会重新执行模块层代码，但后续的热调用会复用已加载的资源，直到该实例被回收。
