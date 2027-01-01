import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, LayerZIndex, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { PlistConfig } from '../../Config/PlistConfig';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import type GameMistDataModel from '../../DataModel/GameMistDataModel';
import GameMistCreate from '../../Game/GameMistCreate';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import { type activityItemData } from '../../Config/types';
import RedPointBadgeUICtrl from '../Common/RedPointBadgeUICtrl';
import UIRewardBubbleUICtrl from '../Common/UIRewardBubbleUICtrl';
import UITapDismiss from '../Util/UITapDismiss';
import UIUtil from '../Util/UIUtil';
import GameMistWork from './GameMistWork';
import { formatQuickMergeTip } from './MistQuickMergeTip';
import { getMistDataModel } from './MistUIRoute';

export interface UIGameMistOpenData {
    returnOpenID?: number;
}

export default class UIGameMistUICtrl extends UIComponent {
    gameCreate!: GameMistCreate;
    gameMistWork!: GameMistWork;
    private scoreRewardBubbleCtrl: UIRewardBubbleUICtrl | null = null;
    private scoreRewardId = 0;
    private scoreRewardInfoVisible = false;
    private scoreButtonBaseScale = 1;
    private timeSchedulerRunning = false;
    private timeTick = (): void => { };
    private popupSleepOwned = false;
    private quickMergeLevel = 0;
    private readonly footerX = new Map<cc.Node, number>();

    protected get reverseBoardRows(): boolean {
        return false;
    }

    protected get footerBoardGap(): number | null {
        return null;
    }

    onLoad() {
        super.onLoad();
        const gameModel = DataManager.getInstance().getModel(ModelName.GameMistData) as GameMistDataModel;
        gameModel.setBoardRowsReversed(this.reverseBoardRows);
        this.node.zIndex = LayerZIndex.UIGameMist;
        UIManager.Instance.startPopSleep();
        this.popupSleepOwned = true;
        this.gameMistWork = this.addComponent(GameMistWork);
        if (this.getChildByUrl('quickMerge')) this.initQuickMerge();
        this.AddButtonListener('top/close', this.gameMistWork.onClickClose, this.gameMistWork);
        if (this.getChildByUrl('Bag')) {
            this.AddButtonListener('Bag', this.gameMistWork.onClickBag, this.gameMistWork);
        }
        if (this.getChildByUrl('btnCollection')) {
            this.AddButtonListener('btnCollection', this.gameMistWork.onClickbtnCollection, this.gameMistWork);
            RedPointBadgeUICtrl.regist(
                this.getChildByUrl('btnCollection/red'),
                getMistDataModel(this.node).collectionRedPointName,
            );
            this.addUIEventListener(UIEventName.UIMistCollectionUICtrl_refreshUI, this.refreshCollectionProgress, this);
            this.refreshCollectionProgress();
        }
        if (this.getChildByUrl('btnTask')) {
            this.AddButtonListener('btnTask', this.gameMistWork.onClickbtnTask, this.gameMistWork);
            RedPointBadgeUICtrl.regist(
                this.getChildByUrl('btnTask/red'),
                getMistDataModel(this.node).taskRedPointName,
            );
            this.timeTick = this.refreshTime.bind(this);
            this.refreshTime();
        }
        this.AddButtonListener('btnScore', this.onClickScoreRewardInfo, this);
        this.AddButtonListener('stgh_jfjj_01', this.gameMistWork.onClicbtnScore, this.gameMistWork);
        this.AddButtonListener('top/common_btn_inf01', this.gameMistWork.onClickRule, this.gameMistWork);
        this.adaptGameUI();
        if (this.isPcLayout) {
            cc.view.on('canvas-resize', this.alignFooter, this);
            cc.view.on('design-resolution-changed', this.alignFooter, this);
        } else {
            cc.view.on('canvas-resize', this.refreshPageScale, this);
            cc.view.on('design-resolution-changed', this.refreshPageScale, this);
        }
        this.scoreButtonBaseScale = this.getChildByUrl('btnScore').scaleX;
        this.gameCreate = this.addComponent(GameMistCreate);

        this.addUIEventListener(UIEventName.UIMistGame_setMainUI, this.refreshScoreRewardInfo, this);
        const scoreRewardInfoNode = this.getChildByUrl('info');
        scoreRewardInfoNode.active = false;
        scoreRewardInfoNode.on(cc.Node.EventType.TOUCH_END, this.onClickScoreRewardInfoClose, this);
        this.initCommonTimeFx();
    }

    private initQuickMerge(): void {
        for (const path of ['btnCollection', 'Item', 'Label/itemNum', 'btnTask']) {
            const node = this.getChildByUrl(path);
            this.footerX.set(node, node.x);
        }
        this.AddButtonListener('quickMerge/button', this.onQuickMerge, this);
        this.AddButtonListener('quickMerge/tip', this.toggleQuickMergeTip, this);
        this.addUIEventListener(UIEventName.UIMistGame_quickMergeChanged, this.refreshQuickMerge, this);
        this.refreshQuickMerge();
    }

    private refreshQuickMerge(activityId?: number): void {
        const model = getMistDataModel(this.node);
        if (activityId !== undefined && activityId !== model.activityId) return;
        const info = model.quickMergeInfo;
        const root = this.getChildByUrl('quickMerge');
        const bubble = this.getChildByUrl('quickMerge/bubble');
        const previous = this.quickMergeLevel;
        this.quickMergeLevel = info?.level ?? 0;
        root.active = !!info;
        const item = this.getChildByUrl('Item');
        this.getChildByUrl('Item/Bg').width = info ? 210 : 263;
        const shift = -104 - (this.footerX.get(item) ?? item.x);
        this.footerX.forEach((x, node) => {
            if (!info) node.x = x;
            else if (node.name === 'btnCollection') node.x = -286;
            else if (node.name === 'btnTask') node.x = 251;
            else node.x = x + shift;
        });
        if (!info) {
            bubble.active = false;
            return;
        }
        const progress = this.getChildByUrl('quickMerge/bubble/progress');
        UIUtil.setRichTextString(progress, formatQuickMergeTip(info.level, info.remaining));
        if (info.remaining > 0) {
            if (!previous) this.showQuickMergeTip();
        } else {
            bubble.active = false;
        }
    }

    protected onEnable(): void {
        if (this.quickMergeLevel > 0 && getMistDataModel(this.node).quickMergeInfo?.remaining > 0) {
            this.showQuickMergeTip();
        }
    }

    private toggleQuickMergeTip(): void {
        const bubble = this.getChildByUrl('quickMerge/bubble');
        if (bubble.active) bubble.active = false;
        else this.showQuickMergeTip();
    }

    private showQuickMergeTip(): void {
        const bubble = this.getChildByUrl('quickMerge/bubble');
        bubble.active = true;
        UITapDismiss.bind(bubble, () => { bubble.active = false; }, {
            passThrough: true,
            contentNode: bubble,
            toggleNode: this.getChildByUrl('quickMerge/tip'),
        });
    }

    private onQuickMerge(): void {
        this.getChildByUrl('quickMerge/bubble').active = false;
        this.gameCreate.requestQuickMerge();
    }

    public initData(data?: UIGameMistOpenData): void {
        this.gameMistWork.setReturnOpenID(data?.returnOpenID);
    }

    private refreshCollectionProgress(): void {
        const mistModel = getMistDataModel(this.node);
        const progress = mistModel.getItemPercent();
        UIUtil.setLabelString(
            this.getChildByUrl('btnCollection/jz_pic_textbg01/num'),
            `${progress.index}/${progress.max}`,
        );
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['top/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 0.8);
        }
    }

    private refreshTime(): void {
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const activity = activityModel.getActivityDataMap(getMistDataModel(this.node).activityId) as activityItemData;
        if (!activity) return;

        const currentTime = Date.now() / 1000 + PlayerManager.getInstance().getDiffTime();
        const remaining = activity['end_time'] - currentTime;
        if (remaining <= 0) {
            this.stopTimeTick();
            return;
        }

        const day = Math.floor(remaining / (24 * 3600));
        const hour = Math.floor((remaining - day * 24 * 3600) / 3600);
        const minute = Math.floor((remaining - day * 24 * 3600 - hour * 3600) / 60);
        const second = Math.floor(remaining % 60);
        const timeLabel = this.getChildByUrl('btnTask/common_icon_time/time').getComponent(cc.Label);
        if (day > 0) {
            timeLabel.string = `${day}天${hour}时`;
            this.stopTimeTick();
        } else if (hour > 0) {
            timeLabel.string = `${hour}时${minute}分`;
            this.stopTimeTick();
        } else {
            timeLabel.string = `${minute}分${second}秒`;
            this.startTimeTick();
        }
    }

    private startTimeTick(): void {
        if (!this.timeSchedulerRunning) {
            this.timeSchedulerRunning = true;
            this.schedule(this.timeTick, 1);
        }
    }

    private stopTimeTick(): void {
        if (this.timeSchedulerRunning) {
            this.timeSchedulerRunning = false;
            this.unschedule(this.timeTick);
        }
    }

    protected start() {
        this.initScoreRewardInfo();
    }

    private async initScoreRewardInfo(): Promise<void> {
        const infoNode = this.getChildByUrl('info');
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            UIName.UIRewardBubble,
            cc.Prefab,
        )) as cc.Prefab;
        if (!infoNode || !cc.isValid(infoNode) || !prefab || !cc.isValid(this.node)) return;

        const node = cc.instantiate(prefab);
        node.parent = infoNode;
        node.zIndex = LayerZIndex.Max;
        this.scoreRewardBubbleCtrl = node.addComponent(UIRewardBubbleUICtrl);
        if (getMistDataModel(this.node).activityId === ActivityType.MistBoard2) {
            this.scoreRewardBubbleCtrl.preferredItemAtlas = PlistConfig.synitem4_1.name;
        }
        this.scoreRewardBubbleCtrl.showRewards(false);
        this.refreshScoreRewardInfo(true);
    }

    private onClickScoreRewardInfo(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.scoreRewardInfoVisible = !this.scoreRewardInfoVisible;
        const infoNode = this.getChildByUrl('info');
        infoNode.active = this.scoreRewardInfoVisible;
        if (!this.scoreRewardInfoVisible) {
            this.resetScoreButtonScale();
            this.scoreRewardBubbleCtrl?.showRewards(false);
            return;
        }
        this.refreshScoreRewardInfo(true);
    }

    private resetScoreButtonScale(): void {
        const scoreButton = this.getChildByUrl('btnScore');
        if (!scoreButton || !cc.isValid(scoreButton)) {
            return;
        }
        cc.Tween.stopAllByTarget(scoreButton);
        scoreButton.setScale(this.scoreButtonBaseScale, this.scoreButtonBaseScale);
        this.scheduleOnce(() => {
            if (!cc.isValid(scoreButton)) {
                return;
            }
            cc.Tween.stopAllByTarget(scoreButton);
            scoreButton.setScale(this.scoreButtonBaseScale, this.scoreButtonBaseScale);
        }, 0);
    }

    private onClickScoreRewardInfoClose(event: cc.Event.EventTouch): void {
        event.stopPropagation();
        const infoNode = this.getChildByUrl('info');
        infoNode.active = false;
        this.scoreRewardInfoVisible = false;
        this.resetScoreButtonScale();
        this.scoreRewardBubbleCtrl?.showRewards(false);
    }

    private refreshScoreRewardInfo(force = false): void {
        if (!this.scoreRewardBubbleCtrl) return;

        const model = DataManager.getInstance().getModel(ModelName.GameMistData) as GameMistDataModel;
        const rewardId = (model.reward || []).reduce((maxId, id) => Math.max(maxId, Number(id) || 0), 0) + 1;
        if (!this.scoreRewardInfoVisible || (!force && rewardId === this.scoreRewardId)) return;

        this.scoreRewardId = rewardId;
        const reward = model.jsonService.getTbFogRewardData(rewardId)?.reward;
        if (!reward || reward.length === 0) {
            this.scoreRewardBubbleCtrl.showRewards(false);
            return;
        }

        const infoNode = this.getChildByUrl('info');
        this.scoreRewardBubbleCtrl.showRewards(true, reward, infoNode.convertToWorldSpaceAR(cc.v2()));
    }

    private applyShortPortraitLayout(): void {
        const raisedPaths = ['bg/ccxb_bg2', 'bg/stgh_jdt_line', 'Root/Board', 'Label/length', 'stgh_pic_ttfbg'];
        for (const path of raisedPaths) {
            this.getChildByUrl(path).y += 50;
        }
        this.getChildByUrl('top').y -= 30;
        const topHide = this.getChildByUrl('topHide');
        topHide.y -= 60;
        topHide.setScale(1.1);
        this.getChildByUrl('Label/text').y -= 15;

        const scaledPaths = [
            'top',
            'stgh_jdt_l_off',
            'stgh_jdt_l_on',
            'stgh_jfjj_01',
            'Bag',
            'Item',
            'btnCollection',
            'btnTask',
            'quickMerge',
            'btnScore',
            'Label/itemNum',
            'Label/point',
            'Label/fillRange',
            'Label/text',
            'info',
        ];
        const scale = 0.9;
        const isAppPC = util.isAppPCGame();
        for (const path of scaledPaths) {
            const node = this.getChildByUrl(path);
            if (!node) continue;
            const button = node.getComponent(cc.Button);
            if (button && button.transition === cc.Button.Transition.SCALE) {
                // 初始化时按钮可能正在回弹，先让按钮记录适配后的常态倍率。
                button.transition = cc.Button.Transition.NONE;
                node.setScale(scale);
                button.transition = cc.Button.Transition.SCALE;
            } else {
                node.setScale(scale);
            }
            if (button && isAppPC) {
                // 公共 PC 按钮事件按倍率 1 复位，这里的悬停反馈跟随迷雾布局。
                node.on(cc.Node.EventType.MOUSE_ENTER, () => node.setScale(scale * 1.1), this);
                node.on(cc.Node.EventType.MOUSE_LEAVE, () => node.setScale(scale), this);
            }
        }
    }

    private get isPcLayout(): boolean {
        return util.isAppPCGame() || SDKAdapter.getInstance().isMiniPCGame();
    }

    private alignFooter(): void {
        const footerNodes = ['btnCollection', 'Item', 'Label/itemNum', 'btnTask']
            .map(path => this.getChildByUrl(path))
            .filter((node): node is cc.Node => !!node);
        const boardGap = this.footerBoardGap;
        let offsetY: number;
        if (this.isPcLayout) this.node.getComponent(cc.Widget)?.updateAlignment();
        if (this.isPcLayout && boardGap === null) {
            const clock = this.getChildByUrl('btnTask/common_icon_time');
            const footerBottomY = clock
                ? clock.convertToWorldSpaceAR(cc.v2(0, -clock.height * clock.anchorY)).y
                : Math.min(...footerNodes.map(node => node.getBoundingBoxToWorld().y));
            offsetY = cc.view.getVisibleOrigin().y + 5 - footerBottomY;
        } else {
            const board = this.getChildByUrl('Root/Board');
            board.parent.getComponent(cc.Widget)?.updateAlignment();
            const boardBottom = board.convertToWorldSpaceAR(cc.v2(0, -board.height * board.anchorY));
            const footerTopY = Math.max(...footerNodes.map(node => node.getBoundingBoxToWorld().yMax));
            offsetY = boardBottom.y - (boardGap ?? 0) - footerTopY;
        }
        // itemNum 位于 Label 下，底栏节点使用同一世界坐标位移，保留预制体中的高差。
        for (const node of footerNodes) {
            const position = node.convertToWorldSpaceAR(cc.v2());
            position.y += offsetY;
            node.y = node.parent.convertToNodeSpaceAR(position).y;
        }
        const quickMerge = this.getChildByUrl('quickMerge');
        if (quickMerge) quickMerge.y = this.getChildByUrl('btnTask').y;
    }

    private refreshPageScale(): void {
        const { width, height } = cc.view.getFrameSize();
        const compactFrame = height > 0 && width / height >= 750 / 1334;
        const previousScale = this.node.scaleX;
        this.node.setScale(this.isPcLayout || compactFrame ? 0.95 : 1);
        if (this.footerBoardGap !== null && this.node.scaleX !== previousScale) this.alignFooter();
    }

    private adaptGameUI(): void {
        this.refreshPageScale();
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        if (realSize.height < designHeight && realSize.height > realSize.width) {
            this.applyShortPortraitLayout();
            this.alignFooter();
            return;
        }
        const area = cc.v2(80, 80); //SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const top = this.node.getChildByName('top');
        const LabelText = this.node.getChildByName('Label').getChildByName('text');
        const bottom = this.node.getChildByName('bottom');

        if (bottom) {
            let diffB = 0;
            //竖排
            if (realSize.height > realSize.width) {
                diffB = realSize.height / 2 - bottom.height / 2 - 70;
            } else {
                diffB = 1334 / 2 + bottom.height / 2;
            }
            bottom.setPosition(0, -diffB);
        }
        if (top) {
            let diffT = 0;

            //竖排
            if (realSize.height > realSize.width) {
                diffT = realSize.height / 2 - area.y - top.height / 2 - 20;
            } else {
                diffT = 1334 / 2;
            }
            top.setPosition(0, diffT - 40);
        }
        if (LabelText) {
            let diffT = 0;

            //竖排
            if (realSize.height > realSize.width) {
                diffT = realSize.height / 2 - area.y - top.height / 2 - 20;
            } else {
                diffT = 1334 / 2;
            }
            LabelText.setPosition(0, diffT - 225);
        }
        if (this.isPcLayout) {
            this.alignFooter();
        }
    }

    protected onDestroy(): void {
        cc.view.off('canvas-resize', this.refreshPageScale, this);
        cc.view.off('design-resolution-changed', this.refreshPageScale, this);
        cc.view.off('canvas-resize', this.alignFooter, this);
        cc.view.off('design-resolution-changed', this.alignFooter, this);
        this.stopTimeTick();
        const scoreRewardInfoNode = this.getChildByUrl('info');
        if (scoreRewardInfoNode) {
            scoreRewardInfoNode.off(cc.Node.EventType.TOUCH_END, this.onClickScoreRewardInfoClose, this);
        }
        if (this.popupSleepOwned) {
            this.popupSleepOwned = false;
            UIManager.Instance.endPopSleep();
        }
        super.onDestroy();
    }
}
