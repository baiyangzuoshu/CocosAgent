import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import UILabelText from '../Util/UILabelText';

export interface BakingContestMedalRewardData {
    readonly count: number;
    readonly isMvp: boolean;
}

/** 主页面与结算页共用的勋章奖励项，数量和 MVP 标记由所属页面传入。 */
export default class UIBakingContestMedalRewardUICtrl extends UIComponent {
    private count = 0;
    private isMvp = false;
    private ready = false;

    public onLoad(): void {
        super.onLoad();
        this.ready = true;
        this.refresh();
    }

    /** 可以在节点激活前设置；零数量仍显示 ×0，整项显隐由所属页面控制。 */
    public setData(data: BakingContestMedalRewardData): void {
        this.count = Number.isFinite(data.count) ? Math.max(0, Math.floor(data.count)) : 0;
        this.isMvp = data.isMvp;
        if (this.ready) this.refresh();
    }

    private refresh(): void {
        this.getChildByUrl('mvp').active = this.isMvp;
        this.getChildByUrl('num').getComponent(cc.Label).string = UILabelText.formatQuantity(this.count);
    }
}
