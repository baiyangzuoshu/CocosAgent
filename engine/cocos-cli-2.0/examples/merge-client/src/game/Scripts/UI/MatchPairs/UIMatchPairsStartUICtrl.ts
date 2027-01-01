import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MatchPairsDataModel from '../../DataModel/MatchPairsDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsStartUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<MatchPairsDataModel>(
        ModelName.MatchPairsData,
    ) as MatchPairsDataModel;
    private callBack!: string;
    private isClosing = false;

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        this.AddButtonListener('root/startBtn', this.onClickStartBtn, this);
        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.initUI();

        this.playEnterAction();
    }

    initData(data: { callBack?: string }) {
        this.callBack = data.callBack ?? '';
    }

    private async initUI() {
        await this.initTimerNode();
    }

    private async initTimerNode() {
        const timerNode = this.getChildByUrl('root/timerNode');
        if (!timerNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonTimer);
        if (!prefab) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (!node) {
            return;
        }

        node.parent = timerNode;

        const timerCtrl = node.addComponent(UICommonTimerUICtrl);
        if (timerCtrl) {
            timerCtrl.initData({ deadline: this.model.getEndTime() });
        }
    }

    private onClickStartBtn(_btn: cc.Button) {
        if (this.isClosing) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UIMatchPairsMain, { callBack: this.callBack });
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsStart)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }

    private closeUI(onClosed?: () => void) {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIMatchPairsStart);
            onClosed?.();
        });
    }
}
