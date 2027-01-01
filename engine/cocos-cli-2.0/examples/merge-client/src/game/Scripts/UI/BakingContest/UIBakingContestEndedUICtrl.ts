import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type BakingContestDataModel from '../../DataModel/BakingContestDataModel';
import { BakingContestEndReason, type BakingContestEndedData } from '../../DataModel/BakingContestTypes';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';

/** 独立结束提示；确认本地提示，不转换积分或发奖。 */
export default class UIBakingContestEndedUICtrl extends UIComponent {
    private model?: BakingContestDataModel;
    private season = 0;
    private reason!: BakingContestEndReason;
    private entered = false;
    private closing = false;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);
        this.AddButtonListener('root/startBtn', this.onCloseClick, this);
        this.AddButtonListener('root/closeBtn', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
    }

    public initData(data: BakingContestEndedData): void {
        this.model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        this.season = data.season ?? this.model?.season ?? 0;
        this.reason = data.reason;
        const completed = data.reason === BakingContestEndReason.Completed;
        this.getChildByUrl('root/bg2').active = completed;
        this.getChildByUrl('root/bg3').active = !completed;
        this.getChildByUrl('root/completedDesc').active = completed;
        this.getChildByUrl('root/expiredDesc').active = !completed;
        this.getChildByUrl('root/completedTitle').active = completed;
        this.getChildByUrl('root/expiredTitle').active = !completed;
        const root = this.getChildByUrl('root');
        root.active = true;
        this.refreshButtons();
        this.playEnterAction((): void => {
            if (this.closing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            this.entered = true;
            this.refreshButtons();
        }, root);
    }

    private refreshButtons(): void {
        this.getChildByUrl('root/startBtn').getComponent(cc.Button).interactable = this.entered && !this.closing;
        this.getChildByUrl('root/closeBtn').getComponent(cc.Button).interactable = this.entered && !this.closing;
    }

    private onCloseClick(): void {
        this.close(true);
    }
    private onBack(): void {
        this.close();
    }

    private close(playClickSound = false): void {
        if (!this.entered || this.closing || !UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestEnded)) return;
        if (playClickSound) SoundManager.Instance?.PlaySound(SoundID.point);
        this.closing = true;
        this.refreshButtons();
        this.playCloseScaleAction((): void => {
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            const model = this.model;
            const current =
                !!model &&
                model.season === this.season &&
                DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData) === model;
            UIManager.Instance.batchPopups((): void => {
                const acknowledged = current && model.acknowledgeEnd(this.reason);
                const recover = current && !acknowledged && model.hasEnded && model.canEnter();
                UIManager.Instance.DestroyUIView(UIName.UIBakingContestEnded);
                if (recover) this.emitUI(UIEventName.BakingContest_openRequested, { recovery: true });
            });
        });
    }

    protected onDestroy(): void {
        this.closing = true;
        this.model = undefined;
        const root = this.getChildByUrl('root');
        if (cc.isValid(root, true)) cc.Tween.stopAllByTarget(root);
        super.onDestroy();
    }
}
