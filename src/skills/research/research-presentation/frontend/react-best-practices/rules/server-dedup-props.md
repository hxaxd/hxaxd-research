---
title: 避免 RSC props 中的重复序列化
impact: LOW
impactDescription: 通过避免重复序列化减小网络负载
tags: server, rsc, serialization, props, client-components
---

## 避免 RSC props 中的重复序列化

**影响：LOW（通过避免重复序列化减小网络负载）**

RSC→客户端的序列化是按对象引用去重的，而不是按值。同一个引用 = 只序列化一次；新引用 = 再序列化一次。把转换操作（`.toSorted()`、`.filter()`、`.map()`）放在客户端做，而不是服务端。

**错误（重复传输数组）：**

```tsx
// RSC: sends 6 strings (2 arrays × 3 items)
<ClientList usernames={usernames} usernamesOrdered={usernames.toSorted()} />
```

**正确（只传 3 个字符串）：**

```tsx
// RSC: send once
<ClientList usernames={usernames} />

// Client: transform there
'use client'
const sorted = useMemo(() => [...usernames].sort(), [usernames])
```

**嵌套结构的去重行为：**

去重是递归生效的。影响程度取决于数据类型：

- `string[]`、`number[]`、`boolean[]`：**影响大** - 数组及其所有原始类型元素都被完整复制一遍
- `object[]`：**影响小** - 数组被复制，但嵌套对象按引用去重

```tsx
// string[] - duplicates everything
usernames={['a','b']} sorted={usernames.toSorted()} // sends 4 strings

// object[] - duplicates array structure only
users={[{id:1},{id:2}]} sorted={users.toSorted()} // sends 2 arrays + 2 unique objects (not 4)
```

**破坏去重的操作（会创建新引用）：**

- 数组：`.toSorted()`、`.filter()`、`.map()`、`.slice()`、`[...arr]`
- 对象：`{...obj}`、`Object.assign()`、`structuredClone()`、`JSON.parse(JSON.stringify())`

**更多示例：**

```tsx
// ❌ Bad
<C users={users} active={users.filter(u => u.active)} />
<C product={product} productName={product.name} />

// ✅ Good
<C users={users} />
<C product={product} />
// Do filtering/destructuring in client
```

**例外：** 当转换本身开销很大，或客户端并不需要原始数据时，可以直接传派生数据。
