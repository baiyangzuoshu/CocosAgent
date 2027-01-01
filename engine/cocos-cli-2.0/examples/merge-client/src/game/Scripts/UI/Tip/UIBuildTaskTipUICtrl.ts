import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MapDataModel from '../../DataModel/MapDataModel';
import type { Item, TBItem, TBOriginOrder } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { IMapService } from '../../Service/MapService';
import type { BuildTaskGotoGameEventData } from '../../Config/types';

export interface BuildTaskTipData {
    areaID: number;
    orderID: number;
    orderState?: number;
    entranceState?: 'available' | 'inProgress' | 'blocked';
    prerequisiteText?: string;
    buildingID: number;
}

export default class UIBuildTaskTipUICtrl extends UIPop {
    private data!: BuildTaskTipData;
    private buildIconOrigin?: { x: number; y: number };
    private readonly ownedRewardSpriteFrames = new Map<cc.Sprite, cc.SpriteFrame>();
    private readonly rewardFrameLoadVersions = new Map<cc.Sprite, number>();
    private destroyed = false;

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        this.init(UIName.UIBuildTaskTip);
        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.skipGameBtn, this);
        this.AddButtonListener('bg/infoBtn', this.viewTaskBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.UIBuildTaskTip_gotoGame, this.gotoGame, this);
    }

    public initData(data: BuildTaskTipData): void {
        this.data = data;
        this.refreshUI();
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    protected onDestroy(): void {
        this.destroyed = true;
        Array.from(this.ownedRewardSpriteFrames.keys()).forEach(sprite => this.releaseOwnedRewardSpriteFrame(sprite));
        this.rewardFrameLoadVersions.clear();
        this.emitUI(UIEventName.UIBuildTaskTip_Closed);
        super.onDestroy();
    }

    gotoGame(data?: BuildTaskGotoGameEventData) {
        if (data?.waitForGuideCompletion) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
        this.emitUI(UIControllerName.UIController_uiGame, { autoPlayOpenAnimation: false });
    }

    skipGameBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        PlayerManager.getInstance().addGuideClient(this.data.orderID, 0);
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        mapModel.netStartBuildTask(this.data.orderID);
    }

    private viewTaskBtn(): void {
        PlayerManager.getInstance().addGuideClient(this.data.orderID, 0);
        this.gotoGame();
    }

    public refreshUI(): void {
        if (!this.data) {
            //this.setNodeText(this.getChildByUrl('bg/cxdd_01/name'), '');
            this.clearBuildInfo();
            this.hideRewardSlots();
            this.refreshTaskAction();
            return;
        }
        const order = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbOriginOrderById(this.data.orderID);
        if (!order) {
            //this.setNodeText(this.getChildByUrl('bg/cxdd_01/name'), '');
            this.clearBuildInfo();
            this.hideRewardSlots();
            this.refreshTaskAction(false);
            return;
        }
        this.refreshBuildInfo(order);
        this.refreshRewards(order.long_reward || []);
        this.refreshTaskAction();
    }

    private refreshTaskAction(hasOrder = true): void {
        const useButton = this.getChildByUrl('bg/useBtn');
        const infoButton = this.getChildByUrl('bg/infoBtn');
        const infoNode = this.getChildByUrl('bg/cxdd_01/info');
        const nameNode = this.getChildByUrl('bg/cxdd_01/name');
        const state = this.data?.entranceState || (this.data?.orderState === 1 ? 'available' : 'inProgress');

        if (!this.data || !hasOrder) {
            if (useButton) useButton.active = false;
            if (infoButton) infoButton.active = false;
            if (infoNode) infoNode.active = false;
            if (nameNode) nameNode.active = false;
            return;
        }

        if (state === 'blocked') {
            if (useButton) useButton.active = false;
            if (infoButton) infoButton.active = false;
            if (infoNode) infoNode.active = true;
            if (nameNode) nameNode.active = false;
            this.setNodeText(infoNode, this.data.prerequisiteText || '');
            return;
        }

        if (infoNode) infoNode.active = false;
        if (nameNode) nameNode.active = true;
        if (state === 'inProgress') {
            if (useButton) useButton.active = false;
            if (infoButton) infoButton.active = true;
            this.setNodeText(infoButton?.children[0], '查看任务');
            return;
        }

        if (useButton) useButton.active = true;
        if (infoButton) infoButton.active = false;
    }

    private refreshBuildInfo(order: TBOriginOrder): void {
        const chessItems: Array<{ item: TBItem; spriteFrame: cc.SpriteFrame }> = [];
        for (const rawChessId of (order.chess_ids || '').split(',')) {
            const chessId = Number(rawChessId.trim());
            if (!Number.isFinite(chessId) || chessId <= 0) {
                continue;
            }
            const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(chessId);
            if (!item) {
                continue;
            }
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                `${item.res}`,
                item.document,
            );
            if (spriteFrame) {
                chessItems.push({ item, spriteFrame });
            }
        }

        const buildIconNode = this.getChildByUrl('bg/cxdd_01/buildIcon');
        const buildIcon = buildIconNode?.getComponent(cc.Sprite);
        const levelNode = this.getChildByUrl('bg/cxdd_01/level');
        this.clearAdditionalBuildIcons(buildIconNode);

        if (!buildIconNode || !buildIcon || !buildIconNode.parent || chessItems.length === 0) {
            if (buildIcon) {
                buildIcon.enabled = false;
            }
            this.setNodeText(levelNode, '');
            return;
        }

        const iconOrigin = this.buildIconOrigin || { x: buildIconNode.x, y: buildIconNode.y };
        this.buildIconOrigin = iconOrigin;
        const parent = buildIconNode.parent;
        const iconCount = chessItems.length;
        const iconSpacing = 8;
        const iconWidth = buildIconNode.width;
        const rowWidth = iconCount * iconWidth + (iconCount - 1) * iconSpacing;
        const firstIconX = iconOrigin.x - rowWidth / 2 + iconWidth / 2;

        chessItems.forEach((chessEntry, index) => {
            const iconNode = index === 0 ? buildIconNode : cc.instantiate(buildIconNode);
            if (index > 0) {
                iconNode.name = `${buildIconNode.name}_extra_${index}`;
                parent.addChild(iconNode);
                iconNode.setSiblingIndex(buildIconNode.getSiblingIndex() + index);
            }
            iconNode.setPosition(firstIconX + index * (iconWidth + iconSpacing), iconOrigin.y);
            const sprite = iconNode.getComponent(cc.Sprite);
            if (sprite) {
                sprite.spriteFrame = chessEntry.spriteFrame;
                sprite.enabled = true;
            }
        });

        const levels = chessItems.map(entry => `${entry.item.level}级`).join('、');
        this.setNodeText(levelNode, `(${levels})`);
    }

    private clearBuildInfo(): void {
        const buildIconNode = this.getChildByUrl('bg/cxdd_01/buildIcon');
        this.clearAdditionalBuildIcons(buildIconNode);
        const buildIcon = buildIconNode?.getComponent(cc.Sprite);
        if (buildIcon) {
            buildIcon.enabled = false;
        }
        this.setNodeText(this.getChildByUrl('bg/cxdd_01/level'), '');
    }

    private clearAdditionalBuildIcons(buildIconNode?: cc.Node): void {
        if (!buildIconNode) {
            return;
        }

        const parent = buildIconNode.parent;
        if (parent) {
            const extraIconPrefix = `${buildIconNode.name}_extra_`;
            for (const child of parent.children.slice()) {
                if (child !== buildIconNode && child.name.startsWith(extraIconPrefix)) {
                    child.destroy();
                }
            }
        }

        if (this.buildIconOrigin) {
            buildIconNode.setPosition(this.buildIconOrigin.x, this.buildIconOrigin.y);
        }
    }

    private refreshRewards(rewards: Item[]): void {
        for (let i = 1; i <= 4; i++) {
            const slot = this.getChildByUrl(`bg/layout/${i}`);
            if (!slot) {
                continue;
            }

            const reward = rewards[i - 1];
            slot.active = !!reward;
            if (!reward) {
                continue;
            }

            const spNode = this.getChildByUrl(`bg/layout/${i}/sp`);
            const numNode = this.getChildByUrl(`bg/layout/${i}/num`);
            const sprite = spNode?.getComponent(cc.Sprite);
            if (sprite) {
                this.invalidateRewardFrameLoad(sprite);
                this.releaseOwnedRewardSpriteFrame(sprite);
            }
            const frame = this.getRewardFrame(reward);

            if (sprite) {
                (sprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = frame;
                sprite.enabled = !!frame;
                if (!frame) {
                    this.loadBuildRewardFrame(reward, sprite);
                }
            }
            this.setNodeText(numNode, `${reward.num}`);
        }
    }

    private hideRewardSlots(): void {
        for (let i = 1; i <= 4; i++) {
            const slot = this.getChildByUrl(`bg/layout/${i}`);
            if (slot) {
                slot.active = false;
            }
            const sprite = this.getChildByUrl(`bg/layout/${i}/sp`)?.getComponent(cc.Sprite);
            if (sprite) {
                this.invalidateRewardFrameLoad(sprite);
                this.releaseOwnedRewardSpriteFrame(sprite);
            }
        }
    }

    private getRewardFrame(reward: Item): cc.SpriteFrame | null {
        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward.id);
        const itemFrame = item
            ? ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                  `${item.res}`,
                  item.document,
              )
            : null;
        return (
            itemFrame ||
            ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(`${reward.id}`) ||
            null
        );
    }

    private loadBuildRewardFrame(reward: Item, sprite: cc.Sprite): void {
        const resourcePath = ServiceLocator.get<IMapService>(ServiceName.Map).getBuildSpriteFramePathByItemID(
            reward.id,
        );
        if (!resourcePath || this.destroyed) {
            return;
        }
        const loadVersion = (this.rewardFrameLoadVersions.get(sprite) || 0) + 1;
        this.rewardFrameLoadVersions.set(sprite, loadVersion);
        void ServiceLocator.get<IMapService>(ServiceName.Map)
            .loadBuildSpriteFrameByItemID(reward.id)
            .then(spriteFrame => {
                if (!spriteFrame) {
                    return;
                }
                if (
                    this.destroyed ||
                    this.rewardFrameLoadVersions.get(sprite) !== loadVersion ||
                    !cc.isValid(sprite, true) ||
                    !sprite.node.activeInHierarchy
                ) {
                    spriteFrame.decRef();
                    return;
                }

                const previousFrame = this.ownedRewardSpriteFrames.get(sprite);
                this.ownedRewardSpriteFrames.set(sprite, spriteFrame);
                sprite.spriteFrame = spriteFrame;
                sprite.enabled = true;
                if (previousFrame && cc.isValid(previousFrame)) {
                    previousFrame.decRef();
                }
            });
    }

    private invalidateRewardFrameLoad(sprite: cc.Sprite): void {
        this.rewardFrameLoadVersions.set(sprite, (this.rewardFrameLoadVersions.get(sprite) || 0) + 1);
    }

    private releaseOwnedRewardSpriteFrame(sprite: cc.Sprite): void {
        const spriteFrame = this.ownedRewardSpriteFrames.get(sprite);
        if (!spriteFrame) {
            return;
        }
        this.ownedRewardSpriteFrames.delete(sprite);
        if (sprite.spriteFrame === spriteFrame) {
            (sprite as { spriteFrame: cc.SpriteFrame | null }).spriteFrame = null;
        }
        if (cc.isValid(spriteFrame)) {
            spriteFrame.decRef();
        }
    }

    private setNodeText(node: cc.Node | null | undefined, text: string): void {
        if (!node) {
            return;
        }

        const label = node.getComponent(cc.Label) || (node.getComponent('cc.LabelSDF') as cc.Label | null);
        if (label) {
            label.string = text;
        }
    }

    // update (dt) {}
}
