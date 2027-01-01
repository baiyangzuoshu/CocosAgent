import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIEventName, UIName, BundleName } from '../../Constant';

export default class UIGameBlockUnlockUICtrl extends UIPop {
    async onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameBlockUnlock);
        this.AddButtonListener('bg/cancleBtn', this.onCloseClick, this);
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIGame_kongtou);
        this.closeSelf();
    }

    async initData(data: string) {
        const _node = this.getChildByUrl(`bg/bg`);
        const _node2 = this.getChildByUrl(`bg/xx`);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_xingxing',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;
        const view = cc.instantiate(prefab);
        const prefab2 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_gang',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab2) return;
        const view2 = cc.instantiate(prefab2);
        view2.parent = _node;
        view.parent = _node2;
        this.getChildByUrl(`bg/${data}`).active = true;
    }
    protected adaptPC() {
        this.node.scale = 1.15;
    }
}
