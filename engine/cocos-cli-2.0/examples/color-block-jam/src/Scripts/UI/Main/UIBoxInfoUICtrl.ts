import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import TableView from '../../../FrameWork/ui/TableView';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    GameType,
    ModelEvent,
    BundleName,
    ArtPath,
    Items,
    SoundID,
    UIControllerName,
    SDKState,
    TipText,
    ModelName,
    UIEventName,
    UIName,
} from '../../Constant';
import type BoxData from '../../DataModel/BoxData';
import type ShopData from '../../DataModel/ShopData';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { WinResponse } from '../../types';

export default class UIBoxInfoUICtrl extends UIPop {
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private itemArr: number[] = [];
    private isStageMode = false;
    private rankScrollViewBaseY = 0;
    private readonly compactRankScrollOffset = 60;
    private TbGlobal = JsonManager.getInstance().getGlobalData(); //全局表
    private TbMap = JsonManager.getInstance().getMapData(); //关卡表
    private TbItems = JsonManager.getInstance().getItemsData(); //道具表
    private rewardAtlas!: cc.SpriteAtlas;
    private rewardAtlasPromise?: Promise<void>;
    private rewardStageId = 0;
    private coolTimeNodes: cc.Node[] = [];
    private coolTimeBaseScales = new Map<cc.Node, number>();
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIBoxInfo);

        this.myScrollView = this.getChildByUrl('rankScrollView').getComponent(cc.ScrollView);
        this.rankScrollViewBaseY = this.myScrollView.node.y;
        this.setBoxMode(PlayerManager.getInstance().type === GameType.Stage, false);
        this.myScrollView.content.removeAllChildren();

        // 绑定按钮事件
        this.AddButtonListener('closeBtn', this.oncloseBtnClick, this);
        this.AddButtonListener('bg3/useBtn', this.onUseBtnClick, this);
        this.AddButtonListener('switch/stageNormal', this.onStageBoxClick, this);
        this.AddButtonListener('switch/gameNormal', this.onBattleBoxClick, this);

        // 监听 TableView 转发的事件（如果需要）
        this.node.on('tableview-item-click', this.onTableViewItemClick, this);
        this.refreshData();
        this._onRankSuccess();

        this.playFX_tongyong_gang();

        this.addUIEventListener(ModelEvent.BoxNetSuccess, this._onBoxSuccess, this);
        this.addUIEventListener(ModelEvent.BoxNetFail, this._onBoxFailed, this);
        this.schedule(this.refreshAdCoolTime, 1);
    }

    private setBoxMode(isStageMode: boolean, refresh = true) {
        this.isStageMode = isStageMode;
        const gameReward = this.getChildByUrl('bg3/game');
        const stageReward = this.getChildByUrl('bg3/stage');
        if (gameReward) {
            gameReward.active = !isStageMode;
        }
        if (stageReward) {
            stageReward.active = isStageMode;
        }
        const gameTitle = this.getChildByUrl('title/gameTitle');
        const stageTitle = this.getChildByUrl('title/stageTitle');
        if (gameTitle) {
            gameTitle.active = !isStageMode;
            const label = gameTitle.getComponent(cc.Label);
            if (label) label.string = '进度奖励';
        }
        if (stageTitle) {
            stageTitle.active = isStageMode;
            const label = stageTitle.getComponent(cc.Label);
            if (label) label.string = '进度奖励';
        }
        const titleLabel = this.getChildByUrl('bg3/title/title')?.getComponent(cc.Label);
        if (titleLabel) {
            titleLabel.string = isStageMode ? '进度奖励' : '进度奖励';
        }
        const unlockStage = PlayerManager.getInstance().unlock_other_mode_stage;
        const canSwitchMode = PlayerManager.getInstance().canSwitchGameType(unlockStage);
        this.getChildByUrl('switch').active = canSwitchMode;
        this.myScrollView.node.y = this.rankScrollViewBaseY + (canSwitchMode ? 0 : this.compactRankScrollOffset);
        if (this.cloneItem && this.cloneItem.isValid) {
            this.cloneItem.destroy();
        }
        const templatePath = isStageMode ? 'rankScrollView/view/content/stage' : 'rankScrollView/view/content/battle';
        const itemTemplate = this.getChildByUrl(templatePath);
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true;
        const stageNormalButton = this.getChildByUrl('switch/stageNormal');
        const stageButton = this.getChildByUrl('switch/stage');
        const battleNormalButton = this.getChildByUrl('switch/gameNormal');
        const battleButton = this.getChildByUrl('switch/battle');
        stageNormalButton.active = !isStageMode;
        stageButton.active = isStageMode;
        battleNormalButton.active = isStageMode;
        battleButton.active = !isStageMode;
        stageNormalButton.getComponent(cc.Button).interactable = !isStageMode;
        battleNormalButton.getComponent(cc.Button).interactable = isStageMode;
        stageButton.getComponent(cc.Button).interactable = false;
        battleButton.getComponent(cc.Button).interactable = false;
        if (refresh) {
            this.refreshData();
            void this._onRankSuccess();
        }
    }

    private onStageBoxClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setBoxMode(true);
    }

    private onBattleBoxClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setBoxMode(false);
    }

    refreshData() {
        this.itemArr = [];
        const max = 5;
        let count = 0;
        const player = PlayerManager.getInstance();
        const passStage = this.isStageMode ? player.pass_casual : player.pass_stage;
        const boxs = this.isStageMode ? player.casualBoxs : player.boxs;
        for (let i = 1; i <= passStage; i++) {
            if (boxs.indexOf(i) !== -1) {
                continue;
            }

            this.itemArr.push(i);
            count++;
            if (count >= max) {
                break;
            }
        }
    }

    async playFX_tongyong_gang() {
        const FX_tongyong_gang = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_gang,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_tongyong_gang);
        fx.parent = this.getChildByUrl('bg3/title');
        fx.setPosition(0, -200, 0);
        fx.getComponent(cc.Animation).play('tongyongg');
        const FX_tongyong_xingxing = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_xingxing,
            cc.Prefab,
        )) as cc.Prefab;
        const fx2 = cc.instantiate(FX_tongyong_xingxing);
        fx2.parent = this.getChildByUrl('bg3/xx');
    }

    onUseBtnClick() {
        this.getChildByUrl('bg3').active = false;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    async _onRankSuccess() {
        if (this.isStageMode) {
            await this.loadRewardAtlas();
        }
        this.myScrollView.content.removeAllChildren();
        this.coolTimeNodes = [];
        this.coolTimeBaseScales.clear();
        const TV = this.myScrollView.node.getComponent(TableView);
        if (TV) {
            TV.destroyEvent();
            this.myScrollView.node.removeComponent(TV);
        }

        const gameTip = this.getChildByUrl('gameTip');
        const stageTip = this.getChildByUrl('stageTip');
        if (gameTip) gameTip.active = !this.isStageMode && this.itemArr.length === 0;
        if (stageTip) stageTip.active = this.isStageMode && this.itemArr.length === 0;
        // 初始化 TableView
        const tableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: 185,
                spacingY: 15,
                spacingX: 0,
                diffY: 0,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );
        this.refreshAdCoolTime();
    }

    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const stageId = res as number;
        const numLabel = node.getChildByName('num')?.getComponent(cc.Label);
        if (this.isStageMode) {
            const stageReward = this.getStageReward(stageId);
            const nameLabel = node.getChildByName('name')?.getComponent(cc.Label);
            const sprite = node.getChildByName('sp')?.getComponent(cc.Sprite);

            if (nameLabel) {
                nameLabel.string = stageReward.itemData?.['name'] || '';
            }
            if (numLabel) {
                // stage/num 是左侧的关卡编号，奖励数量显示在 bg3/stage/num。
                numLabel.string = stageId.toString();
            }
            if (sprite && stageReward.itemData?.['res']) {
                sprite.spriteFrame =
                    this.rewardAtlas?.getSpriteFrame(stageReward.itemData['res']) || sprite.spriteFrame;
            }
        } else if (numLabel) {
            numLabel.string = stageId.toString();
        }
        const btnGray = node.getChildByName('btnGray');
        if (btnGray) {
            btnGray.active = this.isAdLimitReached();
            btnGray.off('click', this.onAdLimitBtnClick, this);
            btnGray.on('click', this.onAdLimitBtnClick, this);
        }
        const coolTime = node.getChildByName('coolTime');
        if (coolTime) {
            this.coolTimeNodes.push(coolTime);
            this.coolTimeBaseScales.set(coolTime, coolTime.scale);
            coolTime.off(cc.Node.EventType.TOUCH_START, this.onCoolTimeTouchStart, this);
            coolTime.off(cc.Node.EventType.TOUCH_END, this.onCoolTimeTouchEnd, this);
            coolTime.off(cc.Node.EventType.TOUCH_CANCEL, this.onCoolTimeTouchEnd, this);
            coolTime.on(cc.Node.EventType.TOUCH_START, this.onCoolTimeTouchStart, this);
            coolTime.on(cc.Node.EventType.TOUCH_END, this.onCoolTimeTouchEnd, this);
            coolTime.on(cc.Node.EventType.TOUCH_CANCEL, this.onCoolTimeTouchEnd, this);
        }
    }

    private async loadRewardAtlas() {
        if (this.rewardAtlas) return;
        if (!this.rewardAtlasPromise) {
            this.rewardAtlasPromise = (async () => {
                this.rewardAtlas = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    'pList/tubiao',
                    cc.SpriteAtlas,
                )) as cc.SpriteAtlas;
            })();
        }
        await this.rewardAtlasPromise;
    }

    private getStageReward(stageId: number) {
        const mapData = this.TbMap.find(item => item['id'] === stageId);
        const reward = mapData?.['reward1']?.[0];
        const itemData = reward ? this.TbItems.find(item => item['id'] === reward['id']) : undefined;
        return { reward, itemData };
    }

    private updateStageRewardPopup() {
        const stageReward = this.getStageReward(this.rewardStageId);
        const rewardNode = this.getChildByUrl('bg3/stage');
        const sprite = rewardNode?.getChildByName('sp')?.getComponent(cc.Sprite);
        const numLabel = rewardNode?.getChildByName('num')?.getComponent(cc.Label);

        if (sprite && stageReward.itemData?.['res']) {
            sprite.spriteFrame = this.rewardAtlas?.getSpriteFrame(stageReward.itemData['res']) || sprite.spriteFrame;
        }
        if (numLabel) {
            numLabel.string = stageReward.reward ? `x${stageReward.reward['num']}` : '';
        }
    }

    private onCoolTimeTouchStart(event: cc.Event.EventTouch): void {
        const node = event.currentTarget as cc.Node;
        if (!node) return;
        const baseScale = this.coolTimeBaseScales.get(node) ?? node.scale;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .to(0.1, { scale: baseScale * 1.2 })
            .start();
    }

    private onCoolTimeTouchEnd(event: cc.Event.EventTouch): void {
        const node = event.currentTarget as cc.Node;
        if (!node) return;
        const player = PlayerManager.getInstance();
        const adLimitReached = this.isAdLimitReached();
        const remain = player.adCoolTime - this.getServerTime();
        if (!adLimitReached && remain > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text: `需要等待${Math.floor(remain / 60)}分${Math.ceil(remain % 60)}秒后才能继续看广告哦`,
            });
        }
        const baseScale = this.coolTimeBaseScales.get(node) ?? node.scale;
        cc.Tween.stopAllByTarget(node);
        cc.tween(node).to(0.1, { scale: baseScale }).start();
    }

    private isAdLimitReached(): boolean {
        return PlayerManager.getInstance().ad > this.TbGlobal[0]['ad_max'];
    }

    private onAdLimitBtnClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
    }

    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(itemId: number, node: cc.Node) {
        util.Log(itemId, node);
        SoundManager.Instance.PlaySound(SoundID.point);
        const stageId = this.itemArr[itemId];
        if (stageId === undefined) {
            return;
        }
        const player = PlayerManager.getInstance();
        if (this.isAdLimitReached()) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        const coolTime = player.adCoolTime - this.getServerTime();
        if (coolTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text: `需要等待${Math.floor(coolTime / 60)}分${Math.ceil(coolTime % 60)}秒后才能继续看广告哦`,
            });
            return;
        }
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        cc.tween(node.getChildByName('btn_guankan_blu'))
            .to(0.15, { scale: 0.9 })
            .to(0.15, { scale: 0.8 })
            .call(() => {
                SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
                    SoundManager.Instance.ResumeMusic();
                    GameManager.getInstance().sdkState = SDKState.None;
                    console.warn('看完广告', data);
                    if (1 === data) {
                        GameManager.getInstance().reportNew.trueAdCount++;
                        GameManager.getInstance().report.adCount++;
                        GameManager.getInstance().gameADCount++;
                        GameManager.getInstance().reportADCount++;

                        (DataManager.getInstance().getModel(ModelName.ShopData) as ShopData).requestAdCooldown();
                        DataManager.getInstance().queryViewableAdCount();

                        this.scheduleOnce(() => {
                            const currentIndex = this.itemArr.indexOf(stageId);
                            if (currentIndex !== -1) {
                                this.itemArr.splice(currentIndex, 1);
                            }
                            this.netBox(stageId);
                        }, 1.0);
                    } else if (data < 0) {
                        if (-1 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                        } else if (-2 === data || -3 === data) {
                            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                        }
                    }
                });
            })
            .start();
    }

    private getServerTime(): number {
        const player = PlayerManager.getInstance();
        return player.getCurrentServerTime();
    }

    private refreshAdCoolTime() {
        const player = PlayerManager.getInstance();
        const remain = player.adCoolTime - this.getServerTime();
        const adLimitReached = this.isAdLimitReached();
        this.coolTimeNodes.forEach(node => {
            const showCoolTime = remain > 0 && !adLimitReached;
            node.active = showCoolTime;
            const button = node.parent?.getChildByName('btn_guankan_blu');
            if (button) button.active = !showCoolTime && !adLimitReached;
            const btnGray = node.parent?.getChildByName('btnGray');
            if (btnGray) btnGray.active = adLimitReached;
            if (showCoolTime) {
                node.getChildByName('num').getComponent(cc.Label).string = `${Math.floor(remain / 60)}:${Math.ceil(
                    remain % 60,
                )
                    .toString()
                    .padStart(2, '0')}`;
            }
        });
    }

    netBox(id: number) {
        this.rewardStageId = id;
        const boxData = DataManager.getInstance().getModel(ModelName.BoxData) as BoxData;
        boxData.netBox(id, this.isStageMode);
    }

    async _onBoxSuccess(data?: unknown) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        if (this.isStageMode) {
            await this.loadRewardAtlas();
            this.updateStageRewardPopup();
        }
        if (this.isStageMode && data) {
            const response = data as WinResponse;
            const cake = (response['show'] || []).find(item => item['id'] === Items.Cake);
            const cakeNumLabel = this.getChildByUrl('bg3/stage/New Label')?.getComponent(cc.Label);
            if (cake && cakeNumLabel) {
                cakeNumLabel.string = `x${cake['num']}`;
            }
        }
        this.getChildByUrl('bg3').active = true;

        this.emitUI(UIEventName.UIMain_setMenu);
        if (0 === this.itemArr.length) {
            this.refreshData();
        }
        this._onRankSuccess();
    }

    _onBoxFailed() {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
