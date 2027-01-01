import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type { CoinRaceCompleteTipData } from '../../Config/types';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CoinRaceDataModel from '../../DataModel/CoinRaceDataModel';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';

/** 本轮金币集齐提示：确认后进入现有竞赛完成流程，稍后处理则返回棋盘。 */
export default class UICoinRaceCompleteTipUICtrl extends UIPop {
    private model?: CoinRaceDataModel;
    private season: number = 0;
    private round: number = 0;
    private isPresented: boolean = false;

    public onLoad(): void {
        super.onLoad();
        this.init(UIName.UICoinRaceCompleteTip, false);
        this.model = DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData);
        this.getChildByUrl('root').active = false;
        this.refreshTitle();

        this.AddButtonListener('root/cancelBtn', this.onClickCancel, this);
        this.AddButtonListener('root/confirmBtn', this.onClickConfirm, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UICoinRaceMain_getWinInfoSuccess, this.onStateChanged, this);
        this.addUIEventListener(UIEventName.UICoinRaceCompleteTip_stateChanged, this.onStateChanged, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.CoinRace.toString(),
            this.onActivityEnd,
            this,
        );
    }

    public initData(data: CoinRaceCompleteTipData): void {
        if (this.isClosing || this.isPresented) return;
        this.season = data.season;
        this.round = data.round;
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        if (
            !this.model?.canShowCompleteTip(data) ||
            !gameView ||
            !cc.isValid(gameView, true) ||
            !gameView.activeInHierarchy
        ) {
            this.closeSelf();
            return;
        }
        this.playPopEnterAction((): void => {
            if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            if (!this.model?.canShowCompleteTip(data)) {
                this.closeSelf();
                return;
            }
            this.isPresented = true;
            this.model.markCompleteTipDisplayed(data);
        });
    }

    private refreshTitle(): void {
        const activityModel = DataManager.getInstance().getModel<ActivityDataModel>(ModelName.ActivityData);
        const config = activityModel?.getActivityData(ActivityType.CoinRace);
        UIUtil.setLabelString(this.getChildByUrl('root/title/title'), config?.name ?? '');
    }

    private onClickCancel(): void {
        if (this.isClosing || !this.isPresented) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private onClickConfirm(): void {
        if (this.isClosing || !this.isPresented) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf(
            this.isCurrentRoundReady() &&
                this.model?.prepareCompleteTipEntry({ season: this.season, round: this.round })
                ? UIEventName.UIActivity_openActivity
                : '',
            ActivityType.CoinRace,
        );
    }

    private onKeyCodeBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UICoinRaceCompleteTip)) this.onClickCancel();
    }

    private onStateChanged(): void {
        const data: CoinRaceCompleteTipData = { season: this.season, round: this.round };
        if (!this.isCurrentRoundReady() || (!this.isPresented && !this.model?.canShowCompleteTip(data)))
            this.closeSelf();
    }

    private onActivityEnd(): void {
        this.closeSelf();
    }

    private isCurrentRoundReady(): boolean {
        return (
            !!this.model &&
            this.model === DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData) &&
            this.model.isCompleteTipCurrent({ season: this.season, round: this.round })
        );
    }

    protected getPopActionNode(): cc.Node {
        return this.getChildByUrl('root');
    }
}
