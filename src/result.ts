export type Ok<T> = {
    readonly ok:true,
    readonly data:T,
    readonly error:null
}
export type Err<E> = {
    readonly ok:false,
    readonly data:null,
    readonly error:E
} 

export interface ResultMethods<T,E> {
    //mapOk()：保留Result状态,转换成功值
    mapOk<U>(fn: (data: T) => U): Result<U,E>;

    //mapErr():
    mapErr<F>(fn: (error: E) => F): Result<T,F>
    // andThen()：错误传播
    andThen<U,F>(fn: (data: T) => Result<U,F>): Result<U,E|F>;

    // match()：显式处理ok和error分支
    match<R>(handlers:{
        ok:(data: T) => R;
        err:(error: E) => R
    }):R
}

export type ResultState<T,E> = Ok<T> | Err<E>
export type Result<T,E = unknown> = ResultState<T,E> & ResultMethods<T,E>

export function Ok<T>(data: T): Result<T, never> {
    return createResult({
        ok:true as const,
        data,
        error:null
    });
}
export function Err<E>(error: E): Result<never, E> {
    return createResult({
        ok:false as const,
        data:null,
        error
    });
}

// 共享原型
const resultPrototype = {
    mapOk<T,E,U>(
        this: Result<T,E>,
        fn:(data:T) => U
    ): Result<U,E> {
        if (!this.ok) return Err(this.error);
        return Ok(fn(this.data));
    },

    mapErr<T,E,F>(
        this: Result<T,E>,
        fn:(error: E) => F
    ): Result<T,F> {
        if (this.ok) return Ok(this.data);
        return Err(fn(this.error));
    },

    andThen<T,E,U,F>(
        this:Result<T,E>,
        fn:(data: T) => Result<U,F>
    ): Result<U,E | F> {
        if(!this.ok) return Err(this.error);
        return fn(this.data);
    },

    match<T,E,R>(
        this:Result<T,E>,
        handlers:{
            ok: (data: T) => R,
            err: (error: E) => R,
        }
    ): R {
        return this.ok
            ? handlers.ok(this.data)
            : handlers.err(this.error)
    }
}

function createResult<T extends object>(
    state: T
): T & typeof resultPrototype {
    return Object.assign(
        Object.create(resultPrototype),
        state
    )
}

//避免将异步传给同步
type SyncValue<R> = R extends PromiseLike<unknown> ? never : R;

//同步
export function safeRunSync<Args extends unknown[],T> (
    fn:(...args:Args) => T & SyncValue<T>,
    ...args:Args
): Result<T,unknown> {
    try {
        return Ok(fn(...args));
    } catch (error: unknown) {
        return Err(error);
    }
}
//异步
export async function safeRunAsync<Args extends unknown[],T>(
    fn:(...args:Args) => PromiseLike<T>,
    ...args:Args
): Promise<Result<Awaited<T>,unknown>> {
    try {
        return Ok(await fn(...args));
    } catch (error: unknown) {
        return Err(error);
    }
}
