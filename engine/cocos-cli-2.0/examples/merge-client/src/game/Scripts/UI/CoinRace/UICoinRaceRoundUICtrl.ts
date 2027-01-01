import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type CoinRaceDataModel from '../../DataModel/CoinRaceDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import SDKAdapter from '../../SDKAdapter';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIUtil from '../Util/UIUtil';
import UICoinRaceBoxNodeUICtrl from './UICoinRaceBoxNodeUICtrl';
import UICoinRaceRoadNodeUICtrl, { CoinRaceRoadNodeStyle } from './UICoinRaceRoadNodeUICtrl';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';

export default class UICoinRaceRoundUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData) as CoinRaceDataModel;
    private dataModel = DataManager.getInstance().getModel<ActivityDataModel>(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private roadWorldPosMap: Map<number, cc.Vec2> = new Map();
    private roadCtrls: Map<number, UICoinRaceRoadNodeUICtrl> = new Map();
    private boxCtrls: Map<number, UICoinRaceBoxNodeUICtrl> = new Map();
    private spriteFrames: { [key: string]: cc.SpriteFrame } = {};
    private startBtn!: cc.Node;
    private startLabel!: cc.Label;
    private isJumping: boolean = false;
    private callBack!: string;

    private currentRound: number = 0;
    private isJump: boolean = false;
    private roleNode!: cc.Node;
    private roleIcon!: cc.Node;
    private roadNode!: cc.Node;
    private titleLabel!: cc.Label;
    private descLabel!: cc.Label;

    private readonly boxOffset = cc.v2(2, 30.5);
    private boxRoot!: cc.Node;

    private roleRoadOffset = new cc.Vec2(0, 6);

    private _isInit = false;
    private isClosing: boolean = false;

    private mainAsset!: MainAsset;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.addComponent(MainAsset);

        this.bindNodes();
        this.bindEvents();
    }

    private bindNodes(): void {
        this.roleNode = this.getChildByUrl('root/mapNode/roleNode');
        this.roleIcon = this.getChildByUrl('root/mapNode/roleNode/mask/icon');
        this.roadNode = this.getChildByUrl('root/mapNode/roadNode');
        this.boxRoot = this.getChildByUrl('root/mapNode/boxRoot');
        this.startBtn = this.getChildByUrl('root/startBtn');
        this.startLabel = this.getChildByUrl('root/startBtn/title').getComponent(cc.Label) as cc.Label;
        this.titleLabel = this.getChildByUrl('root/textNode/title').getComponent(cc.Label) as cc.Label;
        this.descLabel = this.getChildByUrl('root/textNode/desc').getComponent(cc.Label) as cc.Label;

        const textureNode = this.getChildByUrl('root/texture');
        if (textureNode) {
            textureNode.children.forEach(child => {
                const spriteFrame = child.getComponent(cc.Sprite)?.spriteFrame;
                if (spriteFrame) {
                    this.spriteFrames[child.name] = spriteFrame;
                }
            });
        }
    }

    private bindEvents(): void {
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.UICoinRaceMain_getWinStartSuccess, this.onGetWinStartSuccess, this);
        this.addUIEventListener(UIEventName.UICoinRaceRound_extraRewardEnd, this.onExtraRewardEnd, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.model.activityId.toString(),
            this.onActivityEnd,
            this,
        );
    }

    private updateUI(): void {
        this.updateTitle();
        this.updateDesc();
        this.updateStartBtn();
        this.updateAvatar();
        this.updateStartBtnLabel();
    }

    private onActivityEnd(_activityId: number): void {
        if (this.model.playEndedAnimation) {
            return;
        }

        this.closeUI();
    }

    public async initData(data: { round: number; isJump?: boolean; callBack?: string }) {
        this.currentRound = Math.max(0, data?.round ?? 0);
        this.isJump = data?.isJump ?? false;
        this.callBack = data?.callBack ?? '';

        if (this.currentRound <= 0) {
            this.isJump = false;
        }

        if (!this._isInit) {
            this.node.active = false;
            await this.initUI();
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
                return;
            }
            this._isInit = true;
            this.node.active = true;
        }

        if (this.model.isMaxRound(this.currentRound)) {
            void this.preloadEndedResources();
        }

        this.isJumping = this.isJump;
        this.updateUI();
        this.playEnterAction(() => {
            if (this.isClosing) {
                return;
            }

            if (this.isJump) {
                this.playJumpAnimation();
            }
        });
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

    private async initUI() {
        this.initRoad();
        this.initRole();
        await Promise.all([this.initTimerNode(), this.initRoadNodes()]);
    }

    private async preloadEndedResources(): Promise<void> {
        try {
            await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
                PlistConfig.activityIcons.name,
            );
        } catch {
            // 正式打开 Ended 时保留原加载路径和重试能力。
        }
    }

    public async updateAvatar(): Promise<void> {
        const roleIcon = this.roleIcon;
        if (!roleIcon || !cc.isValid(roleIcon, true)) {
            return;
        }

        const mask = roleIcon.parent;
        const sprite = roleIcon.getComponent(cc.Sprite);
        if (!mask || !sprite) {
            return;
        }

        UIUtil.fitSpriteFrameCover(sprite, mask);

        if (this.isClosing || SDKAdapter.getInstance().isWebGame()) {
            return;
        }

        const avatarImage = this.model.getMyAvatarImageUrl();
        if (!avatarImage) {
            return;
        }

        const url = util.processUrl(avatarImage);
        const texture = await LoadRemoteManager.getInstance().loadImageAsync(url);
        if (
            !texture ||
            this.isClosing ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            this.roleIcon !== roleIcon ||
            !cc.isValid(roleIcon, true)
        ) {
            return;
        }

        const currentAvatarImage = this.model.getMyAvatarImageUrl();
        if (!currentAvatarImage || util.processUrl(currentAvatarImage) !== url) {
            return;
        }

        let spriteFrame = sprite.spriteFrame;
        if (!spriteFrame || spriteFrame.getTexture() !== texture) {
            spriteFrame = new cc.SpriteFrame(texture);
            sprite.spriteFrame = spriteFrame;
        }
        UIUtil.fitSpriteFrameCover(sprite, mask);
    }

    private playJumpAnimation(): void {
        if (!this.roleNode || !cc.isValid(this.roleNode)) {
            return;
        }

        this.isJumping = true;
        this.updateUI();

        this.jumpTo(this.roleNode, this.getRolePos(this.currentRound), () => {
            const roadCtrl = this.roadCtrls.get(this.currentRound);
            const boxCtrl = this.boxCtrls.get(this.currentRound);
            const finish = () => {
                this.isJumping = false;
                this.updateUI();

                const reward = this.model.getClaimExtraReward();
                if (reward.length > 0) {
                    this.emitUI(UIControllerName.UIController_UICommonReward, {
                        rewards: reward,
                        callback: UIEventName.UICoinRaceRound_extraRewardEnd,
                    });
                } else {
                    this.onExtraRewardEnd();
                }
            };

            if (!roadCtrl) {
                finish();
                return;
            }

            roadCtrl.playJumpAnimation(0, () => {
                this.playRoadBoxOpenAnimation(boxCtrl, finish);
            });
        });
    }

    private onExtraRewardEnd(): void {
        if (this.isClosing) {
            return;
        }

        if (this.model.isMaxRound(this.currentRound)) {
            this.closeUI(() => {
                this.emitUI(UIEventName.UICoinRaceRound_finalPresentationEnd);
            });
            return;
        }

        if (!this.model.isOpen()) {
            this.closeUI();
        }
    }

    private playRoadBoxOpenAnimation(boxCtrl: UICoinRaceBoxNodeUICtrl | undefined, onFinished: () => void): void {
        if (!boxCtrl || !boxCtrl.node || !cc.isValid(boxCtrl.node)) {
            onFinished();
            return;
        }

        const boxNode = boxCtrl.node;
        const roleParent = this.roleNode?.parent;
        const originalParent = boxNode.parent;
        if (!roleParent || !cc.isValid(roleParent) || !originalParent || !cc.isValid(originalParent)) {
            onFinished();
            return;
        }

        const originalPosition = boxNode.position.clone();
        const originalSiblingIndex = boxNode.getSiblingIndex();
        const worldPosition = boxNode.convertToWorldSpaceAR(cc.v2(0, 0));

        boxNode.parent = roleParent;
        boxNode.setPosition(roleParent.convertToNodeSpaceAR(worldPosition));
        boxNode.setSiblingIndex(Math.min(this.roleNode.getSiblingIndex() + 1, roleParent.childrenCount - 1));

        let isFinished = false;
        const restoreBoxLayer = () => {
            if (isFinished) {
                return;
            }

            isFinished = true;
            if (cc.isValid(boxNode) && cc.isValid(originalParent)) {
                boxNode.parent = originalParent;
                boxNode.setPosition(originalPosition);
                boxNode.setSiblingIndex(Math.min(originalSiblingIndex, originalParent.childrenCount - 1));
            }

            onFinished();
        };

        boxCtrl.playOpenAnimation(0.3, restoreBoxLayer);
    }

    private initRole(): void {
        let index = this.currentRound;
        if (this.isJump) {
            index -= 1;
        }

        index = Math.max(0, index);

        const pos = this.getRolePos(index);
        this.initRolePos(pos);
    }

    private initRoad(): void {
        const roadChildren = this.roadNode.children
            .filter(child => child.name.indexOf('point_') === 0)
            .sort((a, b) => Number(a.name.replace('point_', '')) - Number(b.name.replace('point_', '')));
        const roadNodeCount = roadChildren.length;
        if (!roadChildren || roadNodeCount === 0) {
            return;
        }

        this.roadWorldPosMap.clear();
        roadChildren.forEach(road => {
            const roadId = Number(road.name.replace('point_', ''));
            if (roadId > 0) {
                this.roadWorldPosMap.set(roadId, road.convertToWorldSpaceAR(cc.v2(0, 0)));
            }
        });
    }

    private async initRoadNodes(): Promise<void> {
        const [roadPrefab, boxPrefab] = await Promise.all([
            this.mainAsset.getPrefab(UIName.UICoinRaceRoadNode),
            this.mainAsset.getPrefab(UIName.UICoinRaceBoxNode),
        ]);
        if (!roadPrefab) {
            return;
        }

        if (!this.roadNode || !cc.isValid(this.roadNode) || !this.boxRoot || !cc.isValid(this.boxRoot)) {
            return;
        }

        const tbCoinBattle = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCoinBattle();
        if (!tbCoinBattle || tbCoinBattle.size === 0) {
            return;
        }

        this.roadCtrls.forEach(roadCtrl => {
            if (roadCtrl?.node && cc.isValid(roadCtrl.node)) {
                roadCtrl.node.destroy();
            }
        });
        this.roadCtrls.clear();
        this.boxCtrls.forEach(boxCtrl => {
            if (boxCtrl?.node && cc.isValid(boxCtrl.node)) {
                boxCtrl.node.destroy();
            }
        });
        this.boxCtrls.clear();

        const battleList = Array.from(tbCoinBattle.values()).sort((a, b) => a.id - b.id);
        const openedRound = this.isJump ? Math.max(0, this.currentRound - 1) : this.currentRound;
        let boxId = 0;

        battleList.forEach(battleData => {
            // point_1 是起点，关卡 id 从 point_2 开始对应。
            const roadWorldPos = this.roadWorldPosMap.get(battleData.id + 1);
            if (!roadWorldPos) {
                return;
            }

            const node = cc.instantiate(roadPrefab);
            if (!node) {
                return;
            }

            node.parent = this.roadNode;
            node.setPosition(this.roadNode.convertToNodeSpaceAR(roadWorldPos));

            const hasExtraReward = battleData.extra_reward.length > 0;
            if (hasExtraReward) {
                boxId++;

                if (boxPrefab) {
                    const boxNode = cc.instantiate(boxPrefab);
                    if (boxNode) {
                        const boxWorldPosition = node.convertToWorldSpaceAR(this.boxOffset);
                        boxNode.name = `boxNode_${battleData.id}`;
                        boxNode.parent = this.boxRoot;
                        boxNode.setPosition(this.boxRoot.convertToNodeSpaceAR(boxWorldPosition));

                        const boxCtrl =
                            boxNode.getComponent(UICoinRaceBoxNodeUICtrl) ||
                            boxNode.addComponent(UICoinRaceBoxNodeUICtrl);
                        if (boxCtrl) {
                            boxCtrl.initData({
                                boxId,
                                isOpened: battleData.id <= openedRound,
                                spriteFrames: this.spriteFrames,
                            });
                            this.boxCtrls.set(battleData.id, boxCtrl);
                        }
                    }
                }
            }

            const ctrl = node.getComponent(UICoinRaceRoadNodeUICtrl) || node.addComponent(UICoinRaceRoadNodeUICtrl);
            if (ctrl) {
                ctrl.initData({
                    style: hasExtraReward ? CoinRaceRoadNodeStyle.Style1 : CoinRaceRoadNodeStyle.Style2,
                    isSelected: battleData.id <= openedRound,
                    spriteFrames: this.spriteFrames,
                });

                this.roadCtrls.set(battleData.id, ctrl);
            }
        });
    }

    private onGetWinStartSuccess(): void {
        if (this.isClosing) {
            return;
        }

        this.emitUI(UIControllerName.UIController_UICoinRaceMain, { callBack: this.callBack });
        this.closeUI();
    }

    private getRoadPos(index: number): cc.Vec2 {
        const roadWorldPos = this.roadWorldPosMap.get(index + 1);
        const roleParent = this.roleNode?.parent;
        if (!roadWorldPos || !roleParent || !cc.isValid(roleParent)) {
            return cc.v2(0, 0);
        }
        return roleParent.convertToNodeSpaceAR(roadWorldPos);
    }

    private getRolePos(index: number): cc.Vec2 {
        const roadPos = this.getRoadPos(index);
        return cc.v2(roadPos.x + this.roleRoadOffset.x, roadPos.y + this.roleRoadOffset.y);
    }

    private initRolePos(pos: cc.Vec2): void {
        if (!this.roleNode || !cc.isValid(this.roleNode)) {
            return;
        }
        this.roleNode.setPosition(pos);
    }

    private updateStartBtnLabel(): void {
        if (!this.startLabel || !cc.isValid(this.startLabel)) {
            return;
        }

        // 根据轮次显示不同的按钮标题
        if (this.currentRound === 0) {
            this.startLabel.string = '开 始';
        } else if (this.model.isMaxRound(this.currentRound)) {
            this.startLabel.string = '结 束';
        } else {
            this.startLabel.string = '下一轮';
        }
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const activityData = this.dataModel.getActivityData(ActivityType.CoinRace);
        if (!activityData) {
            return;
        }

        this.titleLabel.string = activityData.name;
    }

    private updateDesc(): void {
        if (!this.descLabel || !cc.isValid(this.descLabel)) {
            return;
        }

        const activityData = this.dataModel.getActivityData(ActivityType.CoinRace);
        if (!activityData) {
            return;
        }

        this.descLabel.string = activityData.desc || '';
    }

    private updateStartBtn(): void {
        if (!this.startBtn || !cc.isValid(this.startBtn)) {
            return;
        }

        this.startBtn.active = !this.isJumping;
    }

    private jumpTo(node: cc.Node, pos: cc.Vec2, endCallback?: () => void): void {
        if (!node || !cc.isValid(node) || !pos) {
            endCallback?.();
            return;
        }

        const startX = node.x;
        const startY = node.y;
        if (Math.abs(startX - pos.x) <= 0.1 && Math.abs(startY - pos.y) <= 0.1) {
            node.setPosition(pos);
            endCallback?.();
            return;
        }

        cc.Tween.stopAllByTarget(node);
        const jumpHeight = 180;
        const duration = 0.5;
        const midX = (startX + pos.x) * 0.5;
        const topY = Math.max(startY, pos.y) + jumpHeight;
        const cp1 = cc.v2(midX, topY);
        const cp2 = cc.v2(midX, topY);

        cc.tween(node)
            .to(duration * 0.5, { scaleX: 0.8, scaleY: 1.2 })
            .to(duration * 0.5, { scaleX: 1, scaleY: 1 })
            .start();

        cc.tween(node)
            .bezierTo(duration, cp1, cp2, pos)
            .call(() => {
                SoundManager.Instance.PlaySound(SoundID.build);
                endCallback?.();
            })
            .start();
    }

    private onClickStart(): void {
        if (this.isClosing || this.isJumping) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.model.isMaxRound(this.currentRound)) {
            this.closeUI(() => {
                // 重新拉取活动信息
                this.emitUI(UIEventName.UIActivity_getActivityData);
            });
            return;
        }
        this.model.netWinStart();
    }

    protected onDestroy(): void {
        super.onDestroy();
        cc.Tween.stopAllByTarget(this.roleNode);
    }

    public closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.isJumping = false;
        cc.Tween.stopAllByTarget(this.roleNode);

        const finishClose = () => {
            UIManager.Instance.DestroyUIView(UIName.UICoinRaceRound);
            onClosed?.();
            this.model.playEndedAnimation = false;
        };

        this.playCloseScaleAction(finishClose);
    }
}
