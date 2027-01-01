import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { ArtPath } from '../../Config/ArtPath';
import { AccountType, BundleName, ItemCate, ModelName, ServiceName, ShareID, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type ShareDataModel from '../../DataModel/ShareDataModel';
import type { TBGlobal } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import SDKAdapter from '../../SDKAdapter';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UIUtil from '../Util/UIUtil';

const COOLDOWN = 0.5;

interface ShareRewardSuccessData {
    day: number;
    rewards: Array<{ id: number; num: number }>;
}

interface ShareRewardFailedData {
    day: number;
}

interface ShareTaskRewardSuccessData {
    id: number;
    rewards: Array<{ id: number; num: number }>;
}

interface ShareTaskRewardFailedData {
    id: number;
    message: string;
    error?: unknown;
}

export default class UIMainShareUICtrl extends UIPop {
    shareModel = DataManager.getInstance().getModel(ModelName.ShareData) as ShareDataModel;
    curID = 0;
    private shareViewRoot = 'bg';
    private infoTaskOffset = cc.v2(0, 0);
    private infoBgDefaultWidth = 200;
    private infoItemDefaultPos: cc.Vec2[] = [];
    private readonly infoBgSingleWidth = 100;
    private grayColor = new cc.Color().fromHEX('#BCBCBC');
    private rewardBubbleNode!: cc.Node;
    private rewardBubbleCtrl!: UIRewardBubbleUICtrl;
    private shareGiftFxPrefabs: Array<cc.Prefab | null> = [null, null, null];
    private maxRewardCount = 3;
    private rewardInfoVisible = false;
    private awaitBtnTime = 0;
    private shareUiReady = false;
    private shareRewardFlowBusy = false;
    private pendingDailyShareRewardDay = 0;
    private pendingDailyRewardIsOwner = false;
    private pendingShareTaskRewardId = 0;
    private pendingShareRewardItems: Array<{ id: number; num: number }> = [];
    private autoShareTaskRewardAttempted = false;
    private autoShareTaskRewarding = false;
    private collectedShareTaskRewards: Array<{ id: number; num: number }> = [];
    private pendingShareTaskRewardError: ShareTaskRewardFailedData | null = null;
    private awaitingShareRewardFly = false;
    onLoad() {
        super.onLoad();
        this.init(UIName.UIMainShare);

        for (const root of ['bg', 'bgFriend']) {
            this.AddButtonListener(`${root}/btn_close`, this.OnKeyCodeBackPop, this);
            this.AddButtonListener(`${root}/btn_ok`, this.onRewardClick, this);
            this.AddButtonListener(`${root}/btn_share`, this.onShareClick, this);

            this.getChildByUrl(`${root}/btn_share/wx`).active =
                AccountType.WeChat === PlayerManager.getInstance().HLDDZ_user.accountType;
            this.getChildByUrl(`${root}/btn_share/qq`).active =
                AccountType.WeChat !== PlayerManager.getInstance().HLDDZ_user.accountType;
        }
        this.AddButtonListener('bg/task/task/1', this.ShareTaskReward1, this);
        this.AddButtonListener('bg/task/task/2', this.ShareTaskReward2, this);
        this.AddButtonListener('bg/task/task/3', this.ShareTaskReward3, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const infoNode = this.getChildByUrl('bg/info');
        infoNode.active = false;
        this.node.on(cc.Node.EventType.TOUCH_END, this.onInfoOutsideClick, this, true);
        this.infoTaskOffset = this.getInfoTaskOffset(1);
        this.cacheInfoLayout();

        for (let i = 1; i < 7; i++) {
            for (const root of ['bg', 'bgFriend']) {
                this.AddButtonListener(`${root}/DD/items/${i}`, this.onItemClick, this);
                this.AddButtonListener(`${root}/DD/items/${i}/normal/common_icon_gth_red`, this.onItemInfoClick, this);
            }
        }
        const tbBlobal = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData() as TBGlobal;
        this.maxRewardCount = tbBlobal.share_count;

        this.addUIEventListener(UIEventName.UIMainShareUICtrl_refreshUI, this.onShareDataRefreshed, this);
        this.addUIEventListener(UIEventName.UIMainShareUICtrl_rewardSuccess, this.onShareRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIMainShareUICtrl_rewardFailed, this.onShareRewardFailed, this);
        this.addUIEventListener(UIEventName.UIMainShareUICtrl_taskRewardSuccess, this.onShareTaskRewardSuccess, this);
        this.addUIEventListener(UIEventName.UIMainShareUICtrl_taskRewardFailed, this.onShareTaskRewardFailed, this);
        this.addUIEventListener(UIEventName.UIMainShareUICtrl_rewardFlyComplete, this.onShareRewardFlyComplete, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.onUIViewOpened, this);

        this.refreshTip();
    }

    private getShareNode(path: string): cc.Node {
        return this.getChildByUrl(`${this.shareViewRoot}/${path}`);
    }

    refreshTip() {
        const tip = this.getChildByUrl('bg/task/tip');
        if (this.shareModel.getTag() === 0) {
            tip.getComponent(cc.Label).string = '每日可领取一份地主奖励，剩余奖励可送给好友';
            return;
        }

        const now = PlayerManager.getInstance().getCurrentServerTime();
        const nowDate = new Date(now * 1000);
        const nextDay = new Date(nowDate);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);
        const diffSec = Math.max(0, Math.floor((nextDay.getTime() - nowDate.getTime()) / 1000));
        const hours = Math.floor(diffSec / 3600);
        const mins = Math.floor((diffSec % 3600) / 60);
        tip.getComponent(cc.Label).string = `好友在${hours}时${mins}分内领取礼物，你即可领取进度奖励`;
    }

    onItemInfoClick(btn: cc.Button) {
        if (this.shareRewardFlowBusy) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const tag = Number(btn.node.parent.parent.name);
        const d = this.shareModel.getShareDataById(tag);
        const reward = d?.reward?.[0];
        if (!reward || !this.tryCooldown()) {
            return;
        }
        UIUtil.playItemInfo(reward.id, false);
    }

    private tryCooldown(): boolean {
        if (this.awaitBtnTime > 0) {
            //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return false;
        }
        this.awaitBtnTime = COOLDOWN;
        return true;
    }

    private getDailyRewardLimitTip(): string {
        const now = PlayerManager.getInstance().getCurrentServerTime();
        const nowDate = new Date(now * 1000);
        const nextDay = new Date(nowDate);
        nextDay.setDate(nextDay.getDate() + 1);
        nextDay.setHours(0, 0, 0, 0);

        const remainingMinutes = Math.max(0, Math.ceil((nextDay.getTime() - nowDate.getTime()) / 60000));
        const hours = Math.floor(remainingMinutes / 60);
        const mins = remainingMinutes % 60;
        return `今日奖励已全部领完，请在${hours}时${mins}分后再来吧！`;
    }

    private isDailyRewardLimitReached(): boolean {
        return (
            this.shareModel.getOwnRoleId() !== PlayerManager.getInstance().role_id &&
            this.shareModel.getRewardCount() >= this.maxRewardCount
        );
    }

    onItemClick(btn: cc.Button) {
        if (this.shareRewardFlowBusy) return;
        const tag = Number(btn.node.name);
        const roleId = PlayerManager.getInstance().role_id;
        if (this.isOwnRewardClaimed()) {
            return;
        }

        const d = this.shareModel.getShareDataById(tag);
        if (!d) return;

        SoundManager.Instance.PlaySound(SoundID.point);
        if (d.tag === 1 || this.shareModel.isComplete(roleId)) {
            if (this.shareModel.getOwnRoleId() !== roleId) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '同一个分享链接奖励不可重复领取' });
            }

            return;
        }

        if (this.isDailyRewardLimitReached()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: this.getDailyRewardLimitTip() });
            return;
        }

        if (this.rewardInfoVisible) {
            this.closeRewardInfo();
        }
        this.curID = tag;
        this.getShareNode('btn_ok').active = this.shareModel.getTag() === 0 && this.curID > 0;
        for (let i = 1; i < 7; i++) {
            const itemSelect = this.getShareNode(`DD/items/${i}/select`);
            const common_icon_gou = this.getShareNode(`DD/items/${i}/select/common_icon_gou`);
            itemSelect.active = i === tag;
            common_icon_gou.active = i === tag;
        }
    }

    onShareClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const realShare = false;
        const day = new Date().getDate();
        const month = new Date().getMonth() + 1;
        const sdkAdapter = SDKAdapter.getInstance();
        const shareIDList = sdkAdapter.isApp() ? ShareID['App'] : ShareID['Mina'];
        const shareIdIndex = Math.floor(Math.random() * shareIDList.length) + 1;
        sdkAdapter.HLDDZ_shareMessage2({
            id: shareIdIndex,
            realShare,
            extraStr: `${PlayerManager.getInstance().role_id}`,
            shareParams: `${month}$${day}`,
            cb: (data: number) => {
                sdkAdapter.HLDDZ_ResumeMusic();
                if (0 === data || 1 === data) {
                    //this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请分享' });
                } else {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请重新登录斗地主！' });
                }
            },
        });
    }

    onRewardClick() {
        if (this.shareRewardFlowBusy || this.curID <= 0) return;
        if (this.isDailyRewardLimitReached()) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: this.getDailyRewardLimitTip() });
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        const reward = this.shareModel.getShareDataById(this.curID)?.reward || [];
        this.shareRewardFlowBusy = true;
        this.pendingDailyShareRewardDay = this.curID;
        this.pendingDailyRewardIsOwner = this.shareModel.getOwnRoleId() === PlayerManager.getInstance().role_id;
        this.pendingShareRewardItems = reward.map(item => ({ id: item.id, num: item.num }));
        this.setShareRewardButtonsInteractable(false);
        this.shareModel.netShareReward(this.shareModel.getOwnRoleId(), this.curID);
    }

    private isOwnRewardClaimed(): boolean {
        return this.shareModel.getOwnRoleId() === PlayerManager.getInstance().role_id && this.shareModel.getTag() === 1;
    }

    protected async start(): Promise<void> {
        void this.initRewardBubbleNode().catch(error => {
            if (!this.isClosing && cc.isValid(this, true)) {
                console.error('[UIMainShareUICtrl] 奖励气泡资源加载失败', error);
            }
        });
        this.refreshUI();
        try {
            await this.loadFxPrefabs();
        } catch (error) {
            console.error('[UIMainShareUICtrl] 礼盒特效资源加载失败', error);
        }
        if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
        this.shareUiReady = true;
        this.refreshUI();
    }

    private async loadFxPrefabs(): Promise<void> {
        const taskFxArtPaths = [ArtPath['FX_mrqd_lihe1'], ArtPath['FX_mrqd_lihe2'], ArtPath['FX_mrqd_lihe3']];
        await this.registerPrefabs(taskFxArtPaths.map(item => item.path));
        if (this.isClosing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
        this.shareGiftFxPrefabs = taskFxArtPaths.map(item => this.getPrefab(item.path));
    }

    private clearFxPrefabs(): void {
        this.shareGiftFxPrefabs = [null, null, null];
    }

    private async initRewardBubbleNode() {
        this.rewardBubbleNode = this.getChildByUrl('bg');
        const bundleName = BundleName.BundleMain;
        const prefab = (await ResManager.Instance.IE_GetAsset(
            bundleName,
            UIName.UIRewardBubble,
            cc.Prefab,
        )) as cc.Prefab;
        if (
            this.isClosing ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(this.rewardBubbleNode, true)
        )
            return;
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
        if (!this.shareModel.hasShareInfoData()) {
            this.getChildByUrl('bg').active = false;
            this.getChildByUrl('bgFriend').active = false;
            return;
        }

        const roleId = PlayerManager.getInstance().role_id;
        const isOwner = this.shareModel.getOwnRoleId() === roleId;
        this.shareViewRoot = isOwner ? 'bg' : 'bgFriend';
        this.getChildByUrl('bg').active = isOwner;
        this.getChildByUrl('bgFriend').active = !isOwner;
        if (isOwner) this.refreshTip();

        const task = this.shareModel.taskPercent();
        if (isOwner) {
            this.getShareNode('task').active = true;
            this.getShareNode('task/num').getComponent(cc.Label).string = `${task.count}/${task.total}`;
            this.getShareNode('task/rw_jdt_off/rw_jdt_on').getComponent(cc.Sprite).fillRange = task.count / task.total;
        }

        this.getShareNode('DD/count').getComponent(cc.Label).string = `今日还可领取${Math.max(
            0,
            this.maxRewardCount - this.shareModel.getRewardCount(),
        )}/${this.maxRewardCount}次地主的礼物`;
        this.getShareNode('btn_ok').active =
            !this.shareRewardFlowBusy &&
            !this.shareModel.isComplete(PlayerManager.getInstance().role_id) &&
            this.curID > 0;
        const rewardButton = this.getShareNode('btn_ok').getComponent(cc.Button);
        if (rewardButton) rewardButton.interactable = !this.shareRewardFlowBusy;
        this.getShareNode('btn_share').active = this.shareModel.getTag() === 1 && isOwner;

        this.getShareNode('DD/count').active = !isOwner;
        if (!isOwner) {
            this.getShareNode('friend/name').getComponent(cc.Label).string = util.abbreviateByDisplayWidth(
                this.shareModel.getNickName(),
            );

            this.getShareNode('friend').active = true;
            this.getShareNode('btn_ok').active =
                !this.shareRewardFlowBusy && !this.isDailyRewardLimitReached() && this.shareModel.isComplete(roleId);
            this.getShareNode('btn_ok/gray').active = this.shareModel.isComplete(roleId);
        }

        for (let i = 1; i < 7; i++) {
            const itemNode = this.getShareNode(`DD/items/${i}`);
            const itemButton = itemNode.getComponent(cc.Button);
            if (itemButton) {
                itemButton.interactable = !this.shareRewardFlowBusy && !this.isOwnRewardClaimed();
            }
            const normalNode = itemNode.getChildByName('normal');
            const completeNode = itemNode.getChildByName('complete');
            const itemSelect = this.getShareNode(`DD/items/${i}/select`);
            const avatar = this.getShareNode(`DD/items/${i}/complete/mask/avatar`);
            const common_icon_gou = this.getShareNode(`DD/items/${i}/select/common_icon_gou`);
            const d = this.shareModel.getShareDataById(i);
            const reward = d?.reward?.[0];
            if (!d || !reward) {
                itemNode.active = false;
                continue;
            }
            itemNode.active = true;
            const isComplete = d.tag === 1;
            itemSelect.active = false;
            if (normalNode && completeNode) {
                normalNode.active = !isComplete;
                completeNode.active = isComplete;
            }
            const itemStateNode = isComplete && completeNode ? completeNode : normalNode || itemNode;
            const itemSp = itemStateNode.getChildByName('sp');
            const itemNum = itemStateNode.getChildByName('num');
            if (itemNum) {
                itemNum.getComponent(cc.Label).string = `x${reward.num}`;
            }
            if (avatar) {
                avatar.active = d.tag === 1;
            }
            common_icon_gou.active = false;
            if (d.tag === 1) {
                itemNode.opacity = 102;
                if (avatar) {
                    avatar.opacity = 255;
                    avatar.color = cc.Color.WHITE;
                }
                common_icon_gou.opacity = 255;
                common_icon_gou.color = cc.Color.WHITE;
            } else {
                itemNode.opacity = 255;
                if (itemNum) {
                    itemNum.color = new cc.Color(59, 84, 128, 255);
                }
            }
            const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
                `${reward.id}`,
            );
            if (sf && itemSp) {
                itemSp.getComponent(cc.Sprite).spriteFrame = sf;
            }

            const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(reward.id);
            this.getShareNode(`DD/items/${i}/normal/common_icon_gth_red`).active =
                ItemCate.Chess === jsonData?.cate ||
                ItemCate.Shears === jsonData?.cate ||
                ItemCate.Sand === jsonData?.cate ||
                ItemCate.SynthesisProp === jsonData?.cate ||
                ItemCate.Generator === jsonData?.cate;

            // 异步加载头像，完成后再替换默认头像
            if (avatar && !SDKAdapter.getInstance().isWebGame()) {
                void this.loadShareAvatar(i, avatar);
            }
        }

        if (isOwner) {
            for (let i = 1; i < 4; i++) {
                const taskNode = this.getShareNode(`task/task/${i}`);
                const itemComplete = this.getShareNode(`task/task/${i}/complete`);
                const taskButton = taskNode.getComponent(cc.Button);
                const d = this.shareModel.getShareTaskById(i);
                if (taskButton) taskButton.interactable = !this.shareRewardFlowBusy;
                if (!d) {
                    taskNode.active = false;
                    continue;
                }
                taskNode.active = true;
                itemComplete.active = d.tag === 1;
                const itemSprite = taskNode.getChildByName('sp');
                if (itemSprite) itemSprite.active = d.tag !== 1;
                if (d.tag === 1) {
                    UIUtil.setNodeColor(taskNode, this.grayColor);
                    taskNode.opacity = 102;
                } else {
                    UIUtil.setNodeColor(taskNode, cc.Color.WHITE);
                    taskNode.opacity = 255;
                }
            }
        }

        this.tryAutoClaimShareTaskRewards();
    }

    private onShareDataRefreshed(): void {
        if (this.shareModel.isShareInfoReady() && !this.shareRewardFlowBusy) {
            this.autoShareTaskRewardAttempted = false;
        }
        this.refreshUI();
    }

    private tryAutoClaimShareTaskRewards(): void {
        if (
            !this.shareUiReady ||
            !this.shareModel.isShareInfoReady() ||
            this.shareModel.getOwnRoleId() !== PlayerManager.getInstance().role_id ||
            !this.node.activeInHierarchy ||
            this.shareRewardFlowBusy ||
            this.autoShareTaskRewardAttempted
        ) {
            return;
        }

        if (!this.shareModel.getPendingShareTaskReward()) return;

        this.autoShareTaskRewardAttempted = true;
        this.autoShareTaskRewarding = true;
        this.collectedShareTaskRewards = [];
        this.pendingShareTaskRewardError = null;
        this.shareRewardFlowBusy = true;
        this.refreshUI();
        this.claimNextShareTaskReward();
    }

    private onShareRewardSuccess(data: ShareRewardSuccessData): void {
        const day = Number(data?.day) || 0;
        if (day <= 0 || day !== this.pendingDailyShareRewardDay) return;

        const rewards = this.getShareRewardItems(data.rewards);
        const isOwnerReward = this.pendingDailyRewardIsOwner;
        this.pendingShareRewardItems = [];
        this.curID = 0;

        if (isOwnerReward) {
            this.playFlyAnim(day, () => {
                this.pendingDailyShareRewardDay = 0;
                this.pendingDailyRewardIsOwner = false;
                this.showCommonRewardPopup(rewards);
            });
            return;
        }

        this.pendingDailyShareRewardDay = 0;
        this.pendingDailyRewardIsOwner = false;
        this.refreshUI();
        this.playClaimedItemAnim(day);
        this.playFlyAnim(day, () => {
            this.shareRewardFlowBusy = false;
            this.refreshUI();
        });
    }

    private onShareRewardFailed(data: ShareRewardFailedData): void {
        const day = Number(data?.day) || 0;
        if (day !== this.pendingDailyShareRewardDay) return;
        this.pendingDailyShareRewardDay = 0;
        this.pendingDailyRewardIsOwner = false;
        this.pendingShareRewardItems = [];
        this.curID = 0;
        this.shareRewardFlowBusy = false;
        this.refreshUI();
    }

    private onShareTaskRewardSuccess(data: ShareTaskRewardSuccessData): void {
        const id = Number(data?.id) || 0;
        if (id <= 0 || id !== this.pendingShareTaskRewardId) return;

        const rewards = this.getShareRewardItems(data.rewards);
        this.pendingShareTaskRewardId = 0;
        this.pendingShareRewardItems = [];
        if (this.autoShareTaskRewarding) {
            this.collectedShareTaskRewards.push(...rewards);
            this.playShareTaskOpeningAnimation(id, this.claimNextShareTaskReward.bind(this));
            return;
        }

        this.playShareTaskOpeningAnimation(id, () => this.showCommonRewardPopup(rewards));
    }

    private onShareTaskRewardFailed(data: ShareTaskRewardFailedData): void {
        const id = Number(data?.id) || 0;
        if (id <= 0 || id !== this.pendingShareTaskRewardId) return;
        this.pendingShareTaskRewardId = 0;
        this.pendingShareRewardItems = [];

        if (this.autoShareTaskRewarding) {
            this.autoShareTaskRewarding = false;
            this.pendingShareTaskRewardError = data;
            this.finishAutoShareTaskRewards();
            return;
        }

        this.shareRewardFlowBusy = false;
        this.refreshUI();
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: data.message, error: data.error });
    }

    private claimNextShareTaskReward(): void {
        if (!this.autoShareTaskRewarding) return;
        const task = this.shareModel.getPendingShareTaskReward();
        if (!task) {
            this.autoShareTaskRewarding = false;
            this.finishAutoShareTaskRewards();
            return;
        }

        this.pendingShareTaskRewardId = task.id;
        this.pendingShareRewardItems = task.reward
            .filter(item => item && item.id > 0 && item.num > 0)
            .map(item => ({ id: item.id, num: item.num }));
        this.shareModel.netShareTaskReward(task.id);
    }

    private finishAutoShareTaskRewards(): void {
        const rewards = this.collectedShareTaskRewards.slice();
        this.collectedShareTaskRewards = [];
        if (rewards.length > 0) {
            this.showCommonRewardPopup(rewards);
            return;
        }

        this.shareRewardFlowBusy = false;
        this.refreshUI();
        this.showPendingShareTaskError();
    }

    private showPendingShareTaskError(): void {
        const failure = this.pendingShareTaskRewardError;
        this.pendingShareTaskRewardError = null;
        if (failure && failure.message) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: failure.message, error: failure.error });
        }
    }

    private showCommonRewardPopup(rewards: Array<{ id: number; num: number }>): void {
        if (rewards.length <= 0) {
            this.shareRewardFlowBusy = false;
            this.refreshUI();
            this.showPendingShareTaskError();
            return;
        }

        this.awaitingShareRewardFly = true;
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards,
            callback: UIEventName.UIMainShareUICtrl_rewardFlyComplete,
        });
    }

    private onShareRewardFlyComplete(): void {
        if (!this.awaitingShareRewardFly) return;
        this.awaitingShareRewardFly = false;
        this.shareRewardFlowBusy = false;
        this.refreshUI();
        this.showPendingShareTaskError();
    }

    private getShareRewardItems(
        rewards: Array<{ id: number; num: number }> | undefined,
    ): Array<{ id: number; num: number }> {
        const responseRewards = Array.isArray(rewards)
            ? rewards.filter(item => item && item.id > 0 && item.num > 0).map(item => ({ id: item.id, num: item.num }))
            : [];
        return responseRewards.length > 0 ? responseRewards : this.pendingShareRewardItems.slice();
    }

    private playShareTaskOpeningAnimation(taskId: number, onComplete: () => void): void {
        if (taskId < 1 || taskId > 3) {
            onComplete();
            return;
        }
        const taskNode = this.getShareNode(`task/task/${taskId}`);
        this.playShareGiftOpeningAnimationOnNode(taskNode, taskId, onComplete);
    }

    private playShareGiftOpeningAnimationOnNode(itemNode: cc.Node, day: number, onComplete: () => void): void {
        if (!itemNode || !cc.isValid(itemNode, true)) {
            onComplete();
            return;
        }

        const normalNode = itemNode.getChildByName('normal');
        const rewardSpriteNode = itemNode.getChildByName('sp');
        const completeNode = itemNode.getChildByName('complete');
        const selectNode = itemNode.getChildByName('select');
        if (normalNode) normalNode.active = false;
        if (rewardSpriteNode) rewardSpriteNode.active = false;
        if (completeNode) completeNode.active = false;
        if (selectNode) selectNode.active = false;

        const fxArtPath = [ArtPath['FX_mrqd_lihe1'], ArtPath['FX_mrqd_lihe2'], ArtPath['FX_mrqd_lihe3']][day - 1];
        const fxPrefab = this.shareGiftFxPrefabs[day - 1];
        if (!fxArtPath || !fxPrefab) {
            onComplete();
            return;
        }
        const fxNode = this.mountShareGiftOpeningFx(itemNode, fxPrefab);
        const anim = fxNode ? fxNode.getComponent(cc.Animation) : null;
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            if (anim) anim.off('finished', finish);
            this.unschedule(finish);
            if (fxNode && cc.isValid(fxNode, true)) fxNode.destroy();
            if (normalNode && cc.isValid(normalNode, true)) normalNode.active = false;
            if (rewardSpriteNode && cc.isValid(rewardSpriteNode, true)) rewardSpriteNode.active = false;
            if (completeNode && cc.isValid(completeNode, true)) completeNode.active = true;
            onComplete();
        };

        if (!anim) {
            finish();
            return;
        }

        anim.on('finished', finish, this);
        const state = anim.play(fxArtPath.chip);
        if (!state) {
            finish();
            return;
        }
        const duration = Number(state.duration) > 0 ? Number(state.duration) : 0.5;
        this.scheduleOnce(finish, duration + 0.05);
    }

    private mountShareGiftOpeningFx(itemNode: cc.Node, prefab: cc.Prefab): cc.Node | null {
        if (!prefab || !cc.isValid(itemNode, true)) {
            return null;
        }

        const oldFx = itemNode.getChildByName('shareGiftOpenFx');
        if (oldFx) oldFx.destroy();

        const fxNode = cc.instantiate(prefab);
        fxNode.name = 'shareGiftOpenFx';
        fxNode.parent = itemNode;
        fxNode.setPosition(0, 0);

        return fxNode;
    }

    private setShareRewardButtonsInteractable(interactable: boolean): void {
        for (let i = 1; i < 7; i++) {
            const itemButton = this.getShareNode(`DD/items/${i}`).getComponent(cc.Button);
            if (itemButton) itemButton.interactable = interactable;
        }
        if (this.shareViewRoot === 'bg') {
            for (let i = 1; i < 4; i++) {
                const taskButton = this.getShareNode(`task/task/${i}`).getComponent(cc.Button);
                if (taskButton) taskButton.interactable = interactable;
            }
        }
        const rewardButton = this.getShareNode('btn_ok').getComponent(cc.Button);
        if (rewardButton) rewardButton.interactable = interactable;
    }

    private async loadShareAvatar(day: number, avatarNode: cc.Node): Promise<void> {
        const shareData = this.shareModel.getShareDataById(day);
        if (!shareData || shareData.tag !== 1 || !shareData.avatar) {
            return;
        }

        const url = util.processUrl(shareData.avatar);
        const texture = await LoadRemoteManager.getInstance().loadImageAsync(url);
        const currentData = this.shareModel.getShareDataById(day);
        if (
            !texture ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(avatarNode, true) ||
            currentData !== shareData ||
            currentData.tag !== 1 ||
            util.processUrl(currentData.avatar) !== url
        ) {
            return;
        }

        const sprite = avatarNode.getComponent(cc.Sprite);
        if (!sprite) {
            return;
        }

        let spriteFrame = sprite.spriteFrame;
        if (!spriteFrame || spriteFrame.getTexture() !== texture) {
            spriteFrame = new cc.SpriteFrame(texture);
            sprite.spriteFrame = spriteFrame;
        }
        avatarNode.width = 165;
        avatarNode.height = 165;
    }

    ShareTaskReward1() {
        this.onShareTaskRewardClick(1);
    }
    ShareTaskReward2() {
        this.onShareTaskRewardClick(2);
    }
    ShareTaskReward3() {
        this.onShareTaskRewardClick(3);
    }

    private onShareTaskRewardClick(id: number) {
        if (this.shareRewardFlowBusy) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const task = this.shareModel.getShareTaskById(id);
        if (!task) return;
        const data = this.shareModel.taskPercent();
        if (task.tag === 1 || task.days > data.count) {
            if (id >= 1 && id <= 3) this.showRewardInfo(task.reward, id);
            return;
        }

        this.shareRewardFlowBusy = true;
        this.pendingShareTaskRewardId = id;
        this.pendingShareRewardItems = task.reward
            .filter(item => item && item.id > 0 && item.num > 0)
            .map(item => ({ id: item.id, num: item.num }));
        this.setShareRewardButtonsInteractable(false);
        this.refreshUI();
        this.shareModel.netShareTaskReward(id);
    }
    ShareTaskReward4() {
        this.onShareTaskRewardClick(4);
    }
    private playFlyAnim(itemId: number, onComplete?: () => void): void {
        const itemNode = this.getShareNode(`DD/items/${itemId}`);
        const completeNode = itemNode?.getChildByName('complete');
        const normalNode = itemNode?.getChildByName('normal');
        const itemStateNode = completeNode?.active ? completeNode : normalNode || itemNode;
        const sp = itemStateNode?.getChildByName('sp');
        if (!sp) {
            if (onComplete) onComplete();
            return;
        }

        const sourceSprite = sp.getComponent(cc.Sprite);
        if (!sourceSprite?.spriteFrame) {
            if (onComplete) onComplete();
            return;
        }

        const flyNode = new cc.Node(`share_reward_fly_${itemId}`);
        const flySprite = flyNode.addComponent(cc.Sprite);
        flySprite.spriteFrame = sourceSprite.spriteFrame;
        flySprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        flyNode.width = sp.width;
        flyNode.height = sp.height;

        const worldPosition = sp.convertToWorldSpaceAR(cc.v2(0, 0));
        flyNode.parent = this.node;
        flyNode.setPosition(this.node.convertToNodeSpaceAR(worldPosition));
        flyNode.scale = sp.scale;

        const flyY = flyNode.y + 100;
        cc.tween(flyNode)
            .to(1, { y: flyY, scaleX: 0.7, scaleY: 0.7 }, { easing: 'sineOut' })
            .call(() => {
                flyNode.destroy();
                if (onComplete) onComplete();
            })
            .start();
    }

    private playClaimedItemAnim(itemId: number): void {
        const getNode = this.getShareNode(`DD/items/${itemId}/complete/dzdlw_pic_get`);
        const anim = getNode?.getComponent(cc.Animation);
        if (anim) {
            anim.play('chuo');
        }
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
        const taskNode = this.getChildByUrl(`bg/task/task/${taskId}`);
        const worldPos = taskNode.convertToWorldSpaceAR(cc.v2(0, 0));
        return infoNode.parent.convertToNodeSpaceAR(worldPos);
    }

    private onInfoOutsideClick(event: cc.Event.EventTouch): void {
        if (!this.rewardInfoVisible) return;

        const target = event.target as cc.Node;
        const bubbleNode = this.rewardBubbleCtrl && this.rewardBubbleCtrl.node;
        if (bubbleNode && (target === bubbleNode || target.isChildOf(bubbleNode))) return;
        if (this.isButtonTarget(target)) return;

        this.closeRewardInfo();
    }

    private onUIViewOpened(data: { pathName: string }): void {
        if (data.pathName === UIName.UIMainShare) {
            this.refreshUI();
            return;
        }
        this.closeRewardInfo();
    }

    private isButtonTarget(target: cc.Node): boolean {
        let currentNode: cc.Node | null = target;
        while (currentNode && currentNode !== this.node) {
            if (currentNode.getComponent(cc.Button)) return true;
            currentNode = currentNode.parent;
        }
        return false;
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
        this.node.off(cc.Node.EventType.TOUCH_END, this.onInfoOutsideClick, this, true);
        this.clearFxPrefabs();
        super.onDestroy();
    }

    update(dt: number): void {
        this.awaitBtnTime = Math.max(0, this.awaitBtnTime - dt);
    }

    OnKeyCodeBackPop() {
        if (this.shareRewardFlowBusy) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.shareModel.getOwnRoleId() !== PlayerManager.getInstance().role_id) {
            this.shareModel.netShareInfo(PlayerManager.getInstance().role_id);
        }
        this.closeSelf();
    }
}
