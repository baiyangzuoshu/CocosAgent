// Creator 2.4.15 Web 的项目补充声明。仅为本工程使用的 API。
declare namespace cc {
    type V3 = ReturnType<typeof v3>
    interface Node {
        destroy(): boolean
        is3DNode: boolean
        groupIndex: number
        setPosition(x: number, y: number, z: number): void
        lookAt(target: V3, up?: V3): void
        eulerAngles: V3
        children: Node[]
    }
    interface Camera {
        node: Node
        alignWithScreen: boolean
        cullingMask: number
        ortho: boolean
        orthoSize: number
        nearClip: number
        farClip: number
        depth: number
        backgroundColor: Color
        getRay(point: Point): { o: V3, d: V3 }
        beforeDraw(): void
    }
    const geomUtils: object
    const visibleRect: {width:number, height:number}
    interface VertexAPI {
        VertexFormat: new (attributes: object[]) => object
        ATTR_POSITION: string
        ATTR_COLOR: string
        ATTR_TYPE_FLOAT32: number
        ATTR_TYPE_UINT8: number
        DS_FUNC_LESS: number
    }
    class Mesh extends Asset {
        init(format: object, count: number, dynamic?: boolean): void
        setVertices(name: string, data: number[]): void
        setIndices(data: number[]): void
        setBoundingBox(min: V3, max: V3): void
    }
    class MeshRenderer extends RenderComponent {
        mesh: Mesh | null
    }
}
