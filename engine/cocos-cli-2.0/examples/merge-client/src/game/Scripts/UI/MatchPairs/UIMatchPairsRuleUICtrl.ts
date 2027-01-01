import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type { TBLotteryRule } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import UIMatchPairsRuleCellUICtrl from './UIMatchPairsRuleCellUICtrl';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

export default class UIMatchPairsRuleUICtrl extends UIComponent {
    private ruleDataList: TBLotteryRule[] = [];
    private closeNode!: cc.Node;
    // private maskTouch!: cc.Node;
    private cellsNode!: cc.Node;

    private titleNode!: cc.Node;
    private descNode!: cc.Node;
    private tipNode!: cc.Node;
    private enterAniNodes: cc.Node[] = [];
    private enterScaleMap = new Map<cc.Node, number>();

    private objectTweens: cc.Tween[] = [];

    private mainAsset!: MainAsset;

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.node.zIndex = LayerZIndex.Popup;

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        this.initData();

        this.closeNode = this.getChildByUrl('root/closeNode');
        // this.maskTouch = this.getChildByUrl("root/maskTouch");
        this.cellsNode = this.getChildByUrl('root/cellsNode');

        this.closeNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        // this.maskTouch.on(cc.Node.EventType.TOUCH_END, this.onMaskTouchEnd, this);

        this.titleNode = this.getChildByUrl('root/title');
        this.descNode = this.getChildByUrl('root/desc');
        this.tipNode = this.getChildByUrl('root/tip');

        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);

        await this.initUI();

        this.prepareEnterNode(this.titleNode);
        this.prepareEnterNode(this.descNode);
        this.prepareEnterNode(this.tipNode);
        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation();
    }

    private initData() {
        this.ruleDataList = Array.from(
            ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryRule().values(),
        ).sort((a, b) => a.order - b.order);
    }

    private async initUI() {
        await this.initCells();
    }

    private async initCells() {
        const prefab = await this.mainAsset.getPrefab(UIName.UIMatchPairsRuleCell);
        if (!prefab) {
            return;
        }

        for (let i = 0; i < this.ruleDataList.length; i++) {
            const cell = cc.instantiate(prefab);
            if (cell) {
                cell.parent = this.cellsNode;
                this.prepareEnterNode(cell);
                const ctrl = cell.addComponent(UIMatchPairsRuleCellUICtrl);
                if (ctrl) {
                    ctrl.initData(this.ruleDataList[i]);
                }
            }
        }
    }

    private onActivityEnd() {
        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsRule);
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsRule)) {
            return;
        }
        this.onClickCloseNode();
    }

    private onClickCloseNode(event?: cc.Event.EventTouch) {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsRule);
    }

    private playEnterAnimation() {
        this.clearTweens();
        this.enterAniNodes = [];
        this.addEnterAniNode(this.titleNode);
        this.addEnterAniNode(this.descNode);
        for (const cell of this.cellsNode.children) {
            this.addEnterAniNode(cell);
        }
        this.addEnterAniNode(this.tipNode);

        for (let i = 0; i < this.enterAniNodes.length; i++) {
            const node = this.enterAniNodes[i];
            const scale = this.enterScaleMap.get(node) ?? 1;
            cc.tween(node)
                .delay(i * 0.04)
                .to(0.1, { scale: scale * 1.12 })
                .to(0.08, { scale })
                .start();
            const opacityProgress = { per: 0 };
            const opacityTween = cc
                .tween(opacityProgress)
                .delay(i * 0.04)
                .to(
                    0.1,
                    { per: 1 },
                    {
                        progress: (...data: [number, number, number, number]) => {
                            const [start, end, _current, ratio] = data;
                            const nextRatio = start + (end - start) * ratio;
                            UIUtil.setNodeOpacity(node, Math.floor(255 * nextRatio));
                            return nextRatio;
                        },
                    },
                )
                .start();
            this.objectTweens.push(opacityTween);
        }
    }

    private addEnterAniNode(node: cc.Node) {
        if (!cc.isValid(node)) {
            return;
        }
        this.prepareEnterNode(node);
        this.enterAniNodes.push(node);
    }

    private prepareEnterNode(node: cc.Node) {
        if (!cc.isValid(node)) {
            return;
        }
        cc.Tween.stopAllByTarget(node);
        if (!this.enterScaleMap.has(node)) {
            this.enterScaleMap.set(node, node.scale);
        }
        node.scale = 0;
        UIUtil.setNodeOpacity(node, 0);
    }

    private clearTweens() {
        for (const tween of this.objectTweens) {
            tween.stop();
        }
        this.objectTweens = [];
    }

    // private onMaskTouchEnd(event: cc.Event.EventTouch) {
    //     event.stopPropagation();
    // }

    protected onDestroy(): void {
        super.onDestroy();
        this.clearTweens();
        if (this.closeNode) {
            this.closeNode.off(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        }
        for (const node of this.enterAniNodes) {
            if (cc.isValid(node)) {
                cc.Tween.stopAllByTarget(node);
            }
        }
        this.enterScaleMap.clear();
        // if (this.maskTouch) {
        //     this.maskTouch.off(cc.Node.EventType.TOUCH_END, this.onMaskTouchEnd, this);
        // }
    }
}
