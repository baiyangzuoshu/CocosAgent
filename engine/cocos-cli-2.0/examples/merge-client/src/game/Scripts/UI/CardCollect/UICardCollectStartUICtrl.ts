import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuideType, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import DataManager from '../../Manager/DataManager';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UIUtil from '../Util/UIUtil';

export default class UICardCollectStartUICtrl extends UIComponent {
    public _activityDataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private titleNode!: cc.Node;
    private descNode!: cc.Node;
    private callBack!: string;
    public _activityType: number = ActivityType.CardCollect;
    private isClosing = false;
    private isStartRequesting = false;

    private guideHost!: GuideCommonHost;

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.titleNode = this.getChildByUrl('root/title');
        this.descNode = this.getChildByUrl('root/descLabel');

        this.AddButtonListener('root/startBtn', this.onClickStartBtn, this);
        this.addUIEventListener(UIEventName.UICardCollect_closeStartUI, this.onCloseStartUI, this);
        this.addUIEventListener(UIEventName.UICardCollect_startOpenFailed, this.onStartOpenFailed, this);

        this.updateUI();

        await this.guideHost.tryPrepareGuide({
            id: GuideType.CardCollect,
            subId: 1,
            showImmediately: false,
        });

        this.playEnterAction(() => {
            if (this.isClosing || !cc.isValid(this.node) || !this.node.activeInHierarchy) {
                return;
            }

            this.guideHost.showGuide();
        });
    }

    private onCloseStartUI(): void {
        this.closeUI();
    }

    private onStartOpenFailed(): void {
        this.isStartRequesting = false;
    }

    initData(data: { callBack?: string }) {
        this.callBack = data?.callBack ?? '';
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateDesc();
    }

    private updateTitle(): void {
        if (!this.titleNode || !cc.isValid(this.titleNode)) {
            return;
        }

        const activityConfig = this.model.getActivityGroupConfig();
        if (!activityConfig) {
            return;
        }

        UIUtil.setLabelString(this.titleNode, activityConfig['name'] || '');
    }

    private updateDesc(): void {
        if (!this.descNode || !cc.isValid(this.descNode)) {
            return;
        }

        const activityConfig = this.model.getActivityGroupConfig();
        if (!activityConfig) {
            return;
        }

        UIUtil.setLabelString(this.descNode, activityConfig['desc'] || '');
    }

    private onClickStartBtn(_btn: cc.Button) {
        if (this.isStartRequesting) {
            return;
        }

        this.isStartRequesting = true;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.emitUI(UIEventName.UICardCollect_startOpenUI, { callBack: this.callBack });
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICardCollectStart);
            onClosed?.();
        });
    }
}
