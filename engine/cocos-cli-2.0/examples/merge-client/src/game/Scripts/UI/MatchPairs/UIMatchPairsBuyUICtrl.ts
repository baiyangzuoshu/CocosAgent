import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, RoleLotteryCostType, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MatchPairsDataModel from '../../DataModel/MatchPairsDataModel';
import DataManager from '../../Manager/DataManager';
import UILabelText from '../Util/UILabelText';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsBuyUICtrl extends UIComponent {
    private buyRootNode!: cc.Node;
    private matchPairsData = DataManager.getInstance().getModel<MatchPairsDataModel>(ModelName.MatchPairsData);
    private costType: number = RoleLotteryCostType.None;
    private isClosing = false;
    private isRequesting = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.buyRootNode = this.getChildByUrl('root/buyRootNode');

        this.addUIEventListener(UIEventName.UIMatchPairs_buyBallResource, this.onBuyBallResource, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_getLotteryCostSuccess, this.onGetLotteryCostSuccess, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_getLotteryCostFailed, this.onLotteryCostFailed, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);

        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.initUI();
        this.playEnterAction();
    }

    private onActivityEnd() {
        this.closeUI();
    }

    private closeUI(onClosed?: () => void) {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            if (!cc.isValid(this.node, true)) {
                return;
            }
            UIManager.Instance.DestroyUIView(UIName.UIMatchPairsBuy);
            onClosed?.();
        });
    }

    private onBuyBallResource() {
        if (this.isClosing || this.isRequesting || !this.matchPairsData) {
            return;
        }
        this.isRequesting = true;
        this.matchPairsData.requestRoleLotteryCost(this.costType);
    }

    private onGetLotteryCostSuccess(): void {
        this.isRequesting = false;
        const isSweepPurchase =
            this.matchPairsData?.isSweep === true && this.matchPairsData.costType !== RoleLotteryCostType.End;
        this.closeUI(() => {
            if (isSweepPurchase) {
                this.emitUI(UIEventName.UIMatchPairs_sweepBuyClosed, null);
            }
        });
    }

    private onLotteryCostFailed(): void {
        this.isRequesting = false;
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsBuy)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        if (this.isClosing || this.isRequesting) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI(() => {
            this.matchPairsData?.requestRoleLotteryCost(RoleLotteryCostType.End);
        });
    }

    private initUI() {
        this.updateDesc();
        this.initBuyList();
    }

    private updateDesc(): void {
        if (!this.matchPairsData) {
            return;
        }

        const score = this.matchPairsData.eliminateElements.length;
        const remainingCount = this.matchPairsData.getCurrentRoundRemainingElementCount();
        UIUtil.setRichTextString(
            this.getChildByUrl('root/descNode/desc'),
            `盲盒用完啦，本局即将结束。\n已获得<color=#E15F11>${score}</color>积分，棋盘剩余<color=#E15F11>${remainingCount}</color>只羊驼，\n是否补充盲盒继续?`,
        );
    }

    // 初始化购买档次
    private initBuyList() {
        for (let i = 0; i < this.buyRootNode.children.length; i++) {
            const buyNode = this.buyRootNode.children[i];
            const costData = this.matchPairsData?.getCostData(i);
            if (costData) {
                buyNode.active = true;

                const buyBtn = buyNode.getChildByName('buyBtn');
                // 档位节点同名，按索引缓存实际按钮，避免路径指向其他档位。
                const buttonUrl = `root/buyRootNode/${i}/buyBtn`;
                this.view[buttonUrl] = buyBtn;
                this.AddButtonListener(buttonUrl, () => this.onClickBuyBtn(i), this);

                // 修改消耗数量
                buyBtn.getChildByName('cost').getComponent(cc.Label).string = costData.num.toString();

                // 修改获得数量
                buyNode.getChildByName('num').getComponent(cc.Label).string = UILabelText.formatQuantity(costData.id);
            } else {
                buyNode.active = false;
            }
        }
    }

    private onClickBuyBtn(costType: number): void {
        if (this.isClosing || this.isRequesting) {
            return;
        }
        // 判断资源是否足够
        const isEnough = this.matchPairsData?.isEnoughPutBallResource(costType);
        if (!isEnough) {
            this.emitUI(UIControllerName.UIController_UIShop, { defaultTab: 'left' });
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        const costData = this.matchPairsData?.getCostData(costType);
        if (!costData) {
            return;
        }

        this.costType = costType;

        const texts = ['确定要使用', `${costData.num.toString()}购买`, `${costData.id.toString()}吗？`];

        this.emitUI(UIControllerName.UIController_UIMatchPairsBuyTip, {
            texts,
            callBack: UIEventName.UIMatchPairs_buyBallResource,
        });
    }
}
