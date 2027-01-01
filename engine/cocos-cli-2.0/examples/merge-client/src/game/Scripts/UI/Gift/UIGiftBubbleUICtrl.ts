import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import { type activityItemData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import { UIEventName } from '../../Config/UIEventName';

export default class UIGiftBubbleUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIGiftBubble);
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/btn_ok', this.OnKeyCodeBackPop, this);

        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.initCommonTimeFx();
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/zk_ppdfj_04/wjtl_bg_02'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1.2);
        }
    }

    protected start(): void {
        for (let i = 1; i < 8; i++) {
            if (4 === i || 3 === i) continue;
            cc.tween(this.getChildByUrl(`bg/zk_ppdfj_0${i}`))
                .repeatForever(cc.tween().to(1.5, { scale: 0.8 }).to(1.5, { scale: 1 }))
                .start();
        }
        // zk_ppdfj_03 左右摇动 30 度动画
        const node3 = this.getChildByUrl('bg/zk_ppdfj_03');
        if (node3) {
            cc.tween(node3)
                .repeatForever(
                    cc
                        .tween()
                        .to(0.8, { angle: -10 }, { easing: 'sineInOut' })
                        .to(0.8, { angle: 10 }, { easing: 'sineInOut' }),
                )
                .start();
        }
        //
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            ActivityType.GiftBubble,
        ) as activityItemData;
        if (!saleBubbleTime) return;

        const diffTime = PlayerManager.getInstance().getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        const end_time = saleBubbleTime['end_time'];
        const time = end_time - currentTime;
        this.getChildByUrl('bg/time').getComponent(cc.Label).string = MathUtil.formatCountdown(time);
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    // update (dt) {}
}
