---
title: 把交互逻辑放进事件处理函数
impact: MEDIUM
impactDescription: 避免 effect 重跑与重复的副作用
tags: rerender, useEffect, events, side-effects, dependencies
---

## 把交互逻辑放进事件处理函数

如果某个副作用是由特定的用户操作（提交、点击、拖拽）触发的，就在对应的事件处理函数里执行它。不要把该操作建模成 state + effect；那样会让 effect 在无关变化时也重跑，还可能让操作重复执行。

**错误（把事件建模成 state + effect）：**

```tsx
function Form() {
  const [submitted, setSubmitted] = useState(false)
  const theme = useContext(ThemeContext)

  useEffect(() => {
    if (submitted) {
      post('/api/register')
      showToast('Registered', theme)
    }
  }, [submitted, theme])

  return <button onClick={() => setSubmitted(true)}>Submit</button>
}
```

**正确（在处理函数里做）：**

```tsx
function Form() {
  const theme = useContext(ThemeContext)

  function handleSubmit() {
    post('/api/register')
    showToast('Registered', theme)
  }

  return <button onClick={handleSubmit}>Submit</button>
}
```

参考：[这段代码是否应该挪到事件处理函数里？](https://react.dev/learn/removing-effect-dependencies#should-this-code-move-to-an-event-handler)
