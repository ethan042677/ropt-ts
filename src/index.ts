export type { Option } from "./option.js";

export type { Result, ResultState, ResultMethods } from "./result.js";

// Ok / Err 同时导出类型与构造器两种含义
export { Ok, Err, safeRunSync, safeRunAsync } from "./result.js";
