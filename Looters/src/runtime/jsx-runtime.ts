// 自动 JSX 转换只构造描述。组件函数在挂载时才执行，每次挂载都有独立的作用域。
export type Key = string | number
export type Child = Element | boolean | null | undefined | readonly Child[]
export type Source = { fileName: string, lineNumber: number, columnNumber: number }
export type Component = (props: never) => Element
export interface Element {
    readonly type: Component
    readonly props: object
    readonly key?: Key
    readonly source?: Source
}

export namespace JSX {
    export type Element = import('./jsx-runtime').Element
    export interface ElementChildrenAttribute { children: unknown }
    export interface IntrinsicAttributes { key?: Key }
    export interface IntrinsicElements {}
}

export function jsx(type: Component, props: object, key?: Key): Element {
    return { type, props, key }
}

export const jsxs = jsx

export function Fragment(props: { children?: Child }): Element {
    return jsx(Fragment, props)
}
