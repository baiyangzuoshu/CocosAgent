import { resources } from '../../platform/resources'
import { BundleName } from '../../Scripts/Constant'

export class ResManager extends cc.Component {
    public static Instance: ResManager
    public static getInstance() { return ResManager.Instance }
    onLoad() { ResManager.Instance = this }
    public async IE_GetAsset<T extends cc.Asset>(bundleName: string, assetPath: string, assetType: new (...args: any[]) => T) {
        if (bundleName !== BundleName) throw new Error('未注册资源包 ' + bundleName)
        return resources.asset(assetPath, assetType)
    }
}
