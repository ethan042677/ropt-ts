# ropt-ts

**Explicit Risks. Minimal Overhead. Developer Freedom.**

一个轻量级 TypeScript 工具集，通过 `Option` 和 `Result` 显式表达空值与操作失败，减少隐式风险。

## 设计原则

- **显式（Explicit）**：让函数返回类型表达可能出现的状态。
    
- **轻量（Minimal）**：使用 TypeScript 联合类型和类型收窄，不复制 Rust 的完整体系。
    
- **自由（Freedom）**：由开发者决定在哪里处理、转换或传播错误。
    
- **渐进（Progressive）**：只在有明确收益的业务边界引入。
    

## Installation（安装）

```ts
npm install ropt-ts
```

## Option（空值管理）

表示一个值可能不存在，不额外引入 `Some` / `None` 包装。

```ts
export type Option<T> = NonNullable<T> | null;
```

使用示例：

```ts
function findUser(id: number): Option<User> {
  return users.find(user => user.id === id) ?? null;
}

const user = findUser(1);

if (user === null) return;

console.log(user.name);
```

约定：

- 使用 `null` 表示值不存在。
    
- 将外部来源的 `undefined` 统一转换为 `null`。
    
- 推荐开启 `strictNullChecks`。
    

## Result（结果管理）

表示一个操作成功或失败。使用 `ok` 作为判别字段，`data` 和 `error` 分别承载成功值与错误。

### Type Definition（类型定义）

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

export type ResultState<T, E> = Ok<T> | Err<E>;

export interface ResultMethods<T, E> {
  mapOk<U>(fn: (data: T) => U): Result<U, E>;

  mapErr<F>(fn: (error: E) => F): Result<T, F>;

  andThen<U, F>(
    fn: (data: T) => Result<U, F>
  ): Result<U, E | F>;

  match<R>(handlers: {
    ok: (data: T) => R;
    err: (error: E) => R;
  }): R;
}

export type Result<T, E = unknown> =
  ResultState<T, E> & ResultMethods<T, E>;
```

### Constructors（构造结果）

```ts
return Ok(user);

return Err({
  code: "USER_NOT_FOUND",
  message: "用户不存在"
});
```

成功后可以通过类型收窄直接使用数据：

```ts
const result = getUser(1);

if (!result.ok) {
  handleError(result.error);
  return;
}

console.log(result.data.name);
```

### Result Methods（操作方法）

|方法|用途|
|---|---|
|`mapOk(fn)`|转换成功值，保留错误状态|
|`mapErr(fn)`|转换错误值，保留成功状态|
|`andThen(fn)`|链接下一个 Result 操作，传播错误|
|`match({ ok, err })`|显式处理成功和失败分支|

#### mapOk

只转换成功值，不改变 Result 状态。

```ts
const result = Ok(10)
  .mapOk(value => value * 2);

// Result<number, never>
```

#### mapErr

只转换错误值，不改变 Result 状态。

```ts
const result = Err(new Error("Database error"))
  .mapErr(error => ({
    code: "DATABASE_ERROR",
    message: error.message
  }));
```

#### andThen

链接多个可能失败的操作，自动传播错误。

```ts
const result = getUser(id)
  .andThen(validateUser)
  .andThen(getOrders)
  .mapOk(orders => orders.length);
```

`andThen` 会合并不同步骤的错误类型，例如 `E1 | E2`。

#### match

显式处理两个分支，得到最终结果。

```ts
const message = result.match({
  ok: data => `操作成功：${data}`,
  err: error => `操作失败：${String(error)}`
});
```

**注意：**

- `mapOk`、`mapErr` 和 `andThen` 不捕获回调自身抛出的异常。
    
- `andThen` 用于同步 Result 链，不自动处理 Promise。
    
- Result 不强制消费，开发者自行决定错误处理策略。
    

## safeRun（异常边界）

将第三方库、原生 API 等可能通过 `throw` 或 Promise rejection 暴露错误的操作转换为 Result。

提供同步和异步两个独立 API。

### safeRunSync（同步执行）

```ts
export function safeRunSync<Args extends unknown[], T>(
  fn: (...args: Args) => T & SyncValue<T>,
  ...args: Args
): Result<T, unknown>;
```

使用示例：

```ts
const parsed = safeRunSync(
  () => JSON.parse(json)
);

if (!parsed.ok) {
  console.error(parsed.error);
  return;
}
```

### safeRunAsync（异步执行）

```ts
export async function safeRunAsync<Args extends unknown[], T>(
  fn: (...args: Args) => PromiseLike<T>,
  ...args: Args
): Promise<Result<Awaited<T>, unknown>>;
```

使用示例：

```ts
const response = await safeRunAsync(
  () => fetch(url)
);

if (!response.ok) {
  console.error(response.error);
  return;
}
```

### Error Boundary（错误边界约定）

- `safeRunSync` 捕获同步执行异常。
    
- `safeRunAsync` 捕获函数调用时的同步异常和异步 rejection。
    
- 不负责判断业务错误，也不自动记录日志。
    
- 已经返回 Result 的业务函数直接调用，不要重复包装。
    
- `fetch` 收到 HTTP 404 等响应时通常仍会 resolve，HTTP 状态需要单独检查。
    
- 同步版本通过类型约束排除可识别的 PromiseLike 返回值，但 `unknown` 和 `any` 可能绕过该约束。
    

## Option 与 Result 组合

两者解决不同的问题，可以组合使用。

```ts
function findUser(
  id: number
): Result<Option<User>, DatabaseError> {
  // Ok(user)：查询成功且用户存在
  // Ok(null)：查询成功但用户不存在
  // Err(error)：查询失败
}
```

|返回值|含义|
|---|---|
|`Ok(user)`|操作成功，数据存在|
|`Ok(null)`|操作成功，数据不存在|
|`Err(error)`|操作失败|

`Option` 表达值是否存在；`Result` 表达操作是否成功。

## ResultState 与 Serialization（状态与序列化）

`ResultState<T, E>` 用于描述纯状态数据，与包含操作方法的 `Result<T, E>` 分离。

```ts
const result = Ok(100);

const json = JSON.stringify(result);
```

由于 Result 方法位于共享原型上，JSON 序列化不会包含这些方法，只会处理实例自身的状态数据。

但需要注意：

```ts
const parsed = JSON.parse(json);
```

反序列化得到的是普通对象，不会自动恢复 Result 原型方法。

使用时应先验证外部数据，再通过 `Ok` / `Err` 重建 Result。

目前不提供内置序列化器或反序列化器。

另外，`Error` 对象、循环引用、BigInt 等数据需要单独考虑其 JSON 序列化限制。

## Constraints & Non-goals（约束与非目标）

- 推荐开启 TypeScript `strict`，至少开启 `strictNullChecks`。
    
- 不自动捕获所有异常，需要时显式使用 `safeRunSync` 或 `safeRunAsync`。
    
- 不强制消费每一个 Result。
    
- 不替代业务校验和错误处理。
    
- 不自动处理回调异常。
    
- 暂不提供 `unwrap`、Fallible 或 ESLint 强制规则。
    
- 不追求完整复制 Rust 的类型系统。
    

## Performance（性能）

- `Option` 是类型别名，不创建包装对象。
    
- `Result` 的 `Ok` / `Err` 会创建状态对象。
    
- Result 实例通过共享原型复用方法，避免重复创建实例方法。
    
- `safeRunSync` 使用同步异常边界，`safeRunAsync` 使用 async/await。
    
- 实际性能开销应以目标项目的 benchmark 为准。