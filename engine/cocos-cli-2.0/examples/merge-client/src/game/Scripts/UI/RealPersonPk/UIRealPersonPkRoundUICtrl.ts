import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import UIUtil from '../Util/UIUtil';

export default class UIRealPersonPkRoundUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private dataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;

    private titleLabel!: cc.Label;
    private descLabel!: cc.Label;
    private isClosing = false;
    private isStartRequesting = false;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.bindNodes();
        this.bindEvents();

        this.updateUI();
        this.playEnterAction();
    }

    private bindNodes(): void {
        this.titleLabel = this.getChildByUrl('root/title').getComponent(cc.Label) as cc.Label;
        this.descLabel = this.getChildByUrl('root/desc').getComponent(cc.Label) as cc.Label;
    }

    private bindEvents(): void {
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.AddButtonListener('root/laterBtn', this.onClickLater, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_closeRoundUI, this.onCloseRoundUI, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_startOpenFailed, this.onStartOpenFailed, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.model.activityId.toString(),
            this.onActivityEnd,
            this,
        );
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateDesc();
    }

    private onActivityEnd(_activityId: number): void {
        this.closeUI();
    }

    private onCloseRoundUI(): void {
        this.closeUI();
    }

    private onStartOpenFailed(): void {
        this.isStartRequesting = false;
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(this.model.currentRound);
        if (cfg) {
            this.titleLabel.string = cfg.round;
        }
    }

    private updateDesc(): void {
        if (!this.descLabel || !cc.isValid(this.descLabel)) {
            return;
        }

        const activityData = this.dataModel.getActivityData(ActivityType.RealPersonPk);
        if (!activityData) {
            return;
        }

        this.descLabel.string = activityData.desc || '';
    }

    private onClickStart(): void {
        if (this.isStartRequesting || this.isClosing) {
            return;
        }

        this.isStartRequesting = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.model.netRealStart();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkRound)) {
            return;
        }
        this.onClickLater();
    }

    private onClickLater(): void {
        if (this.isStartRequesting) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkRound);
            onClosed?.();
        });
    }
}
