import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type BakingContestDataModel from '../../DataModel/BakingContestDataModel';
import DataManager from '../../Manager/DataManager';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIUtil from '../Util/UIUtil';

/** 开始提示只介绍活动，进入主页面不等于匹配或开赛。 */
export default class UIBakingContestStartUICtrl extends UIComponent {
    private model?: BakingContestDataModel;
    private season = 0;
    private startTime = 0;
    private endTime = 0;
    private entered = false;
    private closing = false;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);
        this.AddButtonListener('root/startBtn', this.onStart, this);
        this.AddButtonListener('root/closeBtn', this.onDismiss, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onDismiss, this);
    }

    public async initData(data: { season?: number } | undefined, timerPrefab: cc.Prefab): Promise<void> {
        const model = DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData);
        if (!model || (data?.season !== undefined && data.season !== model.season)) {
            UIManager.Instance.destroyFailedUIView(UIName.UIBakingContestStart, this.node);
            return;
        }
        this.model = model;
        this.season = model.season;
        this.startTime = model.startTime;
        this.endTime = model.endTime;
        const node = cc.instantiate(timerPrefab);
        node.parent = this.getChildByUrl('root/timerNode');
        node.setPosition(0, 0);
        const timer = node.getComponent(UICommonTimerUICtrl) || node.addComponent(UICommonTimerUICtrl);
        await timer.initData({ deadline: this.endTime });
        if (!this.current()) {
            UIManager.Instance.destroyFailedUIView(UIName.UIBakingContestStart, this.node);
            return;
        }
        const root = this.getChildByUrl('root');
        root.active = true;
        this.playEnterAction((): void => {
            if (this.current()) this.entered = true;
        }, root);
    }

    public update(): void {
        if (!this.model || this.closing) return;
        if (!this.current()) {
            UIManager.Instance.DestroyUIView(UIName.UIBakingContestStart, this.node);
            return;
        }
        if (this.entered && UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestStart)) this.model.acknowledgeStart();
    }

    private current(): boolean {
        const model = this.model;
        return (
            cc.isValid(this, true) &&
            cc.isValid(this.node, true) &&
            !!model &&
            model.canEnter() &&
            model.isOpen() &&
            !model.hasEnded &&
            model.season === this.season &&
            model.startTime === this.startTime &&
            model.endTime === this.endTime &&
            DataManager.getInstance()?.getModel<BakingContestDataModel>(ModelName.BakingContestData) === model
        );
    }

    private onStart(): void {
        this.close(true);
    }
    private onDismiss(): void {
        this.close();
    }

    private close(openMain = false): void {
        if (
            !this.entered ||
            this.closing ||
            !this.current() ||
            !UIUtil.canHandleKeyCodeBack(UIName.UIBakingContestStart)
        )
            return;
        this.closing = true;
        this.model?.acknowledgeStart();
        SoundManager.Instance?.PlaySound(SoundID.point);
        this.playCloseScaleAction((): void => {
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            const enter = openMain && this.current();
            UIManager.Instance.batchPopups((): void => {
                UIManager.Instance.DestroyUIView(UIName.UIBakingContestStart, this.node);
                if (enter) this.emitUI(UIEventName.BakingContest_openRequested);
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
