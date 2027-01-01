import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, MistAutoClaimRewardType, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { PlistConfig } from '../../Config/PlistConfig';
import { getMistRewardFrame } from '../Mist2/Mist2Assets';
import { getMistDataModel, getMistPopupUIName } from './MistUIRoute';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type { CommonRewardFlyData, CommonRewardFlyRequestData, Item } from '../../Config/types';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

export default class UIMistRewardUICtrl extends UIPop {
    private readonly rewardIcons: { reward: Item; icon: cc.Node }[] = [];

    onLoad() {
        super.onLoad();
        this.init(getMistPopupUIName(UIName.UIMistReward, this.node));
        this.AddButtonListener('reward/useBtn', this.onClaim, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        const mistModel = getMistDataModel(this.node);
        const reward2 = mistModel.getAutoClaimReward(MistAutoClaimRewardType.ClaimedReward);
        mistModel.removeAutoClaimReward(MistAutoClaimRewardType.ClaimedReward);

        if (reward2.length <= 0) {
            this.finishFlow();
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.shouqian);

        const itemCp = this.getChildByUrl('reward/1');
        const scrollView = this.getChildByUrl('reward/New ScrollView').getComponent(cc.ScrollView);
        const content = scrollView.content;
        const rewardNode = content.getChildByName('reward');
        const layout = rewardNode.getComponent(cc.Layout);
        rewardNode.setAnchorPoint(0.5, 1);
        rewardNode.setPosition(0, 0);
        layout.resizeMode = cc.Layout.ResizeMode.CONTAINER;
        // 局外结算可以直接打开此页，此时还没经过棋盘转场加载图集。
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const loadIcons =
            mistModel.activityId === ActivityType.MistBoard2 && !atlas.getSpriteAtlas(PlistConfig.synitem4_1.name);
        for (const d of reward2) {
            const item = cc.instantiate(itemCp);
            item.parent = rewardNode;
            item.active = true;

            item.getChildByName('num').getComponent(cc.Label).string = `${d.num}`;
            const sp = item.getChildByName('sp');
            this.rewardIcons.push({ reward: d, icon: sp });
            const sf = getMistRewardFrame(mistModel.activityId, d.id);
            if (sf) sp.getComponent(cc.Sprite).spriteFrame = sf;
        }
        if (loadIcons) {
            void atlas.loadItems4SpriteAtlas(true)
                .then(loaded => {
                    if (!loaded || !cc.isValid(this.node, true) || !cc.isValid(rewardNode, true)) return;
                    reward2.forEach((reward, index) => {
                        const frame = atlas.getSpriteFrame(String(reward.id), PlistConfig.synitem4_1.name);
                        const sprite = rewardNode.children[index]?.getChildByName('sp')?.getComponent(cc.Sprite);
                        if (frame && sprite) sprite.spriteFrame = frame;
                    });
                })
                .catch((error: unknown) => console.error('[Mist2] 结算图集加载失败', error));
        }
        layout.updateLayout();
        const view = scrollView.node.getChildByName('view');
        const viewHeight = view.height;
        content.height = Math.max(viewHeight, rewardNode.height);
        content.setPosition(0, viewHeight * (1 - view.anchorY));
        scrollView.vertical = content.height > viewHeight;
        scrollView.scrollToTop();
    }

    private onClaim(): void {
        if (this.isClosing) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        const flyData = this.getRewardFlyData();
        if (!flyData.items.length) {
            this.finishFlow();
            return;
        }

        this.isClosing = true;
        const popup = getMistPopupUIName(UIName.UIMistReward, this.node);
        const boardPath = popup === UIName.UIMist2Reward
            ? UIName.UIGameMist2
            : UIManager.Instance.GetUIView(UIName.UIGameMining) ? UIName.UIGameMining : UIName.UIGameMist;
        const board = UIManager.Instance.GetUIView(boardPath);
        // 隐藏后保留弹窗的队列位置，等奖励飞完再退出迷雾棋盘或展示下一个弹窗。
        this.playPopCloseAction(() => {
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            const event = `${UIEventName.UIMistReward_flyFinished}:${this.node.uuid}`;
            const finish = (): void => {
                if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
                this.removeUIEventListener(event, finish, this);
                UIManager.Instance.DestroyUIView(popup, this.node);
                if (board && UIManager.Instance.GetUIView(boardPath) === board) {
                    this.emitUI(UIEventName.UIMistGame_closeGameMistCreate);
                }
            };
            this.addUIEventListener(event, finish, this);
            const request: CommonRewardFlyRequestData = { 'flyData': flyData, 'callBack': event };
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, request);
        });
    }

    private getRewardFlyData(): CommonRewardFlyData {
        const view = this.getChildByUrl('reward/New ScrollView/view');
        const bottom = view.convertToWorldSpaceAR(cc.v2(0, -view.anchorY * view.height)).y;
        const top = view.convertToWorldSpaceAR(cc.v2(0, (1 - view.anchorY) * view.height)).y;
        const flyData: CommonRewardFlyData = { items: [] };
        for (const { reward, icon } of this.rewardIcons) {
            if (reward.num <= 0) continue;
            // 点击时读取滚动后的坐标。视口外的奖励从对应的上下边缘飞出。
            const source = cc.isValid(icon, true) && icon.activeInHierarchy ? icon : view;
            const worldPos = source.convertToWorldSpaceAR(cc.v2(0, 0));
            worldPos.y = Math.max(bottom, Math.min(top, worldPos.y));
            const bounds = source === icon ? icon.getBoundingBoxToWorld() : null;
            flyData.items.push({
                id: reward.id,
                num: reward.num,
                worldPos,
                size: bounds ? cc.size(bounds.width, bounds.height) : undefined,
            });
        }
        return flyData;
    }

    OnKeyCodeBackPop(): void {
        if (this.isClosing) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.finishFlow();
    }

    private finishFlow(): void {
        if (
            UIManager.Instance.GetUIView(UIName.UIGameMist) ||
            UIManager.Instance.GetUIView(UIName.UIGameMist2) ||
            UIManager.Instance.GetUIView(UIName.UIGameMining)
        ) {
            this.emitUI(UIEventName.UIMistGame_closeGameMistCreate);
        } else {
            this.closeSelf();
        }
    }
}
