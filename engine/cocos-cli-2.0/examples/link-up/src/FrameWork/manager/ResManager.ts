import { asset } from '../../platform/resources'
import { BundleName } from '../../Scripts/Constant'

export class ResManager extends cc.Component {
    static Instance: ResManager
    static getInstance() { return this.Instance }
    onLoad() { ResManager.Instance = this }

    async IE_GetAsset<T extends cc.Asset>(bundle: string, key: string, kind: new (...args: any[]) => T) {
        if (bundle !== BundleName.BundleMain) throw new Error('未知资源包 ' + bundle)
        return asset(key, kind)
    }
}
