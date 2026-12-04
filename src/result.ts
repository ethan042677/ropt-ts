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

interface ResultMethods<T, E> {
    map<U>(
        fn: (data: T) => U
    ): Result<U, E>;

    andThen<U, F>(
        fn: (data: T) => Result<U, F>
    ): Result<U, E | F>;

    match<R>(handlers: {
        ok: (data: T) => R;
        err: (error: E) => R;
    }): R;
}

export type Result<T, E = unknown> =
    (Ok<T> | Err<E>) & ResultMethods<T, E>;


// ================================
// Result Prototype
// ================================

const resultPrototype = {
    map<T, E, U>(
        this: Result<T, E>,
        fn: (data: T) => U
    ): Result<U, E> {
        const state: Ok<T> | Err<E> = this;

        if (!state.ok) {
            return Err(state.error);
        }

        return Ok(fn(state.data));
    },

    andThen<T, E, U, F>(
        this: Result<T, E>,
        fn: (data: T) => Result<U, F>
    ): Result<U, E | F> {
        const state: Ok<T> | Err<E> = this;

        if (!state.ok) {
            return Err(state.error);
        }

        return fn(state.data);
    },

    match<T, E, R>(
        this: Result<T, E>,
        handlers: {
            ok: (data: T) => R;
            err: (error: E) => R;
        }
    ): R {
        const state: Ok<T> | Err<E> = this;

        return state.ok
            ? handlers.ok(state.data)
            : handlers.err(state.error);
    }
};


// ================================
// Result Factory
// ================================

function createResult<T, E>(
    state: Ok<T> | Err<E>
): Result<T, E> {
    return Object.assign(
        Object.create(resultPrototype),
        state
    ) as Result<T, E>;
}


// ================================
// Constructors
// ================================

export function Ok<T>(
    data: T
): Result<T, never> {
    return createResult<T, never>({
        ok: true,
        data,
        error: null
    });
}

export function Err<E>(
    error: E
): Result<never, E> {
    return createResult<never, E>({
        ok: false,
        data: null,
        error
    });
}


// ================================
// safeRun
// ================================

function isPromiseLike<T = unknown>(
    value: unknown
): value is PromiseLike<T> {
    return (
        (typeof value === "object" ||
            typeof value === "function") &&
        value !== null &&
        typeof (value as { then?: unknown }).then === "function"
    );
}

type AnyFunction = (...args: any[]) => unknown;

// Async overload
export function safeRun<Args extends unknown[], T>(
    fn: (...args: Args) => PromiseLike<T>,
    ...args: Args
): Promise<Result<Awaited<T>, unknown>>;

// Sync overload
export function safeRun<Args extends unknown[], T>(
    fn: (...args: Args) => T,
    ...args: Args
): Result<T, unknown>;

// Implementation
export function safeRun(
    fn: AnyFunction,
    ...args: any[]
): Result<unknown, unknown> |
    Promise<Result<unknown, unknown>> {

    try {
        const value: unknown = fn(...args);

        if (isPromiseLike(value)) {
            return Promise.resolve(value).then(
                data => Ok(data),
                (error: unknown) => Err(error)
            );
        }

        return Ok(value);

    } catch (error: unknown) {
        return Err(error);
    }
}
