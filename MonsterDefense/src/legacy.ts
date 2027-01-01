import { installDragonCanvas } from './dragon-canvas'
import { bones, groups } from './creator245'

type Assets = { asset(key: string): Promise<cc.Asset> }

// 编辑器会为龙骨资产生成专用类型。CLI 读取的是原始 JSON，需要先恢复骨骼、图集和纹理的对应关系。
export async function installLegacyAssets(resources: Assets) {
    const engine = cc as any
    const db = (globalThis as any).dragonBones
    const pairs = new Map<string, { skeleton: any, atlas: any }>()
    await Promise.all(Object.entries(bones).map(async ([key, [ske, tex, png]]) => {
        const [s, t, frame] = await Promise.all([
            resources.asset(ske) as Promise<cc.JsonAsset>,
            resources.asset(tex) as Promise<cc.JsonAsset>,
            resources.asset(png) as Promise<cc.SpriteFrame>
        ])
        const [skeId, atlasId] = key.split('#')
        const skeleton = new db.DragonBonesAsset()
        const atlas = new db.DragonBonesAtlasAsset()
        skeleton._uuid = skeId
        skeleton.dragonBonesJson = JSON.stringify(s.json)
        atlas._uuid = atlasId
        atlas.atlasJson = JSON.stringify(t.json)
        atlas.texture = frame.getTexture()
        pairs.set(key, { skeleton, atlas })
    }))
    // 场景把关卡表直接绑定在 CanvasController 上，需要在实例化前加入资源缓存。
    await resources.asset('resources/data/gk.json')
    const canvas = cc.game.renderType !== cc.game.RENDER_TYPE_WEBGL
    engine.ArmatureDisplay = engine.Class({
        name: 'MonsterArmatureDisplay',
        extends: db.ArmatureDisplay,
    })
    // 怪物脚本会在节点进入场景前切换 armatureName，必须在属性还原时完成绑定。
    Object.defineProperty(engine.ArmatureDisplay.prototype, 'sourceKey', {
        set(key: string) {
            const pair = pairs.get(key)
            if (!pair) throw new Error('缺少龙骨图集 ' + key)
            this._N$dragonAsset = pair.skeleton
            this._N$dragonAtlasAsset = pair.atlas
            if (canvas) this._preCacheMode = this._cacheMode = this._N$_defaultCacheMode = 0
        }
    })
    if (canvas) {
        installDragonCanvas(engine.ArmatureDisplay)
        // Canvas 平铺根据 nativeUrl 缓存裁剪帧。内嵌图片没有磁盘 URL，使用目录键区分缓存。
        const bar = 'Texture/ui/img_zhuye_jindu1.png'
        const texture = (await resources.asset(bar) as cc.SpriteFrame).getTexture()
        if (!texture.nativeUrl) Object.defineProperty(texture, 'nativeUrl', { value: bar })
    }
    engine.game.groupList = ['place','turret']
    engine.game.collisionMatrix = [[false,true],[true,false]]
    engine.MonsterGroup = engine.Class({
        name: 'MonsterGroup',
        extends: cc.Component,
        properties: { index: 0 },
        __preload() { this.node.groupIndex = this.index }
    })
}

// 2.4.5 的 groupIndex 属于节点序列化字段，Piece 不会自动还原。
export function adaptViews(views: Record<string, () => any>) {
    for (const name of Object.keys(views)) {
        const indexes = groups[name] ?? {}
        const original = views[name]
        function visit(node: any) {
            const props = node.props
            // 此工程只使用正交 2D，旧场景保存的 Z 偏移会令水晶穿透弹窗。
            if (props.at?.[2] && props.name !== 'Main Camera') props.at[2] = 0
            if (name.endsWith('/gameGuide.prefab') || name.endsWith('/gameGuide2.prefab')) {
                for (const part of props.parts ?? []) {
                    for (const attr of ['_string','_N$string']) {
                        const text = part.props?.[attr]
                        if (typeof text === 'string') part.props[attr] = text
                            .replace('可！提！现！', '仅供试玩').replace('开始赚钱', '开始游戏')
                    }
                }
            }
            for (const part of props.parts ?? []) {
                if (part.type === 'ArmatureDisplay') {
                    delete part.props._N$dragonAsset
                    delete part.props._N$dragonAtlasAsset
                    part.props.sourceKey = part.props._armatureKey
                }
            }
            if (props.slot in indexes) {
                props.parts = [...(props.parts ?? []), { type: 'MonsterGroup', props: { index: indexes[props.slot] } }]
            }
            for (const child of [props.children ?? []].flat()) visit(child)
        }
        views[name] = () => {
            const tree = original()
            visit(tree)
            return tree
        }
    }
}
