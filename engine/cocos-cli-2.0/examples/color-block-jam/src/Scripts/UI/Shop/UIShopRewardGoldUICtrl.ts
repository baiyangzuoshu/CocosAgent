import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, ArtPath, SoundID, UIName } from '../../Constant';

export default class UIShopRewardGoldUICtrl extends UIPop {
    realHeight!: number;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIShopRewardGold);
    }

    protected adaptPC() {
        this.node.scale = 1.2;
    }

    async initData(data: string) {
        this.AddButtonListener('bg3/useBtn', this.onCloseClick, this);
        const FX_tongyong_gang = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_gang,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_tongyong_gang);
        fx.parent = this.getChildByUrl('bg3/title');
        fx.setPosition(0, -200, 0);
        fx.getComponent(cc.Animation).play('tongyongg');
        const FX_tongyong_xingxing = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_xingxing,
            cc.Prefab,
        )) as cc.Prefab;
        const fx2 = cc.instantiate(FX_tongyong_xingxing);
        fx2.parent = this.getChildByUrl('bg3/xx');
        this.getChildByUrl('bg3/jimeng/New Label').getComponent(cc.Label).string = `x${data}`;
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
