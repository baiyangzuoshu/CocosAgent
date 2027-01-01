import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';

export default class UICardCollectEndedUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;

    private titleLabelNode!: cc.Node;
    private cardNumNode!: cc.Node;
    private groupNumNode!: cc.Node;
    private descNode!: cc.Node;

    private callBack: string = '';
    private curCardNum: number = 0;
    private maxCardNum: number = 0;
    private curGroupNum: number = 0;
    private maxGroupNum: number = 0;
    private isClosing = false;

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);
        this.node.active = false;

        this.titleLabelNode = this.getChildByUrl('root/titleNode/title');
        this.cardNumNode = this.getChildByUrl('root/endedNode/cardTxtNode/cardNum');
        this.groupNumNode = this.getChildByUrl('root/endedNode/groupTxtNode/groupNum');
        this.descNode = this.getChildByUrl('root/desc');

        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
    }

    public initData(data?: {
        curCardNum: number;
        maxCardNum: number;
        curGroupNum: number;
        maxGroupNum: number;
        callBack?: string;
    }): void {
        this.curCardNum = data?.curCardNum ?? 0;
        this.maxCardNum = data?.maxCardNum ?? 0;
        this.curGroupNum = data?.curGroupNum ?? 0;
        this.maxGroupNum = data?.maxGroupNum ?? 0;
        this.callBack = data?.callBack ?? '';

        this.updateUI();
        this.node.active = true;
        this.playEnterAction();
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateDesc();
        this.updateCardNum();
        this.updateGroupNum();
    }

    private updateTitle(): void {
        if (!this.titleLabelNode || !cc.isValid(this.titleLabelNode)) {
            return;
        }

        const activityConfig = this.model.getEndedActivityGroupConfig();
        if (!activityConfig) {
            return;
        }

        UIUtil.setLabelString(this.titleLabelNode, activityConfig['name'] || '');
    }

    private updateDesc(): void {
        if (!this.descNode || !cc.isValid(this.descNode)) {
            return;
        }

        const activityConfig = this.model.getEndedActivityGroupConfig();
        if (!activityConfig) {
            return;
        }

        UIUtil.setLabelString(this.descNode, activityConfig['end_desc'] || '');
    }

    private updateCardNum() {
        if (!this.cardNumNode || !cc.isValid(this.cardNumNode)) {
            return;
        }

        UIUtil.setLabelString(this.cardNumNode, `${this.curCardNum}/${this.maxCardNum}`);
    }

    private updateGroupNum() {
        if (!this.groupNumNode || !cc.isValid(this.groupNumNode)) {
            return;
        }

        UIUtil.setLabelString(this.groupNumNode, `${this.curGroupNum}/${this.maxGroupNum}`);
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectEnded)) {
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
            UIManager.Instance.DestroyUIView(UIName.UICardCollectEnded);
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }
}
