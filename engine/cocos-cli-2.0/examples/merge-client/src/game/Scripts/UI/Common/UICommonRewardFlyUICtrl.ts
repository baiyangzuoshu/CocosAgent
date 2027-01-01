import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import GameBoardEffect from '../../Game/GameBoardEffect';
import { ServiceName, HapticStyle, ItemCate, Items, LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import MainAsset from '../../Main/MainAsset';
import type { IJsonService } from '../../Service/JsonService';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import {
    type CommonRewardFlyData,
    type CommonRewardFlyItemData,
    type CommonRewardFlyRequestData,
    type CommonRewardFlyResourceFinishedData,
    type CommonRewardFlyResourceFirstArrivedData,
} from '../../Config/types';
import UICommonResBarUICtrl from './UICommonResBarUICtrl';
import UIUtil from '../Util/UIUtil';

type RewardStartOffsetMode = 'scene' | 'relative';
type RewardEffectDestNode = {
    node: cc.Node;
    useOwn: boolean;
    useCommonResBar: boolean;
};
type RewardItemEffectAnimationState = {
    itemId: number;
    destNode: cc.Node;
    rollOwnNumber: boolean;
    playScale: boolean;
    baseScaleX: number;
    baseScaleY: number;
    targetNum: number;
    activeEffectCount: number;
    feedbackStarted: boolean;
    stopScaleRequested: boolean;
    scaleTween?: cc.Tween;
    scaleTask?: Promise<void>;
};
type RewardMoreIconEffectConfigItem = {
    path?: string;
    gameDestPath?: string;
    mainDestPath?: string;
    shopDestPath?: string;
    useOwnRewardFlyDest?: boolean;
};
type RewardResourceBarOwnerInfo = {
    pathName: string;
    node: cc.Node;
};
type ResourceBarAlignmentItem = {
    itemId: number;
    targetPath: string;
};
type PlayRewardNodeAnimationOptions = {
    itemNode: cc.Node;
    item: CommonRewardFlyItemData;
    index: number;
    delayTime: number;
    intervalTime: number;
    playGetRewardSound: boolean;
};
type CreateMoreIconEffectsOptions = {
    itemId: number;
    copyNode?: cc.Node;
    destNode: cc.Node;
    config: RewardMoreIconEffectConfigItem;
    num: number;
    onFirstArrived?: () => void;
    onEachArrived?: () => void;
};
type GetItemEffectAnimationStateOptions = {
    itemId: number;
    destNode: cc.Node;
    rollOwnNumber: boolean;
    playScale: boolean;
};

const RewardMoreIconEffectConfig: Record<number, RewardMoreIconEffectConfigItem> = {
    [Items.Power]: {
        path: GameBoardEffect.RewardPowerEffectPath,
        gameDestPath: 'top/itemNum',
        mainDestPath: 'top/item/power',
        shopDestPath: 'top/power',
    },
    [Items.Coin]: {
        path: GameBoardEffect.RewardCoinEffectPath,
        gameDestPath: 'top/itemNum2',
        mainDestPath: 'top/item/gold',
        shopDestPath: 'top/gold',
    },
    [Items.Gem]: {
        path: GameBoardEffect.RewardGemEffectPath,
        gameDestPath: 'top/itemNum3',
        mainDestPath: 'top/item/gen',
        shopDestPath: 'top/gen',
    },
    [Items.Exp]: {
        path: GameBoardEffect.RewardExpEffectPath,
        gameDestPath: 'top/avatar',
        mainDestPath: 'top/item/avatar',
        useOwnRewardFlyDest: true,
    },
    [Items.SeasonPoint]: {
        path: GameBoardEffect.RewardExpEffectPath,
    },
};
const RewardMoreIconItemIds = [Items.Power, Items.Coin, Items.Gem];
const RewardCollectSoundItemIds = [Items.Exp, Items.Power, Items.Coin, Items.Gem];
const GetRewardSoundExcludedCates = [ItemCate.Prop, ItemCate.Bubble, ItemCate.Ice];
const RewardFlyContextIgnoreViews = [
    UIName.UICommonRewardFly,
    UIName.UICommonReward,
    UIName.UICommonClaim,
    UIName.UILevel,
    UIName.UICardCollectReward,
    UIName.UIGameGuide,
    UIName.UIGiftPower,
    UIName.UIPowerBuy,
    UIName.UICommon,
    UIName.UIMainTask,
];
const RewardResourceBarOwnerViews = [
    UIName.UIMain,
    UIName.UIGame,
    UIName.UIGameMist,
    UIName.UIGameMist2,
    UIName.UIGameMining,
    UIName.UIShop,
];
const GameResourceBarAlignmentItems: ResourceBarAlignmentItem[] = [
    { itemId: Items.Power, targetPath: 'top/itemNum' },
    { itemId: Items.Coin, targetPath: 'top/itemNum2' },
    { itemId: Items.Gem, targetPath: 'top/itemNum3' },
];
const MistResourceBarAlignmentItems: ResourceBarAlignmentItem[] = [
    { itemId: Items.Power, targetPath: 'topHide/itemNum' },
    { itemId: Items.Coin, targetPath: 'topHide/itemNum2' },
    { itemId: Items.Gem, targetPath: 'topHide/itemNum3' },
];

export default class UICommonRewardFlyUICtrl extends UIComponent {
    private readonly startOffsetDistance = 20;
    private readonly startOffsetMode: RewardStartOffsetMode = 'relative';
    private readonly taskStarFlightSpeed = 1000;
    private readonly taskStarFlightTurns = 2;
    private readonly itemEffectScaleUpDuration = 0.1;
    private readonly itemEffectScaleDownDuration = 0.06;
    private readonly itemEffectScaleMultiplier = 1.12;
    private readonly ownItemEffectStayDuration = 0.5;
    private readonly resourceFirstArrivalDuration = 1.5;
    private readonly resourceStartIconDelay = 0.51;
    private readonly resourceStartIconShrinkDuration = 0.2;
    private readonly expSingleDisplayDuration = 0.14;
    private readonly expQuickScatterDuration = 0.06;
    private readonly expScatterExpandDuration = 0.2;
    private readonly expScatterInitialRatio = 0.7;
    private readonly expFlightDuration = 0.2;
    private readonly expQueueInterval = 0.1;
    private _data!: CommonRewardFlyData;
    private _effectSet: Set<number> = new Set();
    private callback!: string;
    private _isClosing = false;
    private _gameItemsRefreshed = false;
    private _managedByUIManager = true;
    private _skipStartIcon = false;
    private _skipGetRewardSound = false;
    private _isInGame = false;
    private _destNode: cc.Node | null = null;
    private _lastDestWorldPos: cc.Vec2 | null = null;
    private _ownRewardGainMap: Map<number, number> = new Map();
    private _ownItemEffectIdSet: Set<number> = new Set();
    private _ownItemEffectNumsInitialized = false;
    private _rewardHapticPlayed = false;
    private _itemEffectAnimationStates: Map<number, RewardItemEffectAnimationState> = new Map();
    private mainAsset?: MainAsset;
    private ownResBarNode?: cc.Node;
    private ownResBar?: UICommonResBarUICtrl;

    onLoad() {
        super.onLoad();
        this.node.zIndex = LayerZIndex.TopOverlay;
        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.addUIEventListener(UIEventName.UIGame_powerTime, this.onOwnPowerTime, this);
        this.addUIEventListener(UIEventName.UIGame_setPower, this.refreshOwnPowerNodeVisible, this);

        this.adaptUI();
    }

    adaptUI(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        let realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);
        if (realSize.height < designHeight) {
            realHeight = util.clamp(realSize.height, 1334, 1334 * 2);
        }

        const area = cc.v2(60, 60);
        const diffY = realHeight / 2 - designHeight / 2 - area.y;

        if (this.getChildByUrl('top')) this.getChildByUrl('top').setPosition(0, diffY);
        if (this.getChildByUrl('topLeft')) this.getChildByUrl('topLeft').setPosition(0, diffY);
        if (this.getChildByUrl('topRight')) this.getChildByUrl('topRight').setPosition(0, diffY);
        if (this.getChildByUrl('bottom')) this.getChildByUrl('bottom').setPosition(0, -diffY);
    }

    async initData(data: CommonRewardFlyRequestData) {
        this._rewardHapticPlayed = false;
        this._gameItemsRefreshed = false;
        this._data = data['flyData'];
        this._managedByUIManager = data['managedByUIManager'] !== false;
        this._skipStartIcon = data['skipStartIcon'] === true;
        this._skipGetRewardSound = data['skipGetRewardSound'] === true;
        this.callback = data['callBack'] ?? '';

        this._effectSet.clear();
        this._effectSet.add(Items.Power);
        this._effectSet.add(Items.Coin);
        this._effectSet.add(Items.Gem);
        this._effectSet.add(Items.Exp);
        this.setOwnItemEffectRootVisible(false);
        if (this._data.items.some(item => RewardMoreIconItemIds.indexOf(item.id) >= 0)) {
            await this.initOwnResourceBar();
        }
        if (!this.node || !this.node.isValid) {
            return;
        }
        const resourceBarOwner = this.getTopResourceBarOwnerView();
        this._isInGame = resourceBarOwner?.pathName === UIName.UIGame;
        if (resourceBarOwner?.pathName === UIName.UIGame) {
            this.alignOwnResourceBarToView(resourceBarOwner.node, GameResourceBarAlignmentItems);
        } else if (
            resourceBarOwner?.pathName === UIName.UIGameMist ||
            resourceBarOwner?.pathName === UIName.UIGameMist2 ||
            resourceBarOwner?.pathName === UIName.UIGameMining
        ) {
            this.alignOwnResourceBarToView(resourceBarOwner.node, MistResourceBarAlignmentItems);
        }
        this.refreshOwnResourceBarAddVisible();
        this._destNode = this.getRewardFlyDestNode();
        this._ownRewardGainMap = this.getOwnRewardGainMap();
        this._ownItemEffectIdSet = this.getOwnItemEffectIdSet();
        this._ownItemEffectNumsInitialized = false;
        this.resetItemEffectAnimationStates();

        const mask = this.getChildByUrl('mask');
        if (mask) {
            mask.active = data['blockInput'] !== false;
        }
        await this.playRewardFly();
    }

    private async playRewardFly() {
        const delayTime = 0.5;
        const intervalTime = 0.1;
        const tasks: Promise<void>[] = [];
        const getRewardSoundIndex = this._skipGetRewardSound
            ? -1
            : this._data.items.findIndex(item => this.shouldPlayGetRewardSound(item));

        for (let index = 0; index < this._data.items.length; index++) {
            const item = this._data.items[index];
            const itemNode = this.createRewardNode(item);

            tasks.push(
                this.playRewardNodeAnimation({
                    itemNode,
                    item,
                    index,
                    delayTime,
                    intervalTime,
                    playGetRewardSound: index === getRewardSoundIndex,
                }),
            );
        }

        await Promise.all(tasks);
        if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }
        if (this.hasOwnItemEffectAnimationState()) {
            await this.waitOwnItemEffectStay();
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
                return;
            }
        }
        this.closeSelf();
    }

    private waitOwnItemEffectStay(): Promise<void> {
        return new Promise<void>(resolve => {
            if (!this.node || !this.node.isValid) {
                resolve();
                return;
            }

            this.scheduleOnce(resolve, this.ownItemEffectStayDuration);
        });
    }

    private createRewardNode(item: CommonRewardFlyItemData): cc.Node {
        const itemNode = new cc.Node();
        itemNode.parent = this.node;

        const localPos = this.node.convertToNodeSpaceAR(item.worldPos);
        itemNode.setPosition(localPos.x, localPos.y);

        const sprite = itemNode.addComponent(cc.Sprite);
        if (item.sourceSpriteFrame && cc.isValid(item.sourceSpriteFrame)) {
            sprite.spriteFrame = item.sourceSpriteFrame;
        } else {
            const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(item.id);
            if (itemData) {
                const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                    itemData.res.toString(),
                    itemData.document,
                );
                if (spriteFrame) {
                    sprite.spriteFrame = spriteFrame;
                }
            }
        }
        const size = this.getRewardNodeLocalSize(item);
        if (size) {
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            itemNode.setContentSize(size);
        }

        return itemNode;
    }

    private getRewardNodeLocalSize(item: CommonRewardFlyItemData): cc.Size | null {
        if (!item.size || item.size.width <= 0 || item.size.height <= 0) {
            return null;
        }

        const origin = this.node.convertToNodeSpaceAR(cc.v2(0, 0));
        const widthPoint = this.node.convertToNodeSpaceAR(cc.v2(item.size.width, 0));
        const heightPoint = this.node.convertToNodeSpaceAR(cc.v2(0, item.size.height));
        return cc.size(widthPoint.sub(origin).mag(), heightPoint.sub(origin).mag());
    }

    private shouldPlayGetRewardSound(item: CommonRewardFlyItemData): boolean {
        const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(item.id);
        return !!itemData && GetRewardSoundExcludedCates.indexOf(itemData.cate) < 0;
    }

    private playRewardHapticOnce(): void {
        if (this._rewardHapticPlayed) {
            return;
        }
        this._rewardHapticPlayed = true;
        DataManager.getInstance().playVibrateShort(HapticStyle.Light);
    }

    private playRewardNodeAnimation(options: PlayRewardNodeAnimationOptions): Promise<void> {
        const { itemNode, item, index, delayTime, intervalTime, playGetRewardSound } = options;
        return new Promise<void>(resolve => {
            const localPos = itemNode.getPosition();
            const startOffset = this.getRewardStartOffset(localPos, item);

            if (this._effectSet.has(item.id) || (item.id === Items.SeasonPoint && !!item.destNode)) {
                if (this._skipStartIcon) {
                    this.playRewardHapticOnce();
                    itemNode.opacity = 0;
                    const effectTask = this.emitMoreIconEffect(itemNode, item);
                    itemNode.removeFromParent();
                    itemNode.destroy();
                    effectTask.then(resolve);
                    return;
                }

                if (item.id === Items.Exp) {
                    this.playRewardHapticOnce();
                    const effectTask = this.emitMoreIconEffect(itemNode, item);
                    itemNode.removeFromParent();
                    itemNode.destroy();
                    effectTask.then(resolve);
                    return;
                }

                cc.tween(itemNode)
                    .delay(this.resourceStartIconDelay)
                    .to(this.resourceStartIconShrinkDuration, { scale: 0 })
                    .call(() => {
                        this.playRewardHapticOnce();
                        const effectTask = this.emitMoreIconEffect(itemNode, item);
                        itemNode.removeFromParent();
                        itemNode.destroy();
                        effectTask.then(resolve);
                    })
                    .start();
                return;
            }

            cc.tween(itemNode)
                .delay(delayTime + index * intervalTime)
                .to(0.2, { x: localPos.x + startOffset.x, y: localPos.y + startOffset.y })
                .call(() => {
                    this.playRewardHapticOnce();
                    if (playGetRewardSound) {
                        SoundManager.Instance.PlaySound(SoundID.getReward);
                    }
                    const flight =
                        item.id === Items.Star && item.destNode
                            ? this.flyTaskStarNodeToDest(itemNode, item)
                            : this.flyNodeToDest(itemNode, 0.6, item);
                    flight.then(resolve);
                })
                .start();
        });
    }

    private getRewardStartOffset(localPos: cc.Vec2, item?: CommonRewardFlyItemData): cc.Vec2 {
        if (this.startOffsetMode === 'relative') {
            return this.getRelativeRewardStartOffset(localPos, item);
        }

        return this._isInGame
            ? cc.v2(this.startOffsetDistance, -this.startOffsetDistance)
            : cc.v2(-this.startOffsetDistance, this.startOffsetDistance);
    }

    private getRelativeRewardStartOffset(localPos: cc.Vec2, item?: CommonRewardFlyItemData): cc.Vec2 {
        const destPos = this.getDestLocalPos(item);
        const x = localPos.x >= destPos.x ? this.startOffsetDistance : -this.startOffsetDistance;
        const y = localPos.y >= destPos.y ? this.startOffsetDistance : -this.startOffsetDistance;
        return cc.v2(x, y);
    }

    private emitMoreIconEffect(itemNode: cc.Node, item: CommonRewardFlyItemData): Promise<void> {
        return new Promise<void>(resolve => {
            const config = this.getItemEffectConfig(item.id);
            if (!config || !itemNode || !itemNode.isValid) {
                resolve();
                return;
            }

            const destInfo =
                item.id === Items.SeasonPoint && item.destNode
                    ? { node: item.destNode, useOwn: false, useCommonResBar: false }
                    : this.getItemEffectDestNode(item.id, config);
            if (!destInfo) {
                resolve();
                return;
            }

            const sourceNode = this.createMoreIconSourceNode(itemNode);
            if (!sourceNode) {
                resolve();
                return;
            }

            if (destInfo.useOwn) {
                this._ownItemEffectIdSet.add(item.id);
                this.showOwnItemEffectRootAndInitNumbers();
            }
            const effectNum = this.getMoreIconEffectNum(item.id, item.num);
            const playDestScale = this.shouldPlayItemEffectDestAnimation(destInfo);
            const animationState =
                playDestScale || destInfo.useOwn
                    ? this.getItemEffectAnimationState({
                          itemId: item.id,
                          destNode: destInfo.node,
                          rollOwnNumber: destInfo.useOwn,
                          playScale: playDestScale,
                      })
                    : null;
            const hasResourceFeedback = RewardMoreIconItemIds.indexOf(item.id) >= 0;
            let resourceFeedbackActive = false;
            const onFirstArrived =
                animationState || hasResourceFeedback
                    ? () => {
                          if (animationState) {
                              this.startItemEffectAnimation(animationState);
                          }
                          if (hasResourceFeedback) {
                              this.refreshGameItemsOnce();
                              resourceFeedbackActive = true;
                              this.emitResourceFirstArrived(item.id, effectNum, destInfo.node);
                          }
                      }
                    : undefined;
            const onEachArrived = this.shouldPlayRewardCollectSound(item.id, destInfo)
                ? () => this.playRewardCollectSound()
                : undefined;
            const copyNode = item.id === Items.SeasonPoint ? cc.instantiate(itemNode) : undefined;
            const effects = this.createMoreIconEffects({
                itemId: item.id,
                copyNode,
                destNode: destInfo.node,
                config,
                num: effectNum,
                onFirstArrived,
                onEachArrived,
            });
            let finished = false;
            const finish = () => {
                if (finished) {
                    return;
                }

                finished = true;
                if (sourceNode.isValid) {
                    sourceNode.destroy();
                }
                if (copyNode && cc.isValid(copyNode)) {
                    copyNode.destroy();
                }
                try {
                    if (resourceFeedbackActive) {
                        resourceFeedbackActive = false;
                        this.emitResourceFinished(item.id, destInfo.node);
                    }

                    (animationState ? this.finishItemEffectAnimation(animationState) : Promise.resolve()).then(
                        resolve,
                        resolve,
                    );
                } catch {
                    resolve();
                }
            };

            try {
                this.emitUI(UIControllerName.UIController_uiCommonGameMoreIcon, {
                    node: sourceNode,
                    effects,
                    retainInAllModes: true,
                    skipResourceItemsRefresh: true,
                    onFinished: finish,
                });
            } catch {
                finish();
            }
        });
    }

    private shouldPlayItemEffectDestAnimation(destInfo: RewardEffectDestNode): boolean {
        if (destInfo.useCommonResBar) {
            return false;
        }
        return destInfo.useOwn || (!this._isInGame && !this.isOwnRewardFlyNode(destInfo.node));
    }

    private shouldPlayRewardCollectSound(itemId: number, destInfo: RewardEffectDestNode): boolean {
        if (RewardCollectSoundItemIds.indexOf(itemId) < 0) {
            return false;
        }
        if (itemId === Items.Exp || destInfo.useCommonResBar) {
            return true;
        }
        return !this._isInGame || this.isOwnRewardFlyNode(destInfo.node);
    }

    private isOwnRewardFlyNode(node: cc.Node): boolean {
        let current: cc.Node | null = node;
        while (current) {
            if (current === this.node) {
                return true;
            }
            current = current.parent;
        }
        return false;
    }

    private playRewardCollectSound(): void {
        SoundManager.Instance?.PlaySound(SoundID.shouqian);
    }

    private getItemEffectConfig(itemId: number): RewardMoreIconEffectConfigItem | undefined {
        return RewardMoreIconEffectConfig[itemId];
    }

    private getItemEffectDestNode(itemId: number, config: RewardMoreIconEffectConfigItem): RewardEffectDestNode | null {
        const topView = this.getRewardFlyContextTopView();
        if (topView) {
            const commonNode = this.getTopViewCommonResItemNode(topView.pathName, topView.node, itemId);
            if (commonNode) {
                return { node: commonNode, useOwn: false, useCommonResBar: true };
            }
            if (topView.pathName === UIName.UIGame && config.gameDestPath) {
                const node = this.getNodeByPath(topView.node, config.gameDestPath);
                return node
                    ? { node, useOwn: false, useCommonResBar: false }
                    : this.getOwnItemEffectDestNode(itemId, config);
            }
            if (topView.pathName === UIName.UIMain && config.mainDestPath) {
                const node = this.getNodeByPath(topView.node, config.mainDestPath);
                return node
                    ? { node, useOwn: false, useCommonResBar: false }
                    : this.getOwnItemEffectDestNode(itemId, config);
            }
            if (topView.pathName === UIName.UIShop && config.shopDestPath) {
                const node = this.getNodeByPath(topView.node, config.shopDestPath);
                return node
                    ? { node, useOwn: false, useCommonResBar: false }
                    : this.getOwnItemEffectDestNode(itemId, config);
            }
        }

        return this.getOwnItemEffectDestNode(itemId, config);
    }

    private getOwnItemEffectDestNode(
        itemId: number,
        config: RewardMoreIconEffectConfigItem,
    ): RewardEffectDestNode | null {
        if (config.useOwnRewardFlyDest) {
            const node = this.getOwnRewardFlyDestNode();
            return node ? { node, useOwn: false, useCommonResBar: false } : null;
        }

        const commonNode = this.ownResBar?.getItemNode(itemId);
        if (commonNode && commonNode.isValid) {
            return { node: commonNode, useOwn: true, useCommonResBar: true };
        }

        return null;
    }

    private setOwnItemEffectRootVisible(visible: boolean): void {
        if (this.ownResBarNode && this.ownResBarNode.isValid) {
            this.ownResBarNode.active = visible;
        }
    }

    private async initOwnResourceBar(): Promise<void> {
        if (this.ownResBar && this.ownResBarNode && this.ownResBarNode.isValid) {
            return;
        }

        const resBarRoot = this.getNodeByPathIncludeInactive(this.node, 'top/resBarNode');
        if (!resBarRoot || !this.mainAsset) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICommonResBar);
        if (!prefab || !this.node || !this.node.isValid || !resBarRoot.isValid) {
            return;
        }

        const resBarNode = cc.instantiate(prefab);
        resBarNode.name = 'resBar';
        resBarNode.opacity = 0;
        resBarNode.setPosition(0, 0);
        resBarRoot.addChild(resBarNode);

        const resBar = UICommonResBarUICtrl.getOrAdd(resBarNode);
        await resBar.initData({ itemIds: RewardMoreIconItemIds, interactive: false });
        if (!this.node || !this.node.isValid || !resBarNode.isValid) {
            if (resBarNode.isValid) {
                resBarNode.destroy();
            }
            return;
        }
        for (const itemId of RewardMoreIconItemIds) {
            resBar.setItemAddVisible(itemId, false);
        }

        resBarNode.opacity = 255;
        resBarNode.active = false;
        this.ownResBarNode = resBarNode;
        this.ownResBar = resBar;
    }

    private getTopResourceBarOwnerView(): RewardResourceBarOwnerInfo | null {
        let result: RewardResourceBarOwnerInfo | null = null;

        for (const pathName of RewardResourceBarOwnerViews) {
            const node = UIManager.Instance.GetUIView(pathName);
            if (!node || !node.isValid || !node.activeInHierarchy) {
                continue;
            }
            if (!result || node.zIndex > result.node.zIndex) {
                result = { pathName, node };
            }
        }

        return result;
    }

    private alignOwnResourceBarToView(viewNode: cc.Node, alignments: ResourceBarAlignmentItem[]): void {
        const ownCoinNode = this.ownResBar?.getItemNode(Items.Coin);
        const itemsRoot = ownCoinNode?.parent;
        if (!itemsRoot || !itemsRoot.isValid) {
            return;
        }

        const layout = itemsRoot.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
            layout.enabled = false;
        }

        for (const alignment of alignments) {
            const targetNode = this.getNodeByPath(viewNode, alignment.targetPath);
            const ownItemNode = this.ownResBar?.getItemNode(alignment.itemId);
            if (!targetNode || !ownItemNode || !ownItemNode.isValid || !ownItemNode.parent) {
                continue;
            }

            this.alignNodeTransformToTarget(ownItemNode, targetNode);
        }
    }

    private refreshOwnResourceBarAddVisible(): void {
        this.ownResBar?.setItemAddVisible(Items.Power, this._isInGame);
        this.ownResBar?.setItemAddVisible(Items.Coin, false);
        this.ownResBar?.setItemAddVisible(Items.Gem, this._isInGame);
    }

    private alignNodeTransformToTarget(node: cc.Node, target: cc.Node): void {
        const nodeWorldScale = this.getNodeWorldScale(node);
        const targetWorldScale = this.getNodeWorldScale(target);
        if (nodeWorldScale.x > 0 && nodeWorldScale.y > 0) {
            node.setScale(
                node.scaleX * (targetWorldScale.x / nodeWorldScale.x),
                node.scaleY * (targetWorldScale.y / nodeWorldScale.y),
            );
        }

        const targetWorldPos = target.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetLocalPos = node.parent.convertToNodeSpaceAR(targetWorldPos);
        node.setPosition(targetLocalPos);
    }

    private getNodeWorldScale(node: cc.Node): cc.Vec2 {
        const origin = node.convertToWorldSpaceAR(cc.v2(0, 0));
        const xAxisPoint = node.convertToWorldSpaceAR(cc.v2(1, 0));
        const yAxisPoint = node.convertToWorldSpaceAR(cc.v2(0, 1));
        return cc.v2(xAxisPoint.sub(origin).mag(), yAxisPoint.sub(origin).mag());
    }

    private getOwnRewardGainMap(): Map<number, number> {
        const gainMap = new Map<number, number>();
        if (!this._data || !this._data.items) {
            return gainMap;
        }

        for (const item of this._data.items) {
            if (!this._effectSet.has(item.id)) {
                continue;
            }

            const gainNum = Math.max(0, Math.floor(Number(item.num) || 0));
            if (gainNum <= 0) {
                continue;
            }

            gainMap.set(item.id, (gainMap.get(item.id) || 0) + gainNum);
        }

        return gainMap;
    }

    private getOwnItemEffectIdSet(): Set<number> {
        const itemIdSet = new Set<number>();
        if (!this._data || !this._data.items) {
            return itemIdSet;
        }

        for (const item of this._data.items) {
            if (!this._effectSet.has(item.id) || itemIdSet.has(item.id)) {
                continue;
            }

            if (this.isOwnItemEffectDest(item.id)) {
                itemIdSet.add(item.id);
            }
        }

        return itemIdSet;
    }

    private isOwnItemEffectDest(itemId: number): boolean {
        const config = this.getItemEffectConfig(itemId);
        if (!config) {
            return false;
        }

        const topView = this.getRewardFlyContextTopView();
        if (topView) {
            if (this.getTopViewCommonResItemNode(topView.pathName, topView.node, itemId)) {
                return false;
            }
            if (topView.pathName === UIName.UIGame) {
                if (config.gameDestPath && this.getNodeByPath(topView.node, config.gameDestPath)) {
                    return false;
                }
            }
            if (topView.pathName === UIName.UIMain) {
                if (config.mainDestPath && this.getNodeByPath(topView.node, config.mainDestPath)) {
                    return false;
                }
            }
            if (topView.pathName === UIName.UIShop) {
                if (config.shopDestPath && this.getNodeByPath(topView.node, config.shopDestPath)) {
                    return false;
                }
            }
        }

        return !!this.getOwnItemEffectDestNode(itemId, config);
    }

    private getTopViewCommonResItemNode(pathName: string, viewNode: cc.Node, itemId: number): cc.Node | null {
        const supportsCommonResBar =
            pathName === UIName.UIMain ||
            pathName === UIName.UIGame ||
            pathName === UIName.UIGameMist ||
            pathName === UIName.UIGameMist2 ||
            pathName === UIName.UIGameMining ||
            pathName === UIName.UIShop;
        if (!supportsCommonResBar || !viewNode || !viewNode.isValid) {
            return null;
        }

        const resBars = viewNode.getComponentsInChildren(UICommonResBarUICtrl);
        for (const resBar of resBars) {
            if (!resBar.node || !resBar.node.activeInHierarchy) {
                continue;
            }
            const itemNode = resBar.getItemNode(itemId);
            if (itemNode && itemNode.isValid && itemNode.activeInHierarchy) {
                return itemNode;
            }
        }
        return null;
    }

    private showOwnItemEffectRootAndInitNumbers(): void {
        this.setOwnItemEffectRootVisible(true);
        this.refreshOwnPowerNodeVisible();
        this.initOwnItemEffectNumbers();
    }

    private initOwnItemEffectNumbers(): void {
        if (this._ownItemEffectNumsInitialized) {
            return;
        }

        this._ownItemEffectNumsInitialized = true;
        for (const itemId of RewardMoreIconItemIds) {
            const latestNum = this.getPlayerItemNum(itemId);
            const gainNum = this._ownItemEffectIdSet.has(itemId) ? this._ownRewardGainMap.get(itemId) || 0 : 0;
            const startNum = gainNum > 0 ? Math.max(0, latestNum - gainNum) : latestNum;
            this.setOwnItemEffectNumber(itemId, startNum);
        }
    }

    private getItemEffectAnimationState(
        options: GetItemEffectAnimationStateOptions,
    ): RewardItemEffectAnimationState | null {
        const { itemId, destNode, rollOwnNumber, playScale } = options;
        const gainNum = this._ownRewardGainMap.get(itemId) || 0;
        if (gainNum <= 0) {
            return null;
        }

        const existingState = this._itemEffectAnimationStates.get(itemId);
        if (existingState) {
            existingState.activeEffectCount++;
            existingState.rollOwnNumber = existingState.rollOwnNumber || rollOwnNumber;
            existingState.playScale = existingState.playScale || playScale;
            return existingState;
        }

        const latestNum = this.getPlayerItemNum(itemId);
        const state: RewardItemEffectAnimationState = {
            itemId,
            destNode,
            rollOwnNumber,
            playScale,
            baseScaleX: destNode.scaleX,
            baseScaleY: destNode.scaleY,
            targetNum: latestNum,
            activeEffectCount: 1,
            feedbackStarted: false,
            stopScaleRequested: false,
        };
        this._itemEffectAnimationStates.set(itemId, state);
        return state;
    }

    private startItemEffectAnimation(state: RewardItemEffectAnimationState): void {
        if (state.feedbackStarted) {
            return;
        }

        state.feedbackStarted = true;
        if (state.playScale) {
            state.scaleTask = this.playItemEffectScaleLoop(state);
        }
    }

    private finishItemEffectAnimation(state: RewardItemEffectAnimationState): Promise<void> {
        state.activeEffectCount = Math.max(0, state.activeEffectCount - 1);
        if (state.activeEffectCount > 0) {
            return Promise.resolve();
        }

        state.stopScaleRequested = true;
        if (!state.feedbackStarted) {
            if (state.rollOwnNumber) {
                this.setOwnItemEffectNumber(state.itemId, state.targetNum);
            }
            if (state.playScale) {
                this.restoreItemEffectScale(state);
            }
            return Promise.resolve();
        }

        return Promise.all([state.scaleTask || Promise.resolve()]).then(() => {
            if (state.rollOwnNumber) {
                this.setOwnItemEffectNumber(state.itemId, state.targetNum);
            }
            if (state.playScale) {
                this.restoreItemEffectScale(state);
            }
        });
    }

    private playItemEffectScaleLoop(state: RewardItemEffectAnimationState): Promise<void> {
        return new Promise<void>(resolve => {
            let completed = false;
            const finish = () => {
                if (completed) {
                    return;
                }

                completed = true;
                state.scaleTween = undefined;
                this.restoreItemEffectScale(state);
                resolve();
            };
            const playCycle = () => {
                if (!this.node || !this.node.isValid || !state.destNode || !state.destNode.isValid) {
                    finish();
                    return;
                }
                if (state.stopScaleRequested) {
                    finish();
                    return;
                }

                state.scaleTween = cc
                    .tween(state.destNode)
                    .to(this.itemEffectScaleUpDuration, {
                        scaleX: state.baseScaleX * this.itemEffectScaleMultiplier,
                        scaleY: state.baseScaleY * this.itemEffectScaleMultiplier,
                    })
                    .to(this.itemEffectScaleDownDuration, {
                        scaleX: state.baseScaleX,
                        scaleY: state.baseScaleY,
                    })
                    .call(() => {
                        state.scaleTween = undefined;
                        if (state.stopScaleRequested) {
                            finish();
                            return;
                        }

                        playCycle();
                    })
                    .start();
            };

            playCycle();
        });
    }

    private restoreItemEffectScale(state: RewardItemEffectAnimationState): void {
        if (state.destNode && state.destNode.isValid) {
            state.destNode.setScale(state.baseScaleX, state.baseScaleY);
        }
    }

    private resetItemEffectAnimationStates(): void {
        this._itemEffectAnimationStates.forEach(state => {
            if (state.playScale) {
                if (state.scaleTween) {
                    state.scaleTween.stop();
                    state.scaleTween = undefined;
                }
                this.restoreItemEffectScale(state);
            }
        });
        this._itemEffectAnimationStates.clear();
    }

    private hasOwnItemEffectAnimationState(): boolean {
        let hasOwnState = false;
        this._itemEffectAnimationStates.forEach(state => {
            if (state.rollOwnNumber) {
                hasOwnState = true;
            }
        });
        return hasOwnState;
    }

    private setOwnItemEffectNumber(itemId: number, value: number): void {
        if (this.ownResBar) {
            this.ownResBar.setItemValue(itemId, value, { rolling: false });
        }
    }

    private refreshOwnPowerNodeVisible(): void {
        if (this.ownResBar) {
            const remaining = this.getOwnPowerTimerRemaining();
            this.ownResBar.setItemRecovering(Items.Power, this.isOwnPowerRecovering(), remaining ?? undefined);
        }
    }

    private isOwnPowerRecovering(): boolean {
        return this.getPlayerItemNum(Items.Power) < this.getMaxPowerNum();
    }

    private onOwnPowerTime(data: { deadline: number; remaining: number }): void {
        const remaining = this.getOwnPowerTimerRemaining(data);
        if (remaining === null) {
            return;
        }

        this.refreshOwnPowerNodeVisible();
        this.setOwnPowerDownTime(remaining);
    }

    private getOwnPowerTimerRemaining(data?: { deadline: number; remaining: number }): number | null {
        const playerManager = PlayerManager.getInstance();
        const powerTimerId = playerManager.getItemTimerId(Items.Power);

        if (data) {
            const ids = playerManager.idTimestamp[data.deadline];
            if (!ids || ids.indexOf(powerTimerId) < 0) {
                return null;
            }

            return Math.max(0, Math.ceil(Number(data.remaining) || 0));
        }

        for (const deadlineKey in playerManager.idTimestamp) {
            const deadline = Number(deadlineKey);
            const ids = playerManager.idTimestamp[deadline];
            if (!ids || ids.indexOf(powerTimerId) < 0) {
                continue;
            }

            const remaining = playerManager.timeRemaining[deadline];
            if (remaining !== undefined) {
                return Math.max(0, Math.ceil(Number(remaining) || 0));
            }

            return Math.max(0, Math.ceil(deadline - playerManager.getCurrentServerTime()));
        }

        return null;
    }

    private setOwnPowerDownTime(remaining: number): void {
        if (this.ownResBar) {
            this.ownResBar.setItemRemaining(Items.Power, remaining);
        }
    }

    private getMaxPowerNum(): number {
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData();
        return Number(globalData?.on_hook_max_energy) || 100;
    }

    public _formatOwnItemEffectNumber(value: number): string {
        return Math.max(0, Math.round(value)).toString();
    }

    private getPlayerItemNum(itemId: number): number {
        return Math.max(0, Math.floor(PlayerManager.getInstance().getItemNum(itemId) || 0));
    }

    private createMoreIconSourceNode(itemNode: cc.Node): cc.Node | null {
        if (!this.node || !this.node.isValid) {
            return null;
        }

        const sourceNode = new cc.Node('rewardEffectSource');
        this.node.addChild(sourceNode);
        const worldPos = itemNode.convertToWorldSpaceAR(cc.v2(0, 0));
        sourceNode.setPosition(this.node.convertToNodeSpaceAR(worldPos));
        return sourceNode;
    }

    private getMoreIconEffectNum(id: number, num: number): number {
        if (id === Items.Exp) {
            return 5;
        }
        if (id === Items.SeasonPoint) {
            return 7;
        }
        return num >= 100 ? 15 : 10;
    }

    private getMoreIconArrivalDuration(effectNum: number): number {
        const count = Math.max(1, Math.floor(effectNum || 1));
        const timing = this.getMoreIconEffectFlightTiming(count);
        return Math.max(0, (count - 1) * timing.queueInterval);
    }

    private emitResourceFirstArrived(itemId: number, effectNum: number, destNode: cc.Node): void {
        if (RewardMoreIconItemIds.indexOf(itemId) < 0) {
            return;
        }

        const data: CommonRewardFlyResourceFirstArrivedData = {
            itemId,
            duration: this.getMoreIconArrivalDuration(effectNum),
            destNode,
        };
        this.emitUI(UIEventName.UICommonRewardFly_resourceFirstArrived, data);
    }

    private emitResourceFinished(itemId: number, destNode: cc.Node): void {
        const data: CommonRewardFlyResourceFinishedData = {
            itemId,
            destNode,
        };
        this.emitUI(UIEventName.UICommonRewardFly_resourceFinished, data);
    }

    private getMoreIconEffectFlightTiming(num: number) {
        const count = Math.max(1, Math.floor(num || 1));
        const holdDurationBase = 0.12;
        const flightDurationBase = 0.45;
        const queueIntervalBase = 0.15;
        const maxGroupFlightTotalDuration = 0.9;
        const minFlightDuration = 0.3;
        const minQueueInterval = 0.025;
        const overloadCount = Math.max(0, count - 5);
        const holdDuration = Math.max(0.06, holdDurationBase - overloadCount * 0.004);
        const flightDuration = Math.max(minFlightDuration, flightDurationBase - overloadCount * 0.02);
        let queueInterval = queueIntervalBase;

        if (count > 1) {
            const maxQueueInterval = (maxGroupFlightTotalDuration - holdDuration - flightDuration) / (count - 1);
            queueInterval = Math.max(minQueueInterval, Math.min(queueIntervalBase, maxQueueInterval));
        }

        return { holdDuration, flightDuration, queueInterval };
    }

    private createMoreIconEffects(options: CreateMoreIconEffectsOptions) {
        const { itemId, copyNode, destNode, config, num, onFirstArrived, onEachArrived } = options;
        const effectNum = Math.max(1, Math.floor(num || 1));
        const timing = this.getMoreIconEffectFlightTiming(effectNum);
        const singleEffectTiming = this.getMoreIconEffectFlightTiming(1);
        const isExpEffect = itemId === Items.Exp || itemId === Items.SeasonPoint;
        const isResourceEffect = RewardMoreIconItemIds.indexOf(itemId) >= 0;
        const startIconDuration = this._skipStartIcon
            ? 0
            : this.resourceStartIconDelay + this.resourceStartIconShrinkDuration;
        // MoreIcon 并行粒子先弹出 0.2 秒、散开 0.16 秒，再等待并飞行。
        const firstStartDelay = isResourceEffect
            ? Math.max(0, this.resourceFirstArrivalDuration - startIconDuration - 0.2 - 0.16 - timing.flightDuration)
            : Math.max(timing.holdDuration, singleEffectTiming.holdDuration);
        return Array.from({ length: effectNum }, (_, index) => ({
            destNode,
            copyNode,
            EffectPath: config.path,
            num: 1,
            startDelay: isExpEffect ? 0 : firstStartDelay + index * timing.queueInterval,
            scatterDelay: isExpEffect ? this.expSingleDisplayDuration : undefined,
            holdDuration: isExpEffect
                ? index * this.expQueueInterval
                : isResourceEffect
                  ? firstStartDelay + index * timing.queueInterval
                  : undefined,
            scatterDuration: isExpEffect ? this.expQuickScatterDuration : undefined,
            scatterExpandDuration: isExpEffect ? this.expScatterExpandDuration : undefined,
            scatterInitialRatio: isExpEffect ? this.expScatterInitialRatio : undefined,
            flightDuration: isExpEffect ? this.expFlightDuration : timing.flightDuration,
            exactFlightDuration: isExpEffect,
            skipPopScale: isExpEffect,
            onArrived: () => {
                if (itemId === Items.Exp && index === 0) {
                    this.emitUI(UIEventName.UICommonRewardFly_itemArrived, {
                        itemId,
                        destNode,
                    });
                }
                if (index === 0) {
                    onFirstArrived?.();
                }
                onEachArrived?.();
            },
        }));
    }

    private flyTaskStarNodeToDest(itemNode: cc.Node, item: CommonRewardFlyItemData): Promise<void> {
        return new Promise<void>(resolve => {
            const startPos = itemNode.getPosition();
            const startAngle = itemNode.angle;
            const targetPos = this.getDestLocalPos(item);
            const distanceX = targetPos.x - startPos.x;
            const distanceY = targetPos.y - startPos.y;
            const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
            const duration = Math.max(distance / this.taskStarFlightSpeed, 1 / 60);
            const rotationSpeed = (this.taskStarFlightTurns * 360) / duration;
            let elapsed = 0;

            const update = (dt: number) => {
                if (!this.node || !this.node.isValid || !itemNode || !itemNode.isValid) {
                    this.unschedule(update);
                    resolve();
                    return;
                }
                if (!item.destNode || !cc.isValid(item.destNode)) {
                    this.unschedule(update);
                    itemNode.destroy();
                    resolve();
                    return;
                }

                elapsed = Math.min(elapsed + dt, duration);
                const ratio = elapsed / duration;
                const destPos = this.getDestLocalPos(item);
                itemNode.setPosition(
                    startPos.x + (destPos.x - startPos.x) * ratio,
                    startPos.y + (destPos.y - startPos.y) * ratio,
                );
                itemNode.angle = startAngle + rotationSpeed * elapsed;
                if (ratio >= 1) {
                    this.unschedule(update);
                    itemNode.angle = startAngle + this.taskStarFlightTurns * 360;
                    this.notifyRewardItemArrived(item);
                    itemNode.removeFromParent();
                    itemNode.destroy();
                    resolve();
                }
            };

            this.schedule(update, 0);
        });
    }

    private flyNodeToDest(itemNode: cc.Node, duration: number, item?: CommonRewardFlyItemData): Promise<void> {
        return new Promise<void>(resolve => {
            const startPos = itemNode.getPosition();
            const startScale = itemNode.scale;
            let elapsed = 0;

            const update = (dt: number) => {
                if (!this.node || !this.node.isValid || !itemNode || !itemNode.isValid) {
                    this.unschedule(update);
                    resolve();
                    return;
                }
                if (item?.destNode && !cc.isValid(item.destNode)) {
                    this.unschedule(update);
                    itemNode.destroy();
                    resolve();
                    return;
                }

                elapsed += dt;
                const ratio = Math.min(elapsed / duration, 1);
                const destPos = this.getDestLocalPos(item);
                const x = startPos.x + (destPos.x - startPos.x) * ratio;
                const y = startPos.y + (destPos.y - startPos.y) * ratio;
                itemNode.setPosition(x, y);
                itemNode.scale = item?.destNode ? startScale : startScale * (1 - ratio);

                if (ratio >= 1) {
                    this.unschedule(update);
                    if (item) {
                        this.notifyRewardItemArrived(item);
                    }
                    itemNode.removeFromParent();
                    itemNode.destroy();
                    resolve();
                }
            };

            this.schedule(update, 0);
        });
    }

    private notifyRewardItemArrived(item: CommonRewardFlyItemData): void {
        if (!item.destNode || item.arrived || !cc.isValid(item.destNode)) {
            return;
        }
        item.arrived = true;
        this.emitUI(UIEventName.UICommonRewardFly_itemArrived, { itemId: item.id, destNode: item.destNode });
    }

    private getDestLocalPos(item?: CommonRewardFlyItemData): cc.Vec2 {
        if (item?.destNode && cc.isValid(item.destNode)) {
            return this.node.convertToNodeSpaceAR(item.destNode.convertToWorldSpaceAR(cc.v2(0, 0)));
        }
        const worldPos = this.getDestWorldPos();
        return this.node.convertToNodeSpaceAR(worldPos);
    }

    private getDestWorldPos(): cc.Vec2 {
        const destNode = this._destNode;
        if (destNode && destNode.isValid) {
            this._lastDestWorldPos = destNode.convertToWorldSpaceAR(cc.v2(0, 0));
            return this._lastDestWorldPos;
        }

        if (this._lastDestWorldPos) {
            return this._lastDestWorldPos;
        }

        this._lastDestWorldPos = this.getFallbackDestWorldPos();
        return this._lastDestWorldPos;
    }

    private getRewardFlyDestNode(): cc.Node | null {
        this.setOwnRewardFlyDestNodeVisible(false);
        const topView = this.getRewardFlyContextTopView();
        if (topView) {
            if (topView.pathName === UIName.UIGame) {
                return (
                    this.getNodeByPath(topView.node, 'orderScroll/view/content/leftGroup/Bag') ||
                    this.getOwnRewardFlyDestNode()
                );
            }
            if (topView.pathName === UIName.UIMain) {
                return this.getNodeByPath(topView.node, 'bottom/main/gameBtn') || this.getOwnRewardFlyDestNode();
            }
        }

        return this.getOwnRewardFlyDestNode();
    }

    private getRewardFlyContextTopView(): { pathName: string; node: cc.Node } | null {
        return UIUtil.getTopUIViewInfo(RewardFlyContextIgnoreViews);
    }

    private getOwnRewardFlyDestNode(visible: boolean = this.hasRewardFlyToOwnRewardDest()): cc.Node | null {
        const node = this.getNodeByPathIncludeInactive(this.node, 'bottom/main/gameBtn');
        if (node) {
            node.active = visible;
        }
        return node;
    }

    private hasRewardFlyToOwnRewardDest(): boolean {
        if (!this._data || !this._data.items) {
            return false;
        }

        for (const item of this._data.items) {
            if (!this._effectSet.has(item.id) && !item.destNode) {
                return true;
            }
        }

        return false;
    }

    private setOwnRewardFlyDestNodeVisible(visible: boolean): void {
        const node = this.getNodeByPathIncludeInactive(this.node, 'bottom/main/gameBtn');
        if (node) {
            node.active = visible;
        }
    }

    private getNodeByPath(root: cc.Node | undefined, path: string): cc.Node | null {
        if (!root || !root.isValid || !root.activeInHierarchy) {
            return null;
        }

        const names = path.split('/');
        let node: cc.Node | null = root;
        for (const name of names) {
            node = node ? node.getChildByName(name) : null;
            if (!node || !node.isValid) {
                return null;
            }
        }

        return node;
    }

    private getNodeByPathIncludeInactive(root: cc.Node | undefined, path: string): cc.Node | null {
        if (!root || !root.isValid) {
            return null;
        }

        const names = path.split('/');
        let node: cc.Node | null = root;
        for (const name of names) {
            node = node ? node.getChildByName(name) : null;
            if (!node || !node.isValid) {
                return null;
            }
        }

        return node;
    }

    private getFallbackDestWorldPos(): cc.Vec2 {
        const canvas = cc.find('Canvas');
        if (canvas && canvas.isValid) {
            const size = canvas.getContentSize();
            return canvas.convertToWorldSpaceAR(cc.v2(size.width / 2 + 120, -size.height / 2 - 120));
        }

        const visibleSize = cc.view.getVisibleSize();
        return cc.v2(visibleSize.width + 120, -120);
    }

    private refreshGameItemsOnce(): void {
        if (!this._data || this._gameItemsRefreshed) {
            return;
        }
        this._gameItemsRefreshed = true;
        this.emitUI(UIEventName.UIGame_setItems);
    }

    /** 飞行中途失败时仅补齐未到达的物品，复用正常关闭时的一次性刷新和回调。 */
    public finishWithoutEffects(): void {
        if (this._isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
        this._data.items.forEach(item => this.notifyRewardItemArrived(item));
        this.closeSelf();
    }

    private closeSelf() {
        if (this._isClosing) {
            return;
        }

        this._isClosing = true;
        this.refreshGameItemsOnce();
        if (this._managedByUIManager) {
            UIManager.Instance.DestroyUIView(UIName.UICommonRewardFly, this.node);
        } else {
            this.node.destroy();
        }
        if (this.callback) {
            this.emitUI(this.callback);
        }
    }

    protected onDestroy(): void {
        this.refreshGameItemsOnce();
        this.resetItemEffectAnimationStates();
        super.onDestroy();
    }
}
