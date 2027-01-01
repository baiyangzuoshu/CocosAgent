import type { Bind } from './signals'
import { jsx, type Child, type Component, type Element } from './jsx-runtime'
import type { NodeRef } from './hooks'

export type Size = readonly [number, number]
export interface Props {
    id?: string
    ref?: NodeRef
    children?: Child
}
export interface NodeProps extends Props {
    x?: Bind<number>
    y?: Bind<number>
    size?: Size
    scale?: Bind<number>
    angle?: Bind<number>
    opacity?: Bind<number>
    color?: Bind<string>
    active?: Bind<boolean>
}
export interface CanvasProps extends Props {
    size?: Size
    fitWidth?: boolean
    fitHeight?: boolean
}
export interface SpriteProps extends NodeProps { src: string }
export interface LabelProps extends NodeProps {
    text: Bind<string | number>
    fontSize?: Bind<number>
    fontFamily?: Bind<string>
    bold?: Bind<boolean>
}
export interface ButtonProps extends NodeProps {
    src?: string
    size: Size
    onClick: () => void
    interactable?: Bind<boolean>
    zoomScale?: number
    duration?: number
}

export type Kind = 'Scene' | 'Canvas' | 'Node' | 'Sprite' | 'Label' | 'Button'
export const kinds = new Map<Component, Kind>()

// 保留函数签名供 TypeScript 校验 JSX 属性，原生组件由适配器直接实例化。
function builtin<P extends Props>(kind: Kind) {
    function factory(props: P): Element { return jsx(factory, props) }
    kinds.set(factory, kind)
    return factory
}

export const Scene = builtin<Props>('Scene')
export const Canvas = builtin<CanvasProps>('Canvas')
export const Node = builtin<NodeProps>('Node')
export const Sprite = builtin<SpriteProps>('Sprite')
export const Label = builtin<LabelProps>('Label')
export const Button = builtin<ButtonProps>('Button')
