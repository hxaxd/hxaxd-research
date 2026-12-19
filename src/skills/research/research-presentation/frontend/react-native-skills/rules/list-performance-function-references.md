---
title: Optimize List Performance with Stable Object References
impact: CRITICAL
impactDescription: virtualization relies on reference stability
tags: lists, performance, flatlist, virtualization
---

## 用稳定的对象引用优化列表性能

不要把数据先 map 或 filter 再传给虚拟化列表。虚拟化依赖对象引用的稳定性来判断哪些内容发生了变化——新的引用会导致所有可见项整体重渲染。请尽量在列表父级阻止频繁渲染。

必要时，在列表项内部使用上下文选择器。

**错误（每次按键都创建新的对象引用）：**

```tsx
function DomainSearch() {
  const { keyword, setKeyword } = useKeywordZustandState()
  const { data: tlds } = useTlds()

  // Bad: creates new objects on every render, reparenting the entire list on every keystroke
  const domains = tlds.map((tld) => ({
    domain: `${keyword}.${tld.name}`,
    tld: tld.name,
    price: tld.price,
  }))

  return (
    <>
      <TextInput value={keyword} onChangeText={setKeyword} />
      <LegendList
        data={domains}
        renderItem={({ item }) => <DomainItem item={item} keyword={keyword} />}
      />
    </>
  )
}
```

**正确（稳定的引用，在项内部做转换）：**

```tsx
const renderItem = ({ item }) => <DomainItem tld={item} />

function DomainSearch() {
  const { data: tlds } = useTlds()

  return (
    <LegendList
      // good: as long as the data is stable, LegendList will not re-render the entire list
      data={tlds}
      renderItem={renderItem}
    />
  )
}

function DomainItem({ tld }: { tld: Tld }) {
  // good: transform within items, and don't pass the dynamic data as a prop
  // good: use a selector function from zustand to receive a stable string back
  const domain = useKeywordZustandState((s) => s.keyword + '.' + tld.name)
  return <Text>{domain}</Text>
}
```

**更新父级数组引用：**

只要内部的各项对象引用是稳定的，创建新的数组实例是可以的。例如，当你对一组对象排序时：

```tsx
// good: creates a new array instance without mutating the inner objects
// good: parent array reference is unaffected by typing and updating "keyword"
const sortedTlds = tlds.toSorted((a, b) => a.name.localeCompare(b.name))

return <LegendList data={sortedTlds} renderItem={renderItem} />
```

尽管这创建了一个新数组实例 `sortedTlds`，其内部的对象引用仍然是稳定的。

**用 zustand 处理动态数据（避免父级重渲染）：**

```tsx
const useSearchStore = create<{ keyword: string }>(() => ({ keyword: '' }))

function DomainSearch() {
  const { data: tlds } = useTlds()

  return (
    <>
      <SearchInput />
      <LegendList
        data={tlds}
        // if you aren't using React Compiler, wrap renderItem with useCallback
        renderItem={({ item }) => <DomainItem tld={item} />}
      />
    </>
  )
}

function DomainItem({ tld }: { tld: Tld }) {
  // Select only what you need—component only re-renders when keyword changes
  const keyword = useSearchStore((s) => s.keyword)
  const domain = `${keyword}.${tld.name}`
  return <Text>{domain}</Text>
}
```

现在虚拟化在输入时可以跳过未变化的项。按键时只有可见项（约 20 个）重渲染，而不是父级。

**在列表项内部基于父级数据派生状态（避免父级重渲染）：**

对于数据依赖于父级状态的条件组件，这个模式更为重要。例如，如果你在判断某一项是否被收藏，只要由项自身负责访问状态而不是父级，那么切换收藏就只会重渲染一个组件：

```tsx
function DomainItemFavoriteButton({ tld }: { tld: Tld }) {
  const isFavorited = useFavoritesStore((s) => s.favorites.has(tld.id))
  return <TldFavoriteButton isFavorited={isFavorited} />
}
```

注意：如果你使用 React Compiler，可以直接在列表项内读取 React Context 的值。虽然大多数情况下这比使用 Zustand 选择器稍慢，但影响可能可以忽略。
