import { jsx, type Component, type Key, type Source, type Element } from './jsx-runtime'
import './bridge'
export { Fragment, type JSX } from './jsx-runtime'

export function jsxDEV(type: Component, props: object, key: Key | undefined,
                       staticChildren: boolean, source: Source): Element {
    return { ...jsx(type, props, key), source }
}
