# ropt-ts

**Explicit Risks. Minimal Overhead. Developer Freedom.**

一个轻量级 TypeScript 工具集，用 `Option` 和 `Result` 显式表达空值与操作失败，减少隐式风险。

## 设计原则

- **显式**：让函数返回类型表达可能出现的状态。
- **轻量**：优先使用 TypeScript 联合类型和类型收窄，不复制 Rust 的完整体系。
- **自由**：由开发者决定在哪里处理或传播错误。
- **渐进**：只在有明确收益的业务边界引入。

## Option

表示一个值可能不存在，不额外引入 `Some` / `None` 包装。

```ts
export type Option<T> = NonNullable<T> | null;

function findUser(id: number): Option<User> {
  return users.find(user => user.id === id) ?? null;
}

const user = findUser(1);
if (user === null) return;

console.log(user.name);
```

约定：用 `null` 表示不存在；将外部来源的 `undefined` 统一转换为 `null`。

## Result

表示一个操作成功或失败。`ok` 是判别字段，`data` 和 `error` 分别承载成功值与错误。

```ts
export type Ok<T> = {
  readonly ok: true;
  readonly data: T;
  readonly error: null;
};

export type Err<E> = {
  readonly ok: false;
  readonly data: null;
  readonly error: E;
};

export interface ResultMethods<T, E> {
  map<U>(fn: (data: T) => U): Result<U, E>;
  andThen<U, F>(fn: (data: T) => Result<U, F>): Result<U, E | F>;
  match<R>(handlers: {
    ok: (data: T) => R;
    err: (error: E) => R;
  }): R;
}

export type Result<T, E = string> =
  (Ok<T> | Err<E>) & ResultMethods<T, E>;
```

构造结果：

```ts
return Ok(user);
return Err({ code: "USER_NOT_FOUND", message: "用户不存在" });
```

成功后通过类型收窄直接使用数据：

```ts
const result = getUser(1);

if (!result.ok) {
  handleError(result.error);
  return;
}

console.log(result.data.name);
```

## Result 方法

Result 实例提供三个方法：

| 方法 | 用途 |
|---|---|
| `map(fn)` | 转换成功值，保留 Result 状态和原错误 |
| `andThen(fn)` | 链接下一个 Result 操作；遇到 `Err` 时短路传播 |
| `match({ ok, err })` | 分别处理成功和失败分支 |

```ts
const result = getUser(id)
  .andThen(validateUser)
  .andThen(getOrders)
  .map(orders => orders.length);

const message = result.match({
  ok: count => `订单数：${count}`,
  err: error => `操作失败：${String(error)}`
});
```

`andThen` 会合并各步骤的错误类型，例如 `E1 | E2`。当前 `andThen` 用于同步 Result 链；`map` 和 `andThen` 不捕获回调抛出的异常。

## safeRun

将使用 `throw` 或 Promise rejection 的第三方库、原生 API 转换为 Result。同步函数返回 `Result<T, unknown>`，异步函数返回 `Promise<Result<T, unknown>>`。

```ts
const parsed = safeRun(JSON.parse, json);
const response = await safeRun(fetch, url);

if (!parsed.ok) {
  console.error(parsed.error);
  return;
}
```

- 捕获同步异常和异步 rejection。
- 不负责判断业务错误，也不自动记录日志。
- 已经返回 Result 的业务函数直接调用，不要再用 `safeRun` 包装。
- `fetch` 收到 HTTP 404 等响应时通常仍会 resolve；HTTP 状态需单独检查。

## Option 与 Result 组合

```ts
function findUser(id: number): Result<Option<User>, DatabaseError> {
  // Ok(user)：查询成功且用户存在
  // Ok(null)：查询成功但用户不存在
  // Err(error)：查询失败
}
```

`Option` 表达值是否存在；`Result` 表达操作是否成功，两者职责不同。

## 约束与非目标

- 推荐开启 TypeScript `strict`（至少开启 `strictNullChecks`）。
- 不自动捕获所有异常；需要异常转换时显式使用 `safeRun`。
- 不强制消费每一个 Result，也不替代业务校验。
- 暂不提供 `unwrap`、Fallible 或 ESLint 规则。

## 性能

`Option` 是类型别名，不创建包装对象。`Result` 的 `Ok` / `Err` 会创建状态对象；实例方法通过共享原型复用。实际开销应以目标项目的 benchmark 为准。
