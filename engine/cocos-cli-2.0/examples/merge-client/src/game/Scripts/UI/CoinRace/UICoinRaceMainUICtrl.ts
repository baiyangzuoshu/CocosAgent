import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ArtPath } from '../../Config/ArtPath';
import { GuideType, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CoinRaceDataModel from '../../DataModel/CoinRaceDataModel';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import SDKAdapter from '../../SDKAdapter';
import type { TouchNodeWithListener, WinAniData, WinProgressData } from '../../Config/types';
import UICommonTimerUICtrl from '../Common/UICommonTimerUICtrl';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UIUtil, { type HiddenUIViewHandle } from '../Util/UIUtil';

interface JumpToData {
    node: cc.Node;
    pos: cc.Vec2;
    endCallback?: () => void;
    isLastPoint?: boolean;
}

export default class UICoinRaceMainUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CoinRaceDataModel>(ModelName.CoinRaceData) as CoinRaceDataModel;
    private roleNode!: cc.Node;
    private roleBgEffectNode!: cc.Node;
    private roles: Map<number, cc.Node> = new Map();
    private roads!: cc.Node[];
    private aniData!: WinAniData;
    private isPlayingJumpAni: boolean = false;
    private pendingProgressRefresh: boolean = false;
    private titleLabel!: cc.Label;
    private numLabel!: cc.Label;
    private landmarkNode!: cc.Node;
    private landLabel!: cc.Label;
    private round: number = -1;
    private offsetMap!: Map<number, cc.Vec2>;

    private roadRoleArr: cc.Node[][] = [];

    private boxNode!: cc.Node;
    public rewardNode!: cc.Node;
    private touchNode!: cc.Node;

    private callBack!: string;
    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private showingRewardRank: number = 0;
    private coinRaceClosing: boolean = false;
    private closeCallbacks: Array<() => void> = [];
    private hiddenHostView?: HiddenUIViewHandle;

    // private roleRoadOffset = new cc.Vec2(-4, 28.5);
    private roleRoadOffset = new cc.Vec2(0, 16);

    // 角色跳到宝箱位置的偏移
    private roleBoxOffset: cc.Vec2 = cc.v2(0, -66);

    private _isInit = false;
    private mainAsset!: MainAsset;

    private closeBtn!: cc.Node;
    private startBtn!: cc.Node;

    private roleBgEffectPrefab!: cc.Prefab;
    private roleBgEffectMap: Map<cc.Node, cc.Node> = new Map();
    private roleBgEffectOffset: cc.Vec2 = cc.v2(0, 66);

    private guideHost!: GuideCommonHost;
    private enterGameAfterGuideFinished = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.adaptRight();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.bindNodes();
        this.bindEvents();
    }

    private adaptRight() {
        const right = this.getChildByUrl('right');
        if (!right || !right.parent) return;

        // 节点当前在世界坐标中的包围盒
        const bounds = right.getBoundingBoxToWorld();

        // 屏幕右边界与节点右边缘的差值
        const offsetX = cc.visibleRect.right.x - bounds.xMax;

        // 移动节点的世界坐标，再转换回父节点坐标
        const worldPos = right.parent.convertToWorldSpaceAR(right.position);
        worldPos.x += offsetX;

        right.setPosition(right.parent.convertToNodeSpaceAR(worldPos));
    }

    // 播放入场动画
    private playEnterAnimation(): void {
        this.hideCharacterNodes();
        this.hideBubbleNode();

        this.playEnterAction(() => {
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true) || this.coinRaceClosing) {
                return;
            }

            this.hideHostView();
            this.guideHost.showGuide(() => {
                if (!cc.isValid(this.node) || this.coinRaceClosing) {
                    return;
                }

                if (this.enterGameAfterGuideFinished) {
                    this.enterGameAfterGuideFinished = false;
                    this.enterGame(true);
                    return;
                }

                this.playAnimation(() => {
                    this.playCharacterAnimation();
                });
            });
        });
    }

    // 播放入场动画结束
    private playEnterAnimationEnd(): void {
        if (this.model.canClaimReward()) {
            this.model.netWinReward();
        }

        if (!this.model.isStart) {
            this.hideRewards();
        }
    }

    private hideCharacterNodes(): void {
        const characterNode = this.getChildByUrl('right/characterNode');
        if (!characterNode) {
            return;
        }

        characterNode.active = false;
    }

    // 播放角色动画
    private playCharacterAnimation(): void {
        const characterNode = this.getChildByUrl('right/characterNode');
        if (!characterNode) {
            return;
        }

        // 从屏幕外水平移动到屏幕内位置
        const posX = characterNode.x;
        characterNode.x = posX + 200;
        characterNode.active = true;
        cc.tween(characterNode)
            .to(0.2, { x: posX })
            .call(() => {
                this.playBubbleAnimation();
            })
            .start();
    }

    private hideBubbleNode(): void {
        const bubbleNode = this.getChildByUrl('right/bubbleNode');
        if (!bubbleNode) {
            return;
        }

        bubbleNode.active = false;
    }

    // 播放气泡动画
    private playBubbleAnimation(): void {
        const bubbleNode = this.getChildByUrl('right/bubbleNode');
        if (!bubbleNode) {
            return;
        }

        bubbleNode.active = true;
        bubbleNode.scale = 0.1;
        cc.tween(bubbleNode)
            .to(0.2, { scale: 1 })
            .call(() => {
                this.playEnterAnimationEnd();
            })
            .start();
    }

    private async initRewardBubbleNode() {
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

    public async initData(data: { callBack?: string }) {
        this.callBack = data?.callBack ?? '';

        this.round = this.model.getCurrentRound();
        this.aniData = this.model.getLocalAniData(this.round);

        if (!this._isInit) {
            this._isInit = true;
            this.node.active = false;
            this.initOffsetMap();
            this.initRoadRoleArr();
            await this.initUI();
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
                return;
            }
            this.node.active = true;
        }

        void this.preloadResultResources();

        this.updateUI();

        if (this.model.isStart) {
            this.showRankRewards(1);
        }

        await this.guideHost.tryPrepareGuide({
            id: GuideType.CoinRace,
            subId: 1,
            showImmediately: false,
        });

        if (!cc.isValid(this, true) || !cc.isValid(this.node, true) || this.coinRaceClosing) {
            return;
        }

        this.playEnterAnimation();
    }

    private async preloadResultResources(): Promise<void> {
        const prefabPaths = [
            UIName.UICoinRaceResult,
            ArtPath['FX_tongyongguang'].path,
            ArtPath['FX_lxdyj_bxguang'].path,
            ArtPath['FX_sdjs_lqbx1'].path,
            ArtPath['FX_sdjs_lqbx2'].path,
            ArtPath['FX_sdjs_lqbx3'].path,
        ];

        await Promise.all(prefabPaths.map(path => this.mainAsset.registerPrefab(path)));
    }

    public initOffsetMap(): void {
        const offset = new cc.Vec2(33, 8);
        // const offset = new cc.Vec2(34, 13);

        this.offsetMap = new Map<number, cc.Vec2>();
        this.offsetMap.set(1, cc.v2(0, 0));
        this.offsetMap.set(2, cc.v2(offset.x, offset.y));
        this.offsetMap.set(3, cc.v2(-offset.x, offset.y));
        this.offsetMap.set(4, cc.v2(offset.x * 2, offset.y * 2));
        this.offsetMap.set(5, cc.v2(-offset.x * 2, offset.y * 2));
    }

    public getOffsetByCount(count: number): cc.Vec2 {
        return this.offsetMap.get(count) ?? cc.v2(0, 0);
    }

    public initRoadRoleArr(): void {
        this.roadRoleArr = [];
        for (let i = 0; i < this.roads.length; i++) {
            this.roadRoleArr[i] = [];
        }
    }

    public addRoadRole(roadIndex: number, role: cc.Node): void {
        const roadRoles = this.roadRoleArr[roadIndex];
        if (role === this.roles.get(this.model.myRoleId)) {
            roadRoles.unshift(role);
        } else {
            roadRoles.push(role);
        }
    }
    public delRoadRole(roadIndex: number, role: cc.Node): void {
        this.roadRoleArr[roadIndex] = this.roadRoleArr[roadIndex].filter(item => item !== role);
    }

    public getRoadRoleCount(roadIndex: number): number {
        return this.roadRoleArr[roadIndex].length;
    }

    public getRoadRoleIndex(role: cc.Node): number {
        for (let i = 0; i < this.roads.length; i++) {
            if (this.roadRoleArr[i].includes(role)) {
                return i;
            }
        }
        return -1;
    }

    private async initPrefab() {
        const roleBgEffectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_tongyongxzg'].path);
        if (roleBgEffectPrefab) {
            this.roleBgEffectPrefab = roleBgEffectPrefab;
        }
    }

    private async initUI() {
        await Promise.all([this.initPrefab(), this.initRewardBubbleNode(), this.initTimerNode()]);

        this.initRoleNodes();
        this.initBoxNode();
        this.refreshPlayedBoxNodes();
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

    private updateUI(): void {
        this.updateTitle();
        this.updateNum();
        this.updateLand();
    }

    private updateTitle(): void {
        if (!this.titleLabel) {
            return;
        }

        const cfg = this.model.getCoinBattleData(this.round);
        if (!cfg) {
            return;
        }

        this.titleLabel.string = cfg.round;
    }

    // 获取金币目标
    private getCoinTarget(): number {
        const cfg = this.model.getCoinBattleData(this.round);
        if (!cfg) {
            return 0;
        }
        return cfg.coins;
    }

    private updateNum(): void {
        if (!this.numLabel) {
            return;
        }

        this.numLabel.string = this.getCoinTarget().toString();
    }

    private updateLand(): void {
        if (!this.landLabel) {
            return;
        }

        this.landLabel.string = this.getCoinTarget().toString();
    }

    private bindNodes(): void {
        this.roleNode = this.getChildByUrl('root/roleNode');
        this.roleBgEffectNode = this.getChildByUrl('root/roleBgEffectNode');
        this.roads = this.getChildByUrl('root/roadNode').children;
        this.titleLabel = this.getChildByUrl('root/textNode/title').getComponent(cc.Label) as cc.Label;
        this.numLabel = this.getChildByUrl('right/bubbleNode/destNode/num').getComponent(cc.Label) as cc.Label;
        this.landmarkNode = this.getChildByUrl('root/landmarkNode');
        this.landLabel = this.getChildByUrl('root/landmarkNode/num').getComponent(cc.Label) as cc.Label;
        this.boxNode = this.getChildByUrl('root/boxNode');
        this.rewardNode = this.getChildByUrl('root/rewardNode');
        this.touchNode = this.getChildByUrl('root/touchNode');
        this.rewardBubbleNode = this.getChildByUrl('root/rewardBubbleNode');

        this.closeBtn = this.getChildByUrl('root/closeBtn');
        this.startBtn = this.getChildByUrl('root/startBtn');

        UIUtil.setNodesZIndex(
            new Map<number, cc.Node[]>([
                [2, [this.closeBtn, this.startBtn, this.boxNode]],
                [3, [this.roleBgEffectNode, this.landmarkNode]],
                [4, [this.roleNode]],
                [9, [this.rewardBubbleNode]],
                [100, [this.touchNode]],
            ]),
        );
    }

    private bindEvents(): void {
        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.model.activityId.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(UIEventName.UICoinRaceMain_closeForRewardResult, this.onCloseForRewardResult, this);
        this.addUIEventListener(UIEventName.UICoinRaceMain_localProgressUpdate, this.onLocalProgressUpdate, this);

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickTouch, this);
        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);
    }

    private hideRewards(): void {
        this.showingRewardRank = 0;
        if (this.rewardBubbleCtrl) {
            this.rewardBubbleCtrl.showRewards(false);
        }
    }

    private onClickTouch(): void {
        this.hideRewards();
    }

    private onActivityEnd(_activityId: number): void {
        this.closeUI();
    }

    private onCloseForRewardResult(): void {
        this.closeUI(() => {
            this.emitUI(UIEventName.UICoinRaceMain_closedForRewardResult);
        });
    }

    private onLocalProgressUpdate(): void {
        if (this.round !== this.model.getCurrentRound()) {
            return;
        }

        if (this.isPlayingJumpAni) {
            this.pendingProgressRefresh = true;
            return;
        }

        this.playAnimation();
    }

    // 播放动画结束
    public _playAnimationEnd(): void {
        this.isPlayingJumpAni = false;
        if (this.pendingProgressRefresh) {
            this.pendingProgressRefresh = false;
            this.playAnimation();
        }
    }

    // 播放动画
    private playAnimation(onComplete?: () => void): void {
        if (this.isPlayingJumpAni) {
            this.pendingProgressRefresh = true;
            return;
        }

        const newAniData = this.model.buildAniData();
        this.updateAllRoleRankByAniData(newAniData, false);

        const rankList = newAniData.progress.filter(Boolean);
        if (!rankList.length || !this.roads?.length) {
            this.aniData = newAniData;
            this.model.setLocalAniData(newAniData);
            onComplete?.();
            return;
        }

        const maxRoadIndex = this.roads.length - 1;

        // 单独复制一份“动画最终状态”
        const savedAniData: WinAniData = {
            round: newAniData.round,
            season: newAniData.season,
            progress: newAniData.progress.map(progress => ({
                ...progress,
            })),
        };

        const savedRankList = savedAniData.progress.filter(Boolean);
        for (let i = 0; i < savedRankList.length; i++) {
            const progress = savedRankList[i];
            const targetIndex = Math.max(0, Math.min(maxRoadIndex, progress.index));

            // 已到终点且之前没有播放过宝箱动画
            if (targetIndex === maxRoadIndex && !progress.boxRank) {
                progress.boxRank = i + 1;
            }
        }

        this.isPlayingJumpAni = true;

        // 动画开始时保存完整最终状态，包括宝箱名次
        this.model.setLocalAniData(savedAniData);

        type BoxAnimationTask = {
            finished: boolean;
        };

        const animationState = {
            roadFinished: false,
            boxTasks: [] as BoxAnimationTask[],
        };

        const finishAll = (): void => {
            this.aniData = newAniData;

            this.isPlayingJumpAni = false;
            if (this.pendingProgressRefresh) {
                this.pendingProgressRefresh = false;
                this.playAnimation(onComplete);
            } else {
                onComplete?.();
            }
        };

        const tryFinishAll = (): void => {
            if (!animationState.roadFinished || animationState.boxTasks.some(task => !task.finished)) {
                return;
            }
            finishAll();
        };

        type WavePending = {
            role: cc.Node;
            from: number;
            to: number;
            target: number;
            rank: number;
            progress: WinProgressData;
            willJumpBox: boolean;
            slotIndex?: number;
        };

        const runWave = (): void => {
            const pending: WavePending[] = [];
            for (let i = 0; i < rankList.length; i++) {
                const prog = rankList[i];
                if (!prog) {
                    continue;
                }
                const role = this.roles.get(prog.id);
                if (!role || !cc.isValid(role)) {
                    continue;
                }
                const targetIndex = Math.max(0, Math.min(maxRoadIndex, prog.index));
                const from = this.getRoadRoleIndex(role);
                if (from < 0 || from >= targetIndex) {
                    continue;
                }
                pending.push({
                    role,
                    from,
                    to: from + 1,
                    target: targetIndex,
                    rank: i + 1,
                    progress: prog,
                    willJumpBox: targetIndex === maxRoadIndex && !prog.boxRank,
                });
            }
            if (!pending.length) {
                animationState.roadFinished = true;
                tryFinishAll();
                return;
            }

            for (const p of pending) {
                this.delRoadRole(p.from, p.role);
            }

            // 起跳前预留目标格的完整排列，自己居中，其他角色保留原有相对顺序。
            for (const p of pending) {
                this.addRoadRole(p.to, p.role);
            }
            for (const p of pending) {
                p.slotIndex = this.roadRoleArr[p.to].indexOf(p.role) + 1;
            }
            this.updateAllRolePos(new Set(pending.map(p => p.role)));

            let waveDone = 0;
            for (const p of pending) {
                const slotIndex = p.slotIndex ?? 1;
                const rolePos = this.getRolePos(p.to);
                const offset = this.getOffsetByCount(slotIndex);
                p.role.zIndex = this.getRankZIndex(p.role, slotIndex);
                const targetPos = cc.v2(rolePos.x + offset.x, rolePos.y + offset.y);
                const isLastPoint = p.to >= p.target && !p.willJumpBox;
                this.jumpTo({
                    node: p.role,
                    pos: targetPos,
                    endCallback: () => {
                        if (p.to >= p.target && p.willJumpBox) {
                            this.delRoadRole(p.to, p.role);
                            const boxTask: BoxAnimationTask = { finished: false };
                            animationState.boxTasks.push(boxTask);
                            this.jumpRoleToBoxRankThenHideBox(p.role, p.rank, () => {
                                p.progress.boxRank = p.rank;
                                boxTask.finished = true;
                                tryFinishAll();
                            });
                        }
                        waveDone++;
                        if (waveDone >= pending.length) {
                            this.updateAllRolePos();
                            runWave();
                        }
                    },
                    isLastPoint,
                });
            }
        };

        runWave();
    }

    /** 终点赛道格 → 对应名次宝箱位置 → 宝箱消失 */
    private jumpRoleToBoxRankThenHideBox(role: cc.Node, rank: number, endCallback?: () => void): void {
        const box = this.boxNode?.getChildByName(rank.toString());
        if (!box || !cc.isValid(box) || !role.parent) {
            endCallback?.();
            return;
        }

        const originBoxY = box.y;
        const targetPos = this.getRoleBoxWorldPos(rank);
        if (!targetPos) {
            endCallback?.();
            return;
        }

        const localPos = role.parent.convertToNodeSpaceAR(targetPos);

        this.playBoxJumpAnimation(box, originBoxY);
        this.jumpTo({
            node: role,
            pos: cc.v2(localPos.x, localPos.y),
            endCallback: () => {
                this.playRoleBgEffect(role);
                endCallback?.();
            },
            isLastPoint: true,
        });
    }

    private playRoleBgEffect(role: cc.Node): void {
        if (
            !role ||
            !cc.isValid(role) ||
            !this.roleBgEffectPrefab ||
            !this.roleBgEffectNode ||
            !cc.isValid(this.roleBgEffectNode)
        ) {
            return;
        }

        if (!this.roleBgEffectPrefab) {
            return;
        }

        let effectNode = this.roleBgEffectMap.get(role);

        if (!effectNode || !cc.isValid(effectNode)) {
            effectNode = cc.instantiate(this.roleBgEffectPrefab);
            effectNode.parent = this.roleBgEffectNode;
            this.roleBgEffectMap.set(role, effectNode);
        }

        const effectPos = this.getRoleBgEffectPos(role);
        if (!effectPos) {
            return;
        }
        effectNode.setPosition(effectPos);

        const animation = effectNode.getComponent(cc.Animation);
        const clipName = ArtPath['FX_tongyongxzg'].clip;

        if (animation && animation.getAnimationState(clipName)) {
            animation.play(clipName);
        }
    }

    private moveRoleToBoxRank(role: cc.Node, rank: number): void {
        if (!role || !cc.isValid(role) || !role.parent) {
            return;
        }

        const worldPos = this.getRoleBoxWorldPos(rank);
        if (!worldPos) {
            return;
        }

        const localPos = role.parent.convertToNodeSpaceAR(worldPos);
        this.updateRolePosByNode(role, localPos);
    }

    private playBoxJumpAnimation(box: cc.Node, resetY: number): void {
        if (!box || !cc.isValid(box)) {
            return;
        }

        cc.Tween.stopAllByTarget(box);
        const posY = box.y;
        const resetScaleX = box.scaleX;
        const resetScaleY = box.scaleY;
        box.scaleX = 1;
        box.scaleY = 1;
        cc.tween(box)
            .to(0.22, { y: posY + 100 }, { easing: 'sineOut' })
            .to(0.15, { y: posY, scaleX: 0.1, scaleY: 0.1 }, { easing: 'sineIn' })
            .call(() => {
                box.active = false;
                box.scale = 1;
                box.y = resetY;
                box.scaleX = resetScaleX;
                box.scaleY = resetScaleY;
            })
            .start();
    }

    // 更新全部角色位置
    private updateAllRolePos(movingRoles?: ReadonlySet<cc.Node>): void {
        for (let i = 0; i < this.roadRoleArr.length; i++) {
            const roadRoleArr = this.roadRoleArr[i];
            if (!roadRoleArr) {
                continue;
            }

            const pos = this.getRolePos(i);
            for (let j = 0; j < roadRoleArr.length; j++) {
                const role = roadRoleArr[j];
                if (!role || movingRoles?.has(role)) {
                    continue;
                }
                const offset = this.getOffsetByCount(j + 1);
                this.updateRolePosByNode(role, cc.v2(pos.x + offset.x, pos.y + offset.y));
                role.zIndex = this.getRankZIndex(role, j + 1);
            }
        }
        this.refreshPlayedBoxNodes();
    }

    private getRoadPos(index: number): cc.Vec2 {
        const road = this.roads[index];
        if (!road) {
            return cc.v2(0, 0);
        }
        return new cc.Vec2(road.position.x, road.position.y);
    }

    private getRolePos(index: number): cc.Vec2 {
        const roadPos = this.getRoadPos(index);
        if (!this.roads[index]) {
            return roadPos;
        }
        return cc.v2(roadPos.x + this.roleRoadOffset.x, roadPos.y + this.roleRoadOffset.y);
    }

    private getRoleBoxWorldPos(rank: number): cc.Vec2 | null {
        const box = this.boxNode?.getChildByName(rank.toString());
        if (!box || !cc.isValid(box)) {
            return null;
        }

        // 偏移以宝箱自身坐标系为基准
        const worldPos = box.convertToWorldSpaceAR(this.roleBoxOffset);
        return worldPos;
    }

    private getRoleBgEffectPos(role: cc.Node): cc.Vec2 | null {
        if (!role || !cc.isValid(role) || !this.roleBgEffectNode || !cc.isValid(this.roleBgEffectNode)) {
            return null;
        }

        // roleBgEffectOffset 使用角色自身的局部坐标
        const worldPos = role.convertToWorldSpaceAR(this.roleBgEffectOffset);

        // 转换到特效容器坐标
        return this.roleBgEffectNode.convertToNodeSpaceAR(worldPos);
    }

    // 更新角色排名
    private updateRoleRankById(roleId: number, rank: number, changeZIndex: boolean = true): void {
        const role = this.roles.get(roleId);
        if (!role) {
            return;
        }
        this.updateRoleRankByNode(role, rank, changeZIndex);
    }

    private updateRoleRankByNode(role: cc.Node, rank: number, changeZIndex: boolean = true): void {
        if (!role) {
            return;
        }

        role.getChildByName('rank').getComponent(cc.Label).string = rank.toString();
        if (changeZIndex) {
            role.zIndex = this.getRankZIndex(role, rank);
        }
    }

    private updateAllRoleRankByAniData(aniData: WinAniData, changeZIndex: boolean = true): void {
        if (!aniData || !aniData.progress || aniData.progress.length === 0) {
            return;
        }

        for (let i = 0; i < aniData.progress.length; i++) {
            const progress = aniData.progress[i];
            if (!progress) {
                continue;
            }
            this.updateRoleRankById(progress.id, i + 1, changeZIndex);
        }
    }

    public getRankZIndex(role: cc.Node, rank: number): number {
        return role === this.roles.get(this.model.myRoleId) ? 5 : 5 - rank;
    }

    // 根据角色id绑定角色节点
    private initRoleNodes(): void {
        const roleChildren = this.roleNode.children;
        const roleNodeCount = roleChildren.length;
        if (!roleChildren || roleNodeCount === 0) {
            return;
        }
        const maxRoadIndex = this.roads.length - 1;

        // 隐藏全部Role节点
        const myRoleNode = this.roleNode.getChildByName('myRole');
        let otherRoleNodes: cc.Node[] = [];
        for (let i = 0; i < roleNodeCount; i++) {
            const role = roleChildren[i];
            if (!role) {
                continue;
            }
            role.active = false;
            if (role !== myRoleNode) {
                otherRoleNodes.push(role);
            }
        }

        let otherIdx = 0;
        for (let i = 0; i < this.aniData.progress.length; i++) {
            const progress = this.aniData.progress[i];
            if (!progress) {
                continue;
            }

            const roleId = progress.id;
            if (!roleId) {
                continue;
            }

            let role: cc.Node | null = null;
            if (roleId === this.model.myRoleId) {
                role = myRoleNode;
            } else {
                role = otherRoleNodes[otherIdx];
                otherIdx++;
            }

            if (!role) {
                continue;
            }

            role.active = true;
            this.roles.set(roleId, role);

            // 设置位置到对应的路点
            const roadIndex = Math.max(0, Math.min(maxRoadIndex, progress.index));

            this.addRoadRole(roadIndex, role);

            // 更新排名
            this.updateRoleRankById(roleId, i + 1, false);

            this.updateRoleAvatar(roleId, role);
        }

        this.updateAllRolePos();
    }

    private async updateRoleAvatar(roleId: number, role: cc.Node): Promise<void> {
        const mask = role.getChildByName('mask');
        const icon = mask?.getChildByName('icon');
        const sprite = icon?.getComponent(cc.Sprite);
        if (!mask || !sprite) {
            return;
        }

        UIUtil.fitSpriteFrameCover(sprite, mask);

        if (SDKAdapter.getInstance().isWebGame()) {
            return;
        }

        const avatarImage = this.model.getAvatarImageUrl(roleId);
        if (!avatarImage) {
            return;
        }

        const url = util.processUrl(avatarImage);
        const texture = await LoadRemoteManager.getInstance().loadImageAsync(url);
        if (!texture || !cc.isValid(this, true) || !cc.isValid(this.node, true) || !cc.isValid(role, true)) {
            return;
        }

        if (this.roles.get(roleId) !== role) {
            return;
        }

        const currentAvatarImage = this.model.getAvatarImageUrl(roleId);
        if (!currentAvatarImage || util.processUrl(currentAvatarImage) !== url) {
            return;
        }

        const spriteFrame = new cc.SpriteFrame(texture);
        sprite.spriteFrame = spriteFrame;
        UIUtil.fitSpriteFrameCover(sprite, mask);
    }

    public initBoxNode(): void {
        if (!this.boxNode) {
            return;
        }

        for (let i = 0; i < this.boxNode.children.length; i++) {
            const box = this.boxNode.children[i];
            if (!box) {
                continue;
            }

            box.on('click', this.onClickBox, this);
        }
    }

    private refreshPlayedBoxNodes(): void {
        if (!this.boxNode || !this.roads?.length || !this.aniData?.progress) {
            return;
        }

        for (let i = 0; i < this.aniData.progress.length; i++) {
            const progress = this.aniData.progress[i];
            if (!progress) {
                continue;
            }

            if (!progress.boxRank) {
                continue;
            }

            const role = this.roles.get(progress.id);
            if (role) {
                this.moveRoleToBoxRank(role, progress.boxRank);
            }

            const box = this.boxNode.getChildByName(progress.boxRank.toString());
            if (box) {
                box.active = false;
            }
        }
    }

    private onClickBox(eventOrButton: cc.Event.EventCustom | cc.Button): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        const target = ((eventOrButton as cc.Button).node ||
            (eventOrButton as cc.Event.EventCustom).currentTarget) as cc.Node;
        if (!target) {
            return;
        }

        this.showRankRewards(parseInt(target.name, 10));
    }

    private showRankRewards(rank: number): void {
        if (this.showingRewardRank === rank) {
            return;
        }

        const box = this.boxNode?.getChildByName(rank.toString());
        if (!box || !cc.isValid(box)) {
            return;
        }

        const rewards = this.model.getRankReward(this.round, rank);
        if (rewards.length > 0) {
            // 获取宝箱坐标
            const worldPos = box.convertToWorldSpaceAR(cc.v2(0, -40));
            if (this.rewardBubbleCtrl) {
                this.showingRewardRank = rank;
                this.rewardBubbleCtrl.showRewards(true, rewards, worldPos);
            }
        }
    }

    private updateRolePosByNode(role: cc.Node, pos: cc.Vec2): void {
        if (!role) {
            return;
        }
        role.position = cc.v3(pos.x, pos.y, 0);
    }

    // 跳跃
    private jumpTo(data: JumpToData): void {
        const { node, pos, endCallback, isLastPoint = true } = data;
        if (!node || !cc.isValid(node) || !pos) {
            endCallback?.();
            return;
        }

        const landScaleX = isLastPoint ? 1 : 1.2;
        const landScaleY = isLastPoint ? 1 : 0.8;
        node.scaleX = 1;
        node.scaleY = 1;

        const startX = node.x;
        const startY = node.y;
        if (Math.abs(startX - pos.x) <= 0.1 && Math.abs(startY - pos.y) <= 0.1) {
            node.setPosition(pos);
            node.scaleX = landScaleX;
            node.scaleY = landScaleY;
            endCallback?.();
            return;
        }

        // 避免多次点击叠加 tween 导致轨迹和回调错乱
        cc.Tween.stopAllByTarget(node);

        // const dx = startX - pos.x;
        // const dy = startY - pos.y;
        // const distance = Math.sqrt(dx * dx + dy * dy);
        // const duration = Math.min(0.8, Math.max(0.35, distance / 600));
        // const jumpHeight = Math.min(220, Math.max(120, distance * 0.35));

        const jumpHeight = 180;
        const duration = 0.7;

        const midX = (startX + pos.x) * 0.5;
        const topY = Math.max(startY, pos.y) + jumpHeight;
        const cp1 = cc.v2(midX, topY);
        const cp2 = cc.v2(midX, topY);

        cc.tween(node)
            .to(duration * 0.5, { scaleX: 0.9, scaleY: 1.1 })
            .to(duration * 0.5, { scaleX: landScaleX, scaleY: landScaleY })
            .start();

        cc.tween(node)
            .bezierTo(duration, cp1, cp2, pos)
            .call(() => {
                SoundManager.Instance.PlaySound(SoundID.build);
                endCallback?.();
            })
            .start();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICoinRaceMain, this.guideHost.hasGuide())) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.model.canClaimReward()) {
            this.model.netWinReward();
        } else {
            this.closeUI(() => this.finishPopupFlow());
        }
    }

    private onClickStart(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.model.canClaimReward()) {
            this.model.netWinReward();
            return;
        }

        if (this.guideHost.hasGuide(GuideType.CoinRace)) {
            this.enterGameAfterGuideFinished = true;
            return;
        }

        this.enterGame();
    }

    private enterGame(waitForGameGuide = false): void {
        if (this.coinRaceClosing) {
            return;
        }

        const guideModel = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);
        if (waitForGameGuide && guideModel?.markPopupSleepGuide(GuideType.CoinRace)) {
            UIManager.Instance.startPopSleep();
        }
        this.closeUI(() =>
            this.emitUI(UIControllerName.UIController_uiGame, {
                openCallback: this.callBack,
                autoPlayOpenAnimation: false,
            }),
        );
    }

    public closeUI(onClosed?: () => void): void {
        if (onClosed) {
            this.closeCallbacks.push(onClosed);
        }

        if (this.coinRaceClosing) {
            return;
        }

        this.coinRaceClosing = true;
        this.restoreHostView();
        if (!cc.isValid(this.node)) {
            this.flushCloseCallbacks();
            return;
        }

        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UICoinRaceMain);
            this.model.isStart = false;
            this.flushCloseCallbacks();
        });
    }

    private hideHostView(): void {
        if (this.coinRaceClosing || this.hiddenHostView) {
            return;
        }

        this.hiddenHostView = UIUtil.HideUIView(UIName.UIGame) || UIUtil.HideUIView(UIName.UIMain);
    }

    private restoreHostView(): void {
        const hiddenHostView = this.hiddenHostView;
        this.hiddenHostView = undefined;
        UIUtil.RestoreUIView(hiddenHostView);
    }

    private flushCloseCallbacks(): void {
        const callbacks = this.closeCallbacks.splice(0, this.closeCallbacks.length);
        callbacks.forEach(callback => callback());
    }

    private finishPopupFlow(): void {
        if (this.callBack) {
            this.emitUI(this.callBack);
        }
    }

    protected onDestroy(): void {
        this.restoreHostView();
        super.onDestroy();
    }
}
