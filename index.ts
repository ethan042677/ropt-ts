type Option<T> = T | null;

type Ok<T> = {
    readonly ok:true,
    readonly data:T,
    readonly error:null
}
type Err<E> = {
    readonly ok:false,
    readonly data:null,
    readonly error:E
} 

interface ResultMethods<T,E> {
    //map()：保留Result状态,转换成功值
    map<U>(fn: (data: T) => U): Result<U,E>;

    // andThen()：错误传播
    andThen<U,F>(fn: (data: T) => Result<U,F>): Result<U,E|F>;

    // match()：显式处理ok和error分支
    match<R>(headers:{
        ok:(data: T) => R;
        err:(error: E) => R
    }):R
}

type Result<T,E = unknown> = (Ok<T> | Err<E>) & ResultMethods<T,E>;

function Ok<T>(data: T): Result<T, never> {
    return createResult({
        ok:true as const,
        data,
        error:null
    }) as Result<T, never>;
}
function Err<E>(error: E): Result<never, E> {
    return createResult({
        ok:false as const,
        data:null,
        error
    }) as Result<never, E>;
}

// 共享原型
const resultPrototype = {
    map<T,E,U>(
        this: Result<T,E>,
        fn:(data:T) => U
    ): Result<U,E> {
        const state: Ok<T> | Err<E> = this;
        if (!state.ok) {
            return Err(state.error);
        }

    return Ok(fn(state.data));
    },

    andThen<T,E,U,F>(
        this:Result<T,E>,
        fn:(data: T) => Result<U,F>
    ): Result<U,E | F> {
        if(!this.ok){
            return Err(this.error);
        }
        return fn(this.data);
    },

    match<T,E,R>(
        this:Result<T,E>,
        headers:{
            ok: (data: T) => R,
            err: (error: E) => R,
        }
    ): R {
        return this.ok
            ? headers.ok(this.data)
            : headers.err(this.error)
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
type SyncValue<T> = T extends PromiseLike<unknown> ? never : T;

//同步
function safeFun<Args extends unknown[],T> (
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
async function safeFunAsync<Args extends unknown[],T>(
    fn:(...args:Args) => PromiseLike<T>,
    ...args:Args
): Promise<Result<Awaited<T>,unknown>> {
    try {
        return Ok(await fn(...args));
    } catch (error: unknown) {
        return Err(error);
    }
}



