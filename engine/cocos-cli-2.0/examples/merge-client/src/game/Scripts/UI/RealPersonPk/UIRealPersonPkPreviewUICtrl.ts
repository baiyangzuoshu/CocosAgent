import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import type { TBActivity } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import UICommonTimer2UICtrl from '../Common/UICommonTimer2UICtrl';
import UIUtil from '../Util/UIUtil';

export default class UIRealPersonPkPreviewUICtrl extends UIComponent {
    private activityModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private titleNode!: cc.Node | null;
    private descNode!: cc.Node | null;
    private cfg!: TBActivity;
    private activityType: number = ActivityType.RealPersonPk;
    private isClosing = false;

    private mainAsset!: MainAsset;
    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.addComponent(MainAsset);

        this.cfg = this.activityModel.getActivityData(this.activityType) as TBActivity;

        this.titleNode = this.getChildByUrl('root/textNode/title');
        this.descNode = this.getChildByUrl('root/textNode/desc');

        this.initUI();
        this.refreshTitle();
        this.refreshDesc();

        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityType.toString(),
            this.onActivityEnd,
            this,
        );

        this.playEnterAction();
    }

    private async initUI() {
        await this.initTimerNode();
    }

    private async initTimerNode() {
        const timerNode = this.getChildByUrl('root/timerNode');
        if (!timerNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonTimer2);
        if (!prefab) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (!node) {
            return;
        }

        node.parent = timerNode;

        const timerCtrl = node.addComponent(UICommonTimer2UICtrl);
        if (timerCtrl) {
            timerCtrl.initData({ deadline: this.model.getEndTime() });
        }
    }

    private refreshTitle(): void {
        const text = this.cfg && this.cfg.name ? this.cfg.name : '';
        if (this.titleNode) {
            UIUtil.setLabelString(this.titleNode, text);
        }
    }

    private refreshDesc(): void {
        const text = this.cfg && this.cfg.pre_desc ? this.cfg.pre_desc : '';
        if (this.descNode) {
            UIUtil.setLabelString(this.descNode, text);
        }
    }

    private onActivityEnd(): void {
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkPreview)) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickStart(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkPreview);
        });
    }

    onDestroy(): void {
        super.onDestroy();
    }
}
