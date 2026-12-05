import { hello } from "./hello.ts";

// App 的每一個功能都要登記在這裡；沒登記的，畫面、API、操作台都看不到。
export const actions = [hello] as const;
