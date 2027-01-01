import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID } from '../../Config/Constant';
import type { Item } from '../../Config/JsonTypes';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import UIUtil from '../Util/UIUtil';

export type GiftFinishData = {
    textType: 1 | 2;
    rewards: Item[];
    isCurrent: () => boolean;
    completionPresented?: boolean;
};

export default class UIGiftFinishUICtrl extends UIPop {
    private textType: 1 | 2 = 1;
    private waitingForReward = false;
    private resultSoundPlayed = false;

    onLoad(): void {
        super.onLoad();
        if (util.isAppPCGame()) this.node.scale = 1;
        this.init(UIName.UIGiftFinish, false);
        this.getChildByUrl('bg').active = false;
        this.getChildByUrl('mask').active = false;
        this.getChildByUrl('maskNull').active = true;
        this.AddButtonListener('bg/layout/useBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/btn_close', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UIGiftFinish_rewardClosed, this.showFinish, this);
    }

    initData(data: GiftFinishData): void {
        this.textType = data.textType;
        this.waitingForReward = data.textType === 2 && data.rewards.length > 0;
        if (!this.waitingForReward) this.showFinish();
    }

    public showFinish(): void {
        if (this.isClosing || !cc.isValid(this.node, true) || this.getChildByUrl('bg').active) return;
        this.waitingForReward = false;
        this.getChildByUrl('bg/text1').active = this.textType === 1;
        this.getChildByUrl('bg/cat_stack_end_failure').active = this.textType === 1;
        this.getChildByUrl('bg/text2').active = this.textType === 2;
        this.getChildByUrl('bg/cat_stack_end_success').active = this.textType === 2;
        this.getChildByUrl('mask').active = true;
        this.getChildByUrl('maskNull').active = false;
        this.getChildByUrl('bg').active = true;
        this.playPopEnterAction(() => {
            if (this.isClosing || !cc.isValid(this.node, true) || !this.node.activeInHierarchy) return;
            // 飞行结束后才入场；再避开 getreward 的末尾（0.885 秒音源、最短 0.6 秒飞行）。
            if (this.textType === 2) this.scheduleOnce(this.playResultSound, 0.2);
            else this.playResultSound();
        });
    }

    private playResultSound(): void {
        if (
            this.resultSoundPlayed ||
            this.isClosing ||
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            !this.getChildByUrl('bg').active
        )
            return;
        this.resultSoundPlayed = true;
        SoundManager.Instance.PlaySound(this.textType === 2 ? SoundID.matchLuckyShort : SoundID.giftStackFinishTimeout);
    }

    public closeSelf(cb: string = '', data?: unknown): void {
        this.unschedule(this.playResultSound);
        super.closeSelf(cb, data);
    }

    protected onDestroy(): void {
        this.unschedule(this.playResultSound);
        super.onDestroy();
    }

    private onCloseClick(): void {
        if (this.waitingForReward) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private onKeyCodeBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIGiftFinish)) this.onCloseClick();
    }
}
