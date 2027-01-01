// Creator 的公开声明省略了部分 2.4 内部接口，保留供旧组件使用。
declare namespace cc {
    interface Node {
        _touchListener: { setSwallowTouches(value: boolean): void }
        _renderFlag: number
    }
    interface RenderComponent { _assembler: Assembler2D }
    interface Color { _val: number }
    class Assembler2D {
        _renderData: { uintVDatas: Uint32Array[] }
        floatsPerVert: number
        colorOffset: number
        updateColor(...args: any[]): void
    }
    const RenderFlow: { FLAG_COLOR: number }
}
