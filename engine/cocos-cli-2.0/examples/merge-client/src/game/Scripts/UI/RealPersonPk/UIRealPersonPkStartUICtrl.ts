import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import DataManager from '../../Manager/DataManager';

export default class UIRealPersonPkStartUICtrl extends UIComponent {
    private activityDataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private activityType: number = ActivityType.RealPersonPk;
    private titleLabel!: cc.Label;
    private descLabel!: cc.Label;
    private callBack!: string;
    private isClosing = false;
    private isStartRequesting = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.titleLabel = this.getChildByUrl('root/title').getComponent(cc.Label) as cc.Label;
        this.descLabel = this.getChildByUrl('root/descLabel').getComponent(cc.Label) as cc.Label;

        this.AddButtonListener('root/startBtn', this.onClickStartBtn, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_closeStartUI, this.onCloseStartUI, this);
        this.addUIEventListener(UIEventName.UIRealPersonPk_startOpenFailed, this.onStartOpenFailed, this);

        this.updateUI();
        this.playEnterAction();
    }

    private onCloseStartUI(): void {
        this.closeUI();
    }

    private onStartOpenFailed(): void {
        this.isStartRequesting = false;
    }

    initData(data: { callBack?: string }) {
        this.callBack = data.callBack ?? '';
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateDesc();
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const activityData = this.activityDataModel.getActivityData(this.activityType);
        if (!activityData) {
            return;
        }

        this.titleLabel.string = activityData.name;
    }

    private updateDesc(): void {
        if (!this.descLabel || !cc.isValid(this.descLabel)) {
            return;
        }

        const activityData = this.activityDataModel.getActivityData(this.activityType);
        if (!activityData) {
            return;
        }

        this.descLabel.string = activityData.desc || '';
    }

    private onClickStartBtn(_btn: cc.Button) {
        if (this.isStartRequesting) {
            return;
        }

        this.isStartRequesting = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIRealPersonPkMain_startOpenUI, { callBack: this.callBack });
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkStart);
            onClosed?.();
        });
    }
}
