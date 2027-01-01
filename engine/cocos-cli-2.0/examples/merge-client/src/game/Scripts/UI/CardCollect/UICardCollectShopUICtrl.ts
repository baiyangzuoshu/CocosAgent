import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type { TBCardStation } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { TouchNodeWithListener, CardCollectStationSuccessData, TableViewItem } from '../../Config/types';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import MainAsset from '../../Main/MainAsset';
import { ArtPath } from '../../Config/ArtPath';
import UIUtil from '../Util/UIUtil';

type AnimationStateWithTiming = cc.AnimationState & {
    duration?: number;
    speed?: number;
};

interface ShopButtonBinding {
    url: string;
    stationId: number;
}

export default class UICardCollectShopUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private starLabel!: cc.Label;

    private readonly rowCount = 1;
    private tableView!: TableView;
    private itemTemplate!: cc.Node;
    private shopIconFrames: Array<cc.SpriteFrame | null> = [];
    private starPoint: number = 0;

    private touchNode!: cc.Node;

    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private showingRewardId: number = 0;
    private exchangeStationId: number = 0;

    private maskTouchNode!: cc.Node;

    private giftNodeMap: Map<number, cc.Node> = new Map();
    private shopButtonBindings: Map<cc.Node, ShopButtonBinding> = new Map();
    private effectNodeMap: Map<number, cc.Node> = new Map();
    private isClosing = false;

    private mainAsset!: MainAsset;

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.addComponent(MainAsset);
        this.node.active = false;

        this.setMaskTouchNodeVisible(false);

        this.starPoint = this.model.getDuplicateStarPointTotal();

        this.starLabel = this.getChildByUrl('root/starNode/starLabel').getComponent(cc.Label) as cc.Label;
        this.touchNode = this.getChildByUrl('root/touchNode');

        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickTouch, this);
        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);

        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionStationSuccess,
            this.onGetCardCollectionStationSuccess,
            this,
        );
        this.addUIEventListener(UIEventName.UICardCollect_exchangeRewardClosed, this.onExchangeRewardClosed, this);

        this.initShopIconFrames();
        await this.initRewardBubbleNode();

        this.updateUI();
        this.node.active = true;
        this.playEnterAction();
    }

    private async initRewardBubbleNode() {
        this.rewardBubbleNode = this.getChildByUrl('root/rewardBubbleNode');
        const prefab = await this.mainAsset.getPrefab(UIName.UIRewardBubble);
        if (!prefab) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (node) {
            node.parent = this.rewardBubbleNode;
            const ctrl = node.addComponent(UIRewardBubbleUICtrl);
            if (ctrl) {
                ctrl.showRewards(false);
                this.rewardBubbleCtrl = ctrl;
            }
        }
    }

    // 是否显示遮罩触摸节点
    private setMaskTouchNodeVisible(visible: boolean): void {
        if (!this.maskTouchNode) {
            this.maskTouchNode = this.getChildByUrl('root/maskTouchNode');
        }
        if (this.maskTouchNode) {
            this.maskTouchNode.active = visible;
        }
    }

    private onGetCardCollectionStationSuccess(data?: CardCollectStationSuccessData): void {
        if (this.isClosing) {
            return;
        }

        this.starPoint = this.model.getDuplicateStarPointTotal();
        this.updateUI();

        if (data && data.id > 0) {
            this.playStationExchangeFlow(data);
        }
    }

    private clearContentItems(content: cc.Node, template: cc.Node): void {
        for (const child of content.children.slice()) {
            if (child === template) continue;
            child.destroy();
        }
    }

    private initShopIconFrames(): void {
        this.shopIconFrames = [1, 2, 3].map(id => {
            const node = this.getChildByUrl(`root/shopIconFrame0${id}`);
            const sprite = node ? node.getComponent(cc.Sprite) : null;
            return sprite ? sprite.spriteFrame : null;
        });
    }

    private bindRewardRow(cell: cc.Node, rowData: unknown): void {
        const row = Array.isArray(rowData) ? (rowData as TBCardStation[]) : [];
        cell.active = true;

        for (let i = 0; i < this.rowCount; i++) {
            const slot = cell.children[i];
            if (!slot) continue;

            const item = row[i];
            slot.active = !!item;
            if (!item) continue;

            const isEnough = this.starPoint >= item.point;
            const slotUrl = `root/ScrollView/view/content/${cell.name}/${slot.name}`;

            // 绑定点击事件
            const btnNode = slot.getChildByName('btn');
            if (btnNode) {
                this.bindShopButton(btnNode, { url: `${slotUrl}/btn`, stationId: item.id }, this.onClickExchangeBtn);

                const okChild = btnNode.getChildByName('btn_ok');
                if (okChild) {
                    okChild.active = isEnough;
                }

                const grayChild = btnNode.getChildByName('btn_gray');
                if (grayChild) {
                    grayChild.active = !isEnough;
                }

                btnNode.getComponent(cc.Button).target = isEnough ? okChild : grayChild;

                const pointText = item.point.toString();
                const numNode = btnNode.getChildByName('num');
                if (numNode) {
                    numNode.active = isEnough;
                    UIUtil.setLabelString(numNode, pointText);
                }

                const numDisabledNode = btnNode.getChildByName('num2');
                if (numDisabledNode) {
                    numDisabledNode.active = !isEnough;
                    UIUtil.setLabelString(numDisabledNode, pointText);
                }
            }

            const iconNd = slot.getChildByName('icon');
            if (iconNd) {
                const previousId = this.shopButtonBindings.get(iconNd)?.stationId;
                if (previousId !== undefined && this.giftNodeMap.get(previousId) === iconNd) {
                    this.giftNodeMap.delete(previousId);
                }
                this.giftNodeMap.set(item.id, iconNd);

                const sp = iconNd.getComponent(cc.Sprite);
                if (sp) {
                    const sf = this.shopIconFrames[item.id - 1];
                    if (sf) {
                        sp.spriteFrame = sf;
                    }
                }

                // 绑定按钮事件
                this.bindShopButton(iconNd, { url: `${slotUrl}/icon`, stationId: item.id }, this.onClickRewardBtn);

                // 详情按钮
                const detailBtn = iconNd.getChildByName('detailBtn');
                if (detailBtn) {
                    this.bindShopButton(
                        detailBtn,
                        { url: `${slotUrl}/icon/detailBtn`, stationId: item.id },
                        this.onClickDetailBtn,
                    );
                }
            }
        }
    }

    private bindShopButton(node: cc.Node, binding: ShopButtonBinding, callback: (button: cc.Button) => void): void {
        const previousBinding = this.shopButtonBindings.get(node);
        if (previousBinding && this.view[previousBinding.url] === node) {
            delete this.view[previousBinding.url];
        }
        this.view[binding.url] = node;
        this.shopButtonBindings.set(node, binding);
        if (previousBinding) return;

        this.AddButtonListener(binding.url, callback, this);
        if (util.isAppPCGame()) {
            const { scaleX, scaleY } = node;
            const normalColor = node.color.clone();
            // 保留商店图标的尺寸和颜色，灰态仍由兑换按钮的目标节点控制。
            node.on(cc.Node.EventType.MOUSE_ENTER, () => node.setScale(scaleX, scaleY), this);
            node.on(
                cc.Node.EventType.MOUSE_DOWN,
                () => {
                    node.color = normalColor;
                },
                this,
            );
            node.on(
                cc.Node.EventType.MOUSE_LEAVE,
                () => {
                    node.setScale(scaleX, scaleY);
                    node.color = normalColor;
                },
                this,
            );
        }
    }

    private clearShopButtons(): void {
        this.shopButtonBindings.forEach((binding, node) => {
            if (this.view[binding.url] === node) {
                delete this.view[binding.url];
            }
            if (cc.isValid(node)) {
                node.targetOff(this);
            }
        });
        this.shopButtonBindings.clear();
        this.giftNodeMap.clear();
    }

    private onClickExchangeBtn(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;

        const id = this.shopButtonBindings.get(target)?.stationId;
        if (id === undefined) return;

        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardStationData(id);
        if (!item) {
            return;
        }

        if (this.starPoint < item.point) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '星星不足' });
            return;
        }

        const exchangeData = this.model.getExchangeCardData(item.point);
        if (exchangeData.length === 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '兑换失败' });
            return;
        }

        this.emitUI(UIControllerName.UIController_UICardCollectExchange, { id: item.id, exchangeData });
    }

    private onClickRewardBtn(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        const id = this.shopButtonBindings.get(target)?.stationId;
        if (id === undefined) return;
        if (this.showingRewardId === id) {
            return;
        }

        // 获取奖励
        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardStationData(id);
        if (!item) {
            return;
        }
        if (!item.reward || item.reward.length === 0) {
            return;
        }

        const worldPos = target.convertToWorldSpaceAR(cc.v2(0, -40));
        if (this.rewardBubbleCtrl) {
            this.showingRewardId = id;
            this.rewardBubbleCtrl.showRewards(true, item.reward, worldPos);
        }
    }

    private onClickDetailBtn(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        const id = this.shopButtonBindings.get(target)?.stationId;
        if (id === undefined) return;
        if (this.showingRewardId === id) {
            return;
        }

        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardStationData(id);
        if (!item) {
            return;
        }
        if (!item.reward || item.reward.length === 0) {
            return;
        }

        const worldPos = target.parent.convertToWorldSpaceAR(cc.v2(0, -40));
        if (this.rewardBubbleCtrl) {
            this.showingRewardId = id;
            this.rewardBubbleCtrl.showRewards(true, item.reward, worldPos);
        }
    }

    private splitRows(data: TBCardStation[]): TBCardStation[][] {
        const rows: TBCardStation[][] = [];
        for (let i = 0; i < data.length; i += this.rowCount) {
            rows.push(data.slice(i, i + this.rowCount));
        }
        return rows;
    }

    private refreshCells() {
        const scrollNode = this.getChildByUrl('root/ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        scrollView.enabled = false;

        this.itemTemplate = this.itemTemplate || scrollView.content.getChildByName('item');
        if (!this.itemTemplate) {
            return;
        }

        this.itemTemplate.active = false;
        this.clearShopButtons();
        this.clearContentItems(scrollView.content, this.itemTemplate);

        this.tableView = this.tableView || scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: this.itemTemplate,
            itemHeight: this.itemTemplate.height,
            spacingY: 16.5,
            diffY: 0,
        };

        const data = Array.from(ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardStation().values()).sort(
            (a, b) => a.point - b.point,
        );
        const rows = this.splitRows(data);
        this.tableView.initialize(tableViewItem, rows, {
            bindCallback: this.bindRewardRow.bind(this),
            clickCallback: () => {},
        });

        const batchItems =
            scrollView.content.getComponent(BatchItems2x) || scrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 2;
        batchItems.viewportCulling = false;
        batchItems.refresh();
    }

    private updateUI(): void {
        this.updateStar();
        this.refreshCells();
    }

    private updateStar(): void {
        if (!this.starLabel || !cc.isValid(this.starLabel)) {
            return;
        }

        this.starLabel.string = this.starPoint.toString();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectShop)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickTouch(): void {
        this.hideRewardBubble();
    }

    private hideRewardBubble(): void {
        this.showingRewardId = 0;
        if (this.rewardBubbleCtrl) {
            this.rewardBubbleCtrl.showRewards(false);
        }
    }

    private async playStationExchangeFlow(data: CardCollectStationSuccessData): Promise<void> {
        if (this.isClosing) {
            return;
        }

        this.setMaskTouchNodeVisible(true);
        this.exchangeStationId = data.id;
        this.hideRewardBubble();

        await this.delay(0.3);
        if (this.isClosing || !cc.isValid(this.node)) {
            return;
        }

        this.setStationGiftVisible(data.id, false);
        await this.playStationGiftEffect(data.id);
        if (this.isClosing || !cc.isValid(this.node)) {
            return;
        }

        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards: data.rewards,
            closeCallback: UIEventName.UICardCollect_exchangeRewardClosed,
        });
    }

    private getStationGiftEffectPath(id: number): string {
        if (id === 1) {
            return ArtPath['FX_xxxp1'].path;
        }
        if (id === 2) {
            return ArtPath['FX_xxxp2'].path;
        }
        if (id === 3) {
            return ArtPath['FX_xxxp3'].path;
        }
        return '';
    }

    private async playStationGiftEffect(id: number): Promise<void> {
        const config = this.getStationGiftEffectConfig(id);
        if (!config) {
            await this.delay(0.3);
            return;
        }

        if (!this.effectNodeMap.has(id)) {
            const prefab = await this.mainAsset.getPrefab(this.getStationGiftEffectPath(id));
            if (!prefab) {
                return;
            }

            const node = cc.instantiate(prefab);
            if (!node) {
                return;
            }

            const effectRoot = this.getChildByUrl('root/effectNode');
            node.parent = effectRoot;

            this.effectNodeMap.set(id, node);
        }

        const effectNode = this.effectNodeMap.get(id);
        if (!effectNode) {
            return;
        }

        effectNode.active = true;
        const duration = this.playGiftEffectAnimation(effectNode, `xxxp${id}`);
        await this.delay(duration);
        effectNode.active = false;
    }

    private playGiftEffectAnimation(effectNode: cc.Node, clip: string): number {
        const anim = effectNode.getComponent(cc.Animation);
        if (!anim) {
            return 0.3;
        }

        anim.stop();

        let state: cc.AnimationState | null = null;
        if (anim.getAnimationState(clip)) {
            state = anim.play(clip);
        } else {
            state = anim.play();
        }

        return this.getAnimationStateDuration(state);
    }

    private getAnimationStateDuration(state: cc.AnimationState | null): number {
        if (!state) {
            return 0.3;
        }

        const animationState = state as AnimationStateWithTiming;
        const duration = Number(animationState.duration || 0);
        const speed = Math.abs(Number(animationState.speed || 1)) || 1;
        return duration > 0 ? duration / speed : 0.3;
    }

    private getStationGiftEffectConfig(id: number): { path: string } | null {
        if (id === 1) {
            return {
                path: ArtPath['FX_xxxp1'].path,
            };
        }
        if (id === 2) {
            return {
                path: ArtPath['FX_xxxp2'].path,
            };
        }
        if (id === 3) {
            return {
                path: ArtPath['FX_xxxp3'].path,
            };
        }
        return null;
    }

    private setStationGiftVisible(id: number, visible: boolean): void {
        const node = this.giftNodeMap.get(id);
        if (node && cc.isValid(node)) {
            node.active = visible;
        }
    }

    private onExchangeRewardClosed(): void {
        this.setStationGiftVisible(this.exchangeStationId, true);
        this.setMaskTouchNodeVisible(false);
    }

    private closeUI(): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICardCollectShop);
        });
    }

    protected onDestroy(): void {
        this.clearShopButtons();
        if (this.tableView) {
            this.tableView.destroyEvent();
        }
        super.onDestroy();
    }
}
