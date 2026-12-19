---
title: 为 localStorage 数据加上版本并精简内容
impact: MEDIUM
impactDescription: 防止 schema 冲突，减小存储体积
tags: client, localStorage, storage, versioning, data-minimization
---

## 为 localStorage 数据加上版本并精简内容

给键加上版本前缀，并且只存需要的字段。这样能防止 schema 冲突，也避免不小心把敏感数据存进去。

**错误：**

```typescript
// No version, stores everything, no error handling
localStorage.setItem('userConfig', JSON.stringify(fullUserObject))
const data = localStorage.getItem('userConfig')
```

**正确：**

```typescript
const VERSION = 'v2'

function saveConfig(config: { theme: string; language: string }) {
  try {
    localStorage.setItem(`userConfig:${VERSION}`, JSON.stringify(config))
  } catch {
    // Throws in incognito/private browsing, quota exceeded, or disabled
  }
}

function loadConfig() {
  try {
    const data = localStorage.getItem(`userConfig:${VERSION}`)
    return data ? JSON.parse(data) : null
  } catch {
    return null
  }
}

// Migration from v1 to v2
function migrate() {
  try {
    const v1 = localStorage.getItem('userConfig:v1')
    if (v1) {
      const old = JSON.parse(v1)
      saveConfig({ theme: old.darkMode ? 'dark' : 'light', language: old.lang })
      localStorage.removeItem('userConfig:v1')
    }
  } catch {}
}
```

**只存服务端响应里最少的字段：**

```typescript
// User object has 20+ fields, only store what UI needs
function cachePrefs(user: FullUser) {
  try {
    localStorage.setItem('prefs:v1', JSON.stringify({
      theme: user.preferences.theme,
      notifications: user.preferences.notifications
    }))
  } catch {}
}
```

**始终包在 try-catch 里：** 在无痕/隐私浏览模式（Safari、Firefox）、超出配额或存储被禁用时，`getItem()` 与 `setItem()` 都会抛错。

**收益：** 通过版本化实现 schema 演进、减小存储体积、避免存入 token/PII/内部标志。
