---
title: 有策略地使用 Suspense 边界
impact: HIGH
impactDescription: 更快的首次绘制
tags: async, suspense, streaming, layout-shift
---

## 有策略地使用 Suspense 边界

与其在异步组件里 await 数据之后才返回 JSX，不如用 Suspense 边界让外层 UI 在数据加载期间更快显示出来。

**错误（外层被数据获取阻塞）：**

```tsx
async function Page() {
  const data = await fetchData() // Blocks entire page
  
  return (
    <div>
      <div>Sidebar</div>
      <div>Header</div>
      <div>
        <DataDisplay data={data} />
      </div>
      <div>Footer</div>
    </div>
  )
}
```

尽管只有中间那一块需要数据，整个布局却都在等待数据。

**正确（外层立即显示，数据流式到达）：**

```tsx
function Page() {
  return (
    <div>
      <div>Sidebar</div>
      <div>Header</div>
      <div>
        <Suspense fallback={<Skeleton />}>
          <DataDisplay />
        </Suspense>
      </div>
      <div>Footer</div>
    </div>
  )
}

async function DataDisplay() {
  const data = await fetchData() // Only blocks this component
  return <div>{data.content}</div>
}
```

Sidebar、Header 与 Footer 立即渲染，只有 DataDisplay 在等待数据。

**替代方案（在多个组件之间共享 promise）：**

```tsx
function Page() {
  // Start fetch immediately, but don't await
  const dataPromise = fetchData()
  
  return (
    <div>
      <div>Sidebar</div>
      <div>Header</div>
      <Suspense fallback={<Skeleton />}>
        <DataDisplay dataPromise={dataPromise} />
        <DataSummary dataPromise={dataPromise} />
      </Suspense>
      <div>Footer</div>
    </div>
  )
}

function DataDisplay({ dataPromise }: { dataPromise: Promise<Data> }) {
  const data = use(dataPromise) // Unwraps the promise
  return <div>{data.content}</div>
}

function DataSummary({ dataPromise }: { dataPromise: Promise<Data> }) {
  const data = use(dataPromise) // Reuses the same promise
  return <div>{data.summary}</div>
}
```

两个组件共享同一个 promise，因此只会发生一次获取。布局立即渲染，两个组件一起等待。

**不要使用这种模式的场景：**

- 布局决策所必需的关键数据（会影响定位）
- 首屏之上对 SEO 至关重要的内容
- 小而快的查询，此时 suspense 的开销不划算
- 你希望避免布局偏移（loading → content jump）的情形

**权衡：** 更快的首次绘制 vs 可能的布局偏移。按你的 UX 优先级来取舍。
