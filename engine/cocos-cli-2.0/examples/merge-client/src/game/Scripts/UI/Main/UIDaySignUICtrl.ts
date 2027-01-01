import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, BundleName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type SignDataModel from '../../DataModel/SignDataModel';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import { type CommonRewardFlyItemData } from '../../Config/types';
import { ArtPath } from '../../Config/ArtPath';
import UIUtil from '../Util/UIUtil';

export default class UIDaySignUICtrl extends UIPop {
    signModel = DataManager.getInstance().getModel(ModelName.SignData) as SignDataModel;
    private infoTaskOffset = cc.v2(0, 0);
    private infoBgDefaultWidth = 200;
    private infoItemDefaultPos: cc.Vec2[] = [];
    private readonly infoBgSingleWidth = 100;
    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private fxSk1Prefab: cc.Prefab | null = null;
    private fxSk2Prefab: cc.Prefab | null = null;
    private fxGqxPrefab: cc.Prefab | null = null;
    private fxGqdPrefab: cc.Prefab | null = null;
    private readonly taskFxArtPaths = [
        ArtPath['FX_mrqd_lihe1'],
        ArtPath['FX_mrqd_lihe2'],
        ArtPath['FX_mrqd_lihe3'],
        ArtPath['FX_mrqd_lihe4'],
    ];
    private taskFxPrefabs: Array<cc.Prefab | null> = [null, null, null, null];
    private currentAutoClaim: { id: number; day?: number; flyItems: CommonRewardFlyItemData[] } | null = null;
    private autoClaimRewardFlyItems: CommonRewardFlyItemData[] = [];
    private autoClaimAnimations: Array<{ id: number; day?: number }> = [];
    private checkTaskRewardAfterDailyFly = false;
    private autoTaskRewardClaiming = false;
    private autoTaskRewardItems: Array<{ id: number; num: number }> = [];
    private closeOnDailyClaimFailure = false;
    private taskRewardPresentationPending = false;
    private rewardInfoVisible = false;

    public static async preloadResources(): Promise<void> {
        const fxPaths = [
            ArtPath['FX_mrjl_sk1'].path,
            ArtPath['FX_mrjl_sk2'].path,
            ArtPath['FX_mrjl_gqx'].path,
            ArtPath['FX_mrjl_gqd'].path,
            ArtPath['FX_mrqd_lihe1'].path,
            ArtPath['FX_mrqd_lihe2'].path,
            ArtPath['FX_mrqd_lihe3'].path,
            ArtPath['FX_mrqd_lihe4'].path,
        ];
        await Promise.all([
            ...fxPaths.map(path => ResManager.Instance.IE_GetAsset(BundleName.BundleMain, path, cc.Prefab)),
            ResManager.Instance.IE_GetAsset(BundleName.BundleMain, UIName.UIRewardBubble, cc.Prefab),
        ]);
    }

    async onLoad() {
        super.onLoad();
        this.node.active = false;
        await UIDaySignUICtrl.preloadResources();
        this.node.active = true;
        this.init(UIName.UIDaySign);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/task/1', this.signTaskReward1, this);
        this.AddButtonListener('bg/task/2', this.signTaskReward2, this);
        this.AddButtonListener('bg/task/3', this.signTaskReward3, this);
        this.AddButtonListener('bg/task/4', this.signTaskReward4, this);
        for (let i = 1; i <= 7; i++) {
            this.AddButtonListener(`bg/items/${i}`, () => this.onDayItemClick(i), this);
        }
        const infoNode = this.getChildByUrl('bg/info');
        infoNode.active = false;
        this.node.on(cc.Node.EventType.TOUCH_END, this.onInfoOutsideClick, this, true);
        this.infoTaskOffset = this.getInfoTaskOffset(1);
        this.cacheInfoLayout();

        this.addUIEventListener(UIEventName.UIDaySignUICtrl_refreshUI, this.refreshUI, this);
        this.addUIEventListener(UIEventName.UIDaySignUICtrl_rewardSuccess, this.onAutoClaimSuccess, this);
        this.addUIEventListener(UIEventName.UIDaySignUICtrl_taskRewardSuccess, this.onAutoClaimSuccess, this);
        this.addUIEventListener(UIEventName.UIDaySignUICtrl_rewardFailed, this.onAutoClaimFailed, this);
        this.addUIEventListener(UIEventName.UIDaySignUICtrl_dailyRewardFlyEnd, this.onDailyRewardFlyEnd, this);
        this.addUIEventListener(
            UIEventName.UIDaySignUICtrl_taskRewardPresentationFinished,
            this.onTaskRewardPresentationFinished,
            this,
        );
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.onUIViewOpened, this);
        this.setLoadingContentVisible(false);
        this.getChildByUrl('bg/items').active = false;
    }

    protected async start(): Promise<void> {
        await this.loadDayFxPrefabs();
        this.refreshUI();
        await this.initRewardBubbleNode();
        this.setLoadingContentVisible(true);
        this.getChildByUrl('bg/items').active = true;
        this.scheduleOnce(() => this.emitUI(UIEventName.UIDaySign_Loaded), 0.5);
    }

    private setLoadingContentVisible(active: boolean): void {
        const taskNode = this.getChildByUrl('bg/task');
        const signNode = this.getChildByUrl('bg/mrqd');
        if (taskNode) {
            taskNode.active = active;
        }
        if (signNode) {
            signNode.active = active;
        }
    }

    private async loadDayFxPrefabs(): Promise<void> {
        await this.registerPrefabs([
            ArtPath['FX_mrjl_sk1'].path,
            ArtPath['FX_mrjl_sk2'].path,
            ArtPath['FX_mrjl_gqx'].path,
            ArtPath['FX_mrjl_gqd'].path,
            ...this.taskFxArtPaths.map(artPath => artPath.path),
        ]);
        this.fxSk1Prefab = this.getPrefab(ArtPath['FX_mrjl_sk1'].path);
        this.fxSk2Prefab = this.getPrefab(ArtPath['FX_mrjl_sk2'].path);
        this.fxGqxPrefab = this.getPrefab(ArtPath['FX_mrjl_gqx'].path);
        this.fxGqdPrefab = this.getPrefab(ArtPath['FX_mrjl_gqd'].path);
        this.taskFxPrefabs = this.taskFxArtPaths.map(artPath => this.getPrefab(artPath.path));
    }

    private clearDayFxPrefabs(): void {
        this.fxSk1Prefab = null;
        this.fxSk2Prefab = null;
        this.fxGqxPrefab = null;
        this.fxGqdPrefab = null;
        this.taskFxPrefabs = [null, null, null, null];
    }

    private async initRewardBubbleNode() {
        this.rewardBubbleNode = this.getChildByUrl('bg');
        const bundleName = BundleName.BundleMain;
        const prefab = (await ResManager.Instance.IE_GetAsset(
            bundleName,
            UIName.UIRewardBubble,
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) {
            console.error('cannot find prefab:', UIName.UIRewardBubble);
            return null;
        }
        const node = cc.instantiate(prefab);
        this.rewardBubbleNode.addChild(node);
        if (node) {
            const ctrl = node.addComponent(UIRewardBubbleUICtrl);
            if (ctrl) {
                ctrl.showRewards(false);
                this.rewardBubbleCtrl = ctrl;
            }
        }
    }

    refreshUI() {
        this.getChildByUrl('bg/mrqd/mrqd_01/day').getComponent(cc.Label).string = `${this.signModel.getCount()}`;
        this.getChildByUrl('bg/mrqd/mrqd_11').getComponent(cc.Sprite).fillRange =
            this.signModel.getCount() / this.signModel.getTotalDay();
        for (let i = 1; i < 8; i++) {
            const itemSp = this.getChildByUrl(`bg/items/${i}/sp`);
            const itemNum = this.getChildByUrl(`bg/items/${i}/num`);
            const itemComplete = this.getChildByUrl(`bg/items/${i}/complete`);
            const itemMask = this.getChildByUrl(`bg/items/${i}/mask`);
            const d = this.signModel.getDaliyDataById(i);
            itemNum.getComponent(cc.Label).string = `×${d.reward[0].num}`;
            itemComplete.active = d.tag === 1;
            itemMask.active = d.tag === 0;
            if (itemMask.active) {
                this.mountDayFx(itemMask, i);
                // 当日可领取的挂载光圈特效
                if (i === this.signModel.getRoundCount() + 1 && this.signModel.getDailyTag() === 0) {
                    this.mountGqxFx(itemMask, i);
                }
            }
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${d.reward[0].id}`,
            );
            if (!sf) continue;
            itemSp.getComponent(cc.Sprite).spriteFrame = sf;
        }

        for (let i = 1; i < 5; i++) {
            const itemComplete = this.getChildByUrl(`bg/task/${i}/complete`);
            const itemSp = this.getChildByUrl(`bg/task/${i}/sp`);
            const d = this.signModel.getDaliyTaskById(i);
            itemComplete.active = d.tag === 1;
            itemSp.active = d.tag !== 1;

            const mrqdComplete = this.getChildByUrl(`bg/mrqd/percent/${i}/complete`);
            const mrqdnormal = this.getChildByUrl(`bg/mrqd/percent/${i}/normal`);
            mrqdComplete.active = d.tag === 1;
            mrqdnormal.active = d.tag !== 1;

            const mrqdDay = this.getChildByUrl(`bg/mrqd/percent/${i}/day`);
            mrqdDay.getComponent(cc.Label).string = `${d.days}`;
        }
    }

    signTaskReward1() {
        this.onSignTaskRewardClick(1);
    }
    signTaskReward2() {
        this.onSignTaskRewardClick(2);
    }
    signTaskReward3() {
        this.onSignTaskRewardClick(3);
    }
    signTaskReward4() {
        this.onSignTaskRewardClick(4);
    }

    private onSignTaskRewardClick(id: number) {
        if (this.isRewardClaiming()) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const task = this.signModel.getDaliyTaskById(id);
        const signDays = this.signModel.getCount();
        if (task.tag === 1 || task.days > signDays) {
            const reward = task.reward;
            this.showRewardInfo(reward, id);
            return;
        }

        const spNode = this.getChildByUrl(`bg/task/${id}/sp`);
        const worldPos = spNode.convertToWorldSpaceAR(cc.v2(0, 0));
        this.currentAutoClaim = {
            id,
            flyItems: task.reward
                .filter(item => item && item.num > 0)
                .map(item => ({ id: item.id, num: item.num, worldPos })),
        };
        this.signModel.netSignTaskReward(id);
    }

    private playTaskFx(taskId: number, onComplete: () => void): void {
        const taskFxIndex = taskId - 1;
        const taskFxArtPath = this.taskFxArtPaths[taskFxIndex];
        const taskFxPrefab = this.taskFxPrefabs[taskFxIndex];
        if (!taskFxArtPath || !taskFxPrefab) {
            onComplete();
            return;
        }
        const taskNode = this.getChildByUrl(`bg/task/${taskId}`);
        if (!taskNode || !cc.isValid(taskNode)) {
            onComplete();
            return;
        }

        const fxNode = cc.instantiate(taskFxPrefab);
        fxNode.parent = taskNode;
        fxNode.setPosition(0, 0);
        const spNode = taskNode.getChildByName('sp');
        if (!spNode) {
            onComplete();
            return;
        }

        const completeNode = taskNode.getChildByName('complete');
        if (completeNode) {
            completeNode.active = false;
        }
        spNode.active = false;
        const anim = fxNode.getComponent(cc.Animation);
        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            if (anim) {
                anim.off('finished', finish, this);
            }
            this.unschedule(finish);
            if (cc.isValid(spNode)) {
                spNode.active = false;
            }
            onComplete();
        };

        if (anim) {
            anim.on('finished', finish, this);
            const state = anim.play(taskFxArtPath.chip);
            if (!state) {
                finish();
                return;
            }
            const duration = Number(state.duration) > 0 ? Number(state.duration) : 0.5;
            this.scheduleOnce(finish, duration + 0.05);
            return;
        }

        finish();
    }

    private mountDayFx(maskNode: cc.Node, day: number): cc.Node | null {
        const prefab = day <= 6 ? this.fxSk1Prefab : this.fxSk2Prefab;
        if (!prefab || !cc.isValid(maskNode)) return null;

        const oldFx = maskNode.getChildByName('dayFx');
        if (oldFx) oldFx.destroy();

        const fxNode = cc.instantiate(prefab);
        fxNode.name = 'dayFx';
        fxNode.parent = maskNode;
        fxNode.setPosition(0, 0);

        // 从 mrqd_N 子节点取 SpriteFrame 设置到 riqi 节点
        const riqiNode = fxNode.getChildByName('riqi');
        const mrqdNode = fxNode.getChildByName(`mrqd_${day}`);
        if (riqiNode && mrqdNode) {
            const riqiSp = riqiNode.getComponent(cc.Sprite);
            const mrqdSp = mrqdNode.getComponent(cc.Sprite);
            if (riqiSp && mrqdSp && mrqdSp.spriteFrame) {
                riqiSp.spriteFrame = mrqdSp.spriteFrame;
            }
        }
        return fxNode;
    }

    private mountGqxFx(maskNode: cc.Node, day: number): void {
        const prefab = day <= 6 ? this.fxGqxPrefab : this.fxGqdPrefab;
        if (!prefab || !cc.isValid(maskNode)) return;

        const oldFx = maskNode.getChildByName('gqxFx');
        if (oldFx) oldFx.destroy();

        const fxNode = cc.instantiate(prefab);
        fxNode.name = 'gqxFx';
        fxNode.parent = maskNode;
        fxNode.setPosition(0, -20);
        const anim = fxNode.getComponent(cc.Animation);
        if (anim) {
            anim.play(day <= 6 ? ArtPath['FX_mrjl_gqx'].clip : ArtPath['FX_mrjl_gqd'].clip);
        }
    }

    private onDayItemClick(day: number, playSound = true): void {
        if (this.isRewardClaiming()) return;
        if (playSound) {
            SoundManager.Instance.PlaySound(SoundID.point);
        }
        const d = this.signModel.getDaliyDataById(day);
        const currentDay = this.signModel.getRoundCount() + 1;
        if (d.tag !== 0 || this.signModel.getDailyTag() === 1 || day !== currentDay) return;

        const spNode = this.getChildByUrl(`bg/items/${day}/sp`);
        const worldPos = spNode.convertToWorldSpaceAR(cc.v2(0, 0));
        this.currentAutoClaim = {
            id: 0,
            day,
            flyItems: d.reward
                .filter(item => item && item.num > 0)
                .map(item => ({ id: item.id, num: item.num, worldPos })),
        };
        this.signModel.netSignDayReward();
    }

    private onAutoClaimFailed(): void {
        if (!this.currentAutoClaim) return;
        this.currentAutoClaim = null;
        if (this.closeOnDailyClaimFailure) {
            this.closeOnDailyClaimFailure = false;
            this.closeSelf();
            return;
        }
        if (this.autoTaskRewardClaiming) {
            this.finishAutoTaskRewardClaim();
            return;
        }
        this.playAutoClaimAnimations();
    }

    private onAutoClaimSuccess(): void {
        if (!this.currentAutoClaim) return;
        const claim = this.currentAutoClaim;
        this.currentAutoClaim = null;

        if (this.autoTaskRewardClaiming && claim.id > 0) {
            this.autoTaskRewardItems.push(...claim.flyItems.map(item => ({ id: item.id, num: item.num })));
            this.playTaskFx(claim.id, this.claimNextAvailableTaskReward.bind(this));
            return;
        }

        if (claim.id > 0) {
            const rewards = claim.flyItems.map(item => ({ id: item.id, num: item.num }));
            this.taskRewardPresentationPending = true;
            this.playTaskFx(claim.id, () => this.presentTaskRewardsAndClose(rewards));
            return;
        }

        this.closeOnDailyClaimFailure = false;
        this.autoClaimRewardFlyItems.push(...claim.flyItems);
        this.autoClaimAnimations.push({ id: claim.id, day: claim.day });
        if (claim.id === 0) this.checkTaskRewardAfterDailyFly = true;
        this.playAutoClaimAnimations();
    }

    private playAutoClaimAnimations(): void {
        const animations = this.autoClaimAnimations.slice();
        this.autoClaimAnimations = [];
        if (animations.length <= 0) {
            this.playAutoClaimRewardFly();
            return;
        }

        let pending = animations.length;
        const onComplete = () => {
            pending--;
            if (pending <= 0) this.playAutoClaimRewardFly();
        };
        for (const animation of animations) {
            if (animation.id === 0 && animation.day) {
                this.playDayRewardFx(animation.day, onComplete);
            } else {
                this.playTaskFx(animation.id, onComplete);
            }
        }
    }

    private playDayRewardFx(day: number, onComplete: () => void): void {
        const maskNode = this.getChildByUrl(`bg/items/${day}/mask`);
        const completeNode = this.getChildByUrl(`bg/items/${day}/complete`);
        if (!maskNode || !cc.isValid(maskNode)) {
            onComplete();
            return;
        }

        maskNode.active = true;
        completeNode.active = false;
        const gqxFx = maskNode.getChildByName('gqxFx');
        if (gqxFx) gqxFx.active = false;
        const fxNode = this.mountDayFx(maskNode, day);
        const anim = fxNode ? fxNode.getComponent(cc.Animation) : null;
        if (!anim) {
            maskNode.active = false;
            completeNode.active = true;
            onComplete();
            return;
        }

        const onFinished = () => {
            anim.off('finished', onFinished, this);
            maskNode.active = false;
            completeNode.active = true;
            onComplete();
        };
        anim.on('finished', onFinished, this);
        anim.play(day <= 6 ? ArtPath['FX_mrjl_sk1'].clip : ArtPath['FX_mrjl_sk2'].clip);
    }

    private playAutoClaimRewardFly(): void {
        const flyItems = this.autoClaimRewardFlyItems.slice();
        this.autoClaimRewardFlyItems = [];
        if (flyItems.length <= 0) {
            if (this.checkTaskRewardAfterDailyFly) this.onDailyRewardFlyEnd();
            return;
        }

        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': { items: flyItems },
            'callBack': this.checkTaskRewardAfterDailyFly ? UIEventName.UIDaySignUICtrl_dailyRewardFlyEnd : '',
        });
    }

    private onDailyRewardFlyEnd(): void {
        if (!this.checkTaskRewardAfterDailyFly) return;
        this.checkTaskRewardAfterDailyFly = false;
        this.autoTaskRewardClaiming = true;
        this.autoTaskRewardItems = [];
        this.claimNextAvailableTaskReward();
    }

    private claimNextAvailableTaskReward(): void {
        for (let id = 1; id <= 4; id++) {
            const task = this.signModel.getDaliyTaskById(id);
            if (!task || task.tag === 1 || task.days > this.signModel.getCount()) continue;

            const spNode = this.getChildByUrl(`bg/task/${id}/sp`);
            const worldPos = spNode.convertToWorldSpaceAR(cc.v2(0, 0));
            this.currentAutoClaim = {
                id,
                flyItems: task.reward
                    .filter(item => item && item.num > 0)
                    .map(item => ({ id: item.id, num: item.num, worldPos })),
            };
            this.signModel.netSignTaskReward(id);
            return;
        }

        this.finishAutoTaskRewardClaim();
    }

    private finishAutoTaskRewardClaim(): void {
        this.autoTaskRewardClaiming = false;
        const rewards = this.autoTaskRewardItems.slice();
        this.autoTaskRewardItems = [];
        this.presentTaskRewardsAndClose(rewards);
    }

    private presentTaskRewardsAndClose(rewards: Array<{ id: number; num: number }>): void {
        if (rewards.length <= 0) {
            this.taskRewardPresentationPending = false;
            this.closeSelf();
            return;
        }

        this.taskRewardPresentationPending = true;
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards,
            callback: UIEventName.UIDaySignUICtrl_taskRewardPresentationFinished,
        });
    }

    private onTaskRewardPresentationFinished(): void {
        if (!this.taskRewardPresentationPending) return;
        this.taskRewardPresentationPending = false;
        this.closeSelf();
    }

    private isRewardClaiming(): boolean {
        return (
            this.isClosing ||
            !!this.currentAutoClaim ||
            this.checkTaskRewardAfterDailyFly ||
            this.autoTaskRewardClaiming ||
            this.taskRewardPresentationPending
        );
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private showRewardInfo(reward: Array<{ id: number; num: number }>, taskId: number) {
        const infoNode = this.getChildByUrl('bg/info');
        this.updateRewardInfoPosition(taskId);
        //infoNode.active = true;
        const validRewardCount = Math.min(reward.filter(item => !!item).length, 2);
        this.refreshInfoLayout(validRewardCount);

        for (let i = 0; i < 2; i++) {
            const rewardItem = reward[i];
            const itemNode = this.getChildByUrl(`bg/info/${i + 1}`);
            itemNode.active = !!rewardItem;
            if (!rewardItem) continue;

            const itemSp = this.getChildByUrl(`bg/info/${i + 1}/sp`);
            const itemNum = this.getChildByUrl(`bg/info/${i + 1}/num`);
            UIUtil.setLabelString(itemNum, `x${rewardItem.num}`);

            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${rewardItem.id}`,
            );
            if (!sf) continue;
            itemSp.getComponent(cc.Sprite).spriteFrame = sf;
        }

        const worldPos = infoNode.convertToWorldSpaceAR(new cc.Vec2(0, -0));
        if (this.rewardBubbleCtrl) {
            this.rewardBubbleCtrl.showRewards(true, reward, worldPos);
        }
        this.rewardInfoVisible = true;
    }

    private cacheInfoLayout(): void {
        const bgNode = this.getChildByUrl('bg/info/dzdlw_pic_djdb_s');
        if (bgNode) {
            this.infoBgDefaultWidth = bgNode.width;
        }

        this.infoItemDefaultPos = [];
        for (let i = 1; i < 3; i++) {
            const itemNode = this.getChildByUrl(`bg/info/${i}`);
            this.infoItemDefaultPos[i] = itemNode ? itemNode.getPosition() : cc.v2();
        }
    }

    private refreshInfoLayout(rewardCount: number): void {
        const bgNode = this.getChildByUrl('bg/info/dzdlw_pic_djdb_s');
        const item1 = this.getChildByUrl('bg/info/1');
        const item2 = this.getChildByUrl('bg/info/2');
        if (!bgNode || !item1 || !item2) return;

        if (rewardCount <= 1) {
            bgNode.width = this.infoBgSingleWidth;
            const defaultItemPos = this.infoItemDefaultPos[1] || item1.getPosition();
            item1.setPosition(cc.v2(15, defaultItemPos.y));
            item2.active = false;
            return;
        }

        bgNode.width = this.infoBgDefaultWidth;
        if (this.infoItemDefaultPos[1]) {
            item1.setPosition(this.infoItemDefaultPos[1]);
        }
        if (this.infoItemDefaultPos[2]) {
            item2.setPosition(this.infoItemDefaultPos[2]);
        }
    }

    private getInfoTaskOffset(taskId: number): cc.Vec2 {
        const infoNode = this.getChildByUrl('bg/info');
        const taskLocalPos = this.getTaskLocalPos(taskId);
        return cc.v2(infoNode.x - taskLocalPos.x, infoNode.y - taskLocalPos.y);
    }

    private updateRewardInfoPosition(taskId: number) {
        const infoNode = this.getChildByUrl('bg/info');
        const taskLocalPos = this.getTaskLocalPos(taskId);
        infoNode.setPosition(taskLocalPos.x + this.infoTaskOffset.x, taskLocalPos.y + this.infoTaskOffset.y);
    }

    private getTaskLocalPos(taskId: number): cc.Vec2 {
        const infoNode = this.getChildByUrl('bg/info');
        const taskNode = this.getChildByUrl(`bg/task/${taskId}`);
        const worldPos = taskNode.convertToWorldSpaceAR(cc.v2(0, 0));
        return infoNode.parent.convertToNodeSpaceAR(worldPos);
    }

    private onInfoOutsideClick(event: cc.Event.EventTouch): void {
        if (!this.rewardInfoVisible) return;

        const target = event.target as cc.Node;
        const bubbleNode = this.rewardBubbleCtrl && this.rewardBubbleCtrl.node;
        if (bubbleNode && (target === bubbleNode || target.isChildOf(bubbleNode))) return;

        this.closeRewardInfo();
    }

    private onUIViewOpened(data: { pathName: string }): void {
        if (data.pathName === UIName.UIDaySign) return;
        this.closeRewardInfo();
    }

    private closeRewardInfo(): void {
        const infoNode = this.getChildByUrl('bg/info');
        if (infoNode) {
            infoNode.active = false;
        }
        if (this.rewardBubbleCtrl) {
            this.rewardBubbleCtrl.showRewards(false);
        }
        this.rewardInfoVisible = false;
    }

    protected onDestroy(): void {
        this.emitUI(UIEventName.UIDaySign_Closed);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onInfoOutsideClick, this, true);
        this.clearDayFxPrefabs();
        super.onDestroy();
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.isRewardClaiming()) {
            return;
        }

        const day = this.signModel.getRoundCount() + 1;
        const dailyData = this.signModel.getDaliyDataById(day);
        if (dailyData && dailyData.tag === 0 && this.signModel.getDailyTag() === 0) {
            this.closeOnDailyClaimFailure = true;
            this.onDayItemClick(day, false);
            return;
        }
        this.closeSelf();
    }
}
