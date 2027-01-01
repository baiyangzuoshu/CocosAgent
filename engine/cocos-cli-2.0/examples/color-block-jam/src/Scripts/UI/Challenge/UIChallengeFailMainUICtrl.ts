import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, UIControllerName, SoundID, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { dailyshowResponse } from '../../types';

export default class UIChallengeFailMainUICtrl extends UIPop {
    private player = PlayerManager.getInstance();
    private showData!: dailyshowResponse;
    passnum!: number;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeFailMain);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    async start() {
        this.AddButtonListener('top/backBtn', this.onCloseClick, this);
        this.AddButtonListener('Btn', this.onCloseClick, this);
        this.AddButtonListener('top/tipBtn', this.onRuleClick, this);
        this.showData = this.player.getDailyshow();
        const passNum = this.player.pass_stage + 1 - this.showData['start_stage'];
        this.passnum = passNum > 7 ? 7 : passNum < 0 ? 0 : passNum;

        const _node2 = this.getChildByUrl(`bg`);
        const prefab2 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_chuanlizi',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab2) return;
        const view2 = cc.instantiate(prefab2);
        view2.parent = _node2;
        const _node = this.getChildByUrl(`main/${this.passnum}/item`);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tiaotai_1',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;
        const view = cc.instantiate(prefab);
        view.parent = _node;
        view.getComponent(cc.Animation).play('tiaotaishibai');
        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = view.getChildByName('me').getChildByName('img').addComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                img.node.width = 166;
                img.node.height = 166;
            }
        }

        this.scheduleOnce(() => {
            this.getChildByUrl('Btn').active = true;
        }, 1.5);
    }

    onRuleClick() {
        this.emitUI(UIControllerName.UIController_uiChallageRule, '');
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
