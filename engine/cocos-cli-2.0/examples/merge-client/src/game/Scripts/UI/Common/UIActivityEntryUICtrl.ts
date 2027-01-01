import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import { BakingContestMatchState } from '../../DataModel/BakingContestTypes';
import type { GiftRealDataModel, SevenDataModel } from '../../DataModel/GiftDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { IJsonService } from '../../Service/JsonService';
import {
    type activityItemData,
    type CommonHintData,
    type GameActivityEntryData,
    type GiftEntryData,
} from '../../Config/types';
import UICommonHintUICtrl from './UICommonHintUICtrl';
import UIUtil from '../Util/UIUtil';
import { PlistConfig } from '../../Config/PlistConfig';
import { HintType, ServiceName, ModelName } from '../../Config/Constant';

export default class UIActivityEntryUICtrl extends UIComponent {
    private activityModel: ActivityDataModel = DataManager.getInstance().getModel(
        ModelName.ActivityData,
    ) as ActivityDataModel;
    private giftModel: GiftRealDataModel = DataManager.getInstance().getModel(
        ModelName.GiftRealData,
    ) as GiftRealDataModel;
    private sevenModel: SevenDataModel = DataManager.getInstance().getModel(ModelName.SevenData) as SevenDataModel;
    private activity: activityItemData | null = null;
    private giftEntry: GiftEntryData | null = null;
    private sevenRewardSpriteFrame: cc.SpriteFrame | null = null;
    private iconBasePosition: cc.Vec2 | null = null;

    private rankIcon!: cc.Sprite;
    private timeNode!: cc.Node;

    private hintCtrl!: UICommonHintUICtrl;
    private hintData?: CommonHintData;

    private _isViewReady = false;
    private _isDataReady = false;
    private _isHintLoading = false;

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.mainAsset = this.node.addComponent(MainAsset);

        this.rankIcon = this.getChildByUrl('rank').getComponent(cc.Sprite);
        this.timeNode = this.getChildByUrl('time');

        this.addUIEventListener(UIEventName.UIActivity_gameEntryUpdate, this.onGameEntryUpdate, this);
        this.addUIEventListener(UIEventName.UIActivity_updateHint, this.onUpdateHint, this);

        this._isViewReady = true;
        this.refreshUI();
    }

    private onGameEntryUpdate(data: GameActivityEntryData): void {
        if (this.activity && data.activityId === this.activity['id']) {
            this.updateUI();
        }
    }

    private onUpdateHint() {
        this.updateHint();
    }

    public initData(activity: activityItemData) {
        if (!activity) {
            return;
        }

        this.activity = activity;
        this.giftEntry = null;

        this._isDataReady = true;
        this.refreshUI();
    }

    public initGiftData(giftEntry: GiftEntryData) {
        if (!giftEntry) {
            return;
        }

        this.giftEntry = giftEntry;
        this.activity = null;

        this._isDataReady = true;
        this.refreshUI();
    }

    public initSevenRewardData(spriteFrame: cc.SpriteFrame): void {
        this.activity = null;
        this.giftEntry = null;
        this.sevenRewardSpriteFrame = spriteFrame;
        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI() {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        if (this.activity || this.isInfiniteGiftEntry()) {
            this.initHintNode();
        }
        this.updateUI();
    }

    private isInfiniteGiftEntry(): boolean {
        return (
            !!this.giftEntry &&
            !!ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGiftInfiniteByGiftId(this.giftEntry.giftId)
        );
    }

    // 创建红点
    private async initHintNode() {
        if ((!this.activity && !this.isInfiniteGiftEntry()) || this.hintCtrl || this._isHintLoading) {
            return;
        }

        this._isHintLoading = true;
        const activityId = this.activity?.['id'];
        const giftId = this.giftEntry?.giftId;
        const hintNode = this.getChildByUrl('hint');
        try {
            const prefab = await this.mainAsset.getPrefab(UIName.UICommonHint);
            if (
                !prefab ||
                this.activity?.['id'] !== activityId ||
                this.giftEntry?.giftId !== giftId ||
                !cc.isValid(this, true) ||
                !cc.isValid(this.node, true) ||
                !cc.isValid(hintNode, true)
            ) {
                return;
            }

            const node = cc.instantiate(prefab);
            if (node) {
                node.parent = hintNode;
                const ctrl = node.addComponent(UICommonHintUICtrl);
                if (ctrl) {
                    this.hintCtrl = ctrl;
                    this.updateHint();
                }
            }
        } finally {
            this._isHintLoading = false;
        }
    }

    private updateUI() {
        this.updateIcon();
        this.updateRankIcon();
        this.updateHint();
        this.updateCountdown();
    }

    private updateRankIcon() {
        const activity = this.activity;
        const entryData =
            activity && activity['id'] === ActivityType.CoinRace
                ? this.activityModel.getEntryData(activity['id'])
                : undefined;
        this.rankIcon.node.active = !!entryData && entryData.rank > 0;
        if (entryData && entryData.rank > 0) {
            const rankIconName = `common_icon_box_fs0${entryData.rank}`;

            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                rankIconName,
                PlistConfig.activityIcons.name,
            );
            if (spriteFrame && this.rankIcon.spriteFrame !== spriteFrame) {
                this.rankIcon.spriteFrame = spriteFrame;
            }
        }
    }

    // 获取图标名字
    private getIconName(): string {
        if (this.giftEntry) {
            return this.giftEntry.iconName || this.giftModel.getGiftIconName(this.giftEntry.giftId);
        }

        if (!this.activity) {
            return '';
        }

        if (this.activity['id'] === ActivityType.MistBoard2) {
            return 'icon_mwqp_1';
        }

        if (this.activity['id'] === ActivityType.RealPersonPk) {
            const entryData = this.activityModel.getEntryData(this.activity['id']);
            if (entryData && entryData.hasStart) {
                return `sdjs_icon_rk_n0${entryData.rank}`;
            }
            return 'sdjs_icon_rk_no';
        }

        if (this.activity['id'] === ActivityType.BakingContest) {
            const entryData = this.activityModel.getEntryData(this.activity['id'])?.bakingContest;
            if (
                !entryData ||
                entryData.matchState < BakingContestMatchState.Ready ||
                entryData.matchState > BakingContestMatchState.ResultPending
            ) {
                return 'common_icon';
            }

            let ownScore = 0;
            let opponentScore = 0;
            for (const player of entryData.players) {
                if (player.team === 0) {
                    ownScore += player.score;
                } else if (player.team === 1) {
                    opponentScore += player.score;
                }
            }
            return ownScore >= opponentScore ? 'common_icon_1' : 'common_icon_2';
        }

        const activityData = this.activityModel.getActivityData(this.activity['id']);
        if (activityData) {
            return activityData.res;
        }

        return '';
    }

    private updateIcon() {
        const iconNode = this.node.getChildByName('icon');
        if (iconNode) {
            this.updateIconOffset(iconNode);
            if (this.sevenRewardSpriteFrame) {
                const sprite = iconNode.getComponent(cc.Sprite);
                sprite.spriteFrame = this.sevenRewardSpriteFrame;
                iconNode.active = true;
                return;
            }
            const iconName = this.getIconName();
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                iconName,
                PlistConfig.activityIcons.name,
            );
            if (spriteFrame) {
                const sprite = iconNode.getComponent(cc.Sprite);
                if (sprite.spriteFrame !== spriteFrame) {
                    sprite.spriteFrame = spriteFrame;
                }
            }
            iconNode.active = !!spriteFrame;
        }
    }

    private updateIconOffset(iconNode: cc.Node): void {
        if (!this.iconBasePosition) {
            this.iconBasePosition = iconNode.getPosition();
        }

        const activityData = this.activity ? this.activityModel.getActivityData(this.activity['id']) : undefined;
        const values = activityData?.offset?.split(',') || [];
        const offsetX = Number(values[0]);
        const offsetY = Number(values[1]);
        const isValidOffset =
            values.length === 2 &&
            values.every(value => value.trim() !== '') &&
            Number.isFinite(offsetX) &&
            Number.isFinite(offsetY);

        // 每次从初始位置计算，避免刷新累加，并让礼包入口恢复默认位置。
        iconNode.setPosition(
            this.iconBasePosition.x + (isValidOffset ? offsetX : 0),
            this.iconBasePosition.y + (isValidOffset ? offsetY : 0),
        );
    }

    public updateHint() {
        const hintNode = this.getChildByUrl('hint');
        const giftEntry = this.giftEntry;
        if (!this.activity && !this.isInfiniteGiftEntry()) {
            hintNode.active = false;
            return;
        }

        hintNode.active = true;
        if (this.hintCtrl) {
            const hintData: CommonHintData = this.activity
                ? {
                      ...this.activityModel.getCommonHintData(this.activity['id']),
                      num: this.activityModel.getHintNumber(this.activity['id']),
                  }
                : {
                      type: HintType.Sprite,
                      num: giftEntry ? this.giftModel.getHintNumber(giftEntry.giftId) : 0,
                      isJump: true,
                  };
            if (
                !this.hintData ||
                hintData.type !== this.hintData.type ||
                hintData.num !== this.hintData.num ||
                hintData.isJump !== this.hintData.isJump
            ) {
                this.hintData = hintData;
                this.hintCtrl.initData(hintData);
            }
        }
    }

    public updateCountdown() {
        if (!this.timeNode) {
            return;
        }

        if (this.giftEntry) {
            if (this.giftEntry.showCountdown === false) {
                UIUtil.setLabelString(this.timeNode, this.giftEntry.displayName || '');
                return;
            }
            const remainText =
                this.giftEntry.endTime > 0
                    ? util.formatTimeZ(
                          Math.max(0, this.giftEntry.endTime - PlayerManager.getInstance().getCurrentServerTime()),
                          false,
                      )
                    : '';
            UIUtil.setLabelString(this.timeNode, remainText);
            return;
        }

        if (this.sevenRewardSpriteFrame) {
            const remainText =
                this.sevenModel.endTime > 0
                    ? util.formatTimeZ(
                          Math.max(0, this.sevenModel.endTime - PlayerManager.getInstance().getCurrentServerTime()),
                          false,
                      )
                    : '';
            UIUtil.setLabelString(this.timeNode, remainText);
            return;
        }

        if (!this.activity) {
            UIUtil.setLabelString(this.timeNode, '');
            return;
        }

        if (this.activityModel.isPreviewPeriod(this.activity['id'])) {
            const remainText = this.activityModel.getActivityStartRemainText(this.activity['id']);
            UIUtil.setLabelString(this.timeNode, remainText);
            return;
        }

        const remainText = this.activityModel.getActivityEndRemainText(this.activity['id']);
        UIUtil.setLabelString(this.timeNode, remainText);
    }
}
