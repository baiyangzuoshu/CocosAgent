import { gameStorage, screenInsets } from '@cocos/runtime/web'
import HttpManager from '../../FrameWork/manager/HttpManager';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    AccountType,
    ArtPath,
    BundleName,
    CasualFreePowerTipEnteredKey,
    GameType,
    Items,
    MaxPowerValue,
    ModelLevel,
    ModelName,
    NetRequestCode,
    SDKState,
    SeverIPs,
    ShareType,
    SoundID,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import GameManager from '../Manager/GameManager';
import DataManager from '../Manager/DataManager';
import JsonManager from '../Manager/JsonManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import SDKAdapter from '../SDKAdapter';
import type {
    chaGuild,
    dailyshowResponse,
    ErrorResponse,
    ItemUseResponse,
    MapPlayRewardRequest,
    MapPlayRewardResponse,
    PlayResponse,
    PlayTestRequest,
    ShopBuyPowerRequest,
    ShopBuyResponse,
    ShopItem,
    shopItemRequest,
    ShopOrderRequest,
    ShopOrderResponse,
    Titem,
} from '../types';
import UIBackUICtrl from './Main/UIBackUICtrl';
import MainMap from './Map/MainMap';
import type GameData from '../DataModel/GameData';

const timeAwait = 1;

export default class UIMainUICtrl extends UIComponent {
    private pendingGuideTargetType: number | undefined;
    private guideSwitch?: cc.Node;
    private guideSwitchMask?: cc.Node;
    private guideSwitchCopy?: cc.Node;
    private guideMode: 'waitForBattle' | 'switch' | 'start' | '' = '';
    private btnAwait = 0;
    private tsMainMap!: MainMap;
    private realHeight = 0;
    private shopId = ''; //商城id
    private TbImage = JsonManager.getInstance().getTbimage(); //头像表
    private difftime!: number;
    private diffDays!: number;
    private powerTime!: number; //体力时间
    private countDownLable!: cc.Label; //体力
    private countDownChallangeLabel!: cc.Label; //挑战赛
    private challangeDiffDays!: number; //挑战赛
    private challangeTime!: number; //挑战赛时间
    private powerWTime!: number; //无限体力时间
    private powerWDiffDays!: number; //无限体力时间差
    private powerWLabel!: cc.Label; //无限体力时间差
    private diffpowerWTime!: number; //无限体力时间差
    private cakeCountDownLabel!: cc.Label;
    private cakePowerTime = 0;
    private cakeDiffDays = 0;
    private cakeDiffTime = 0;
    private updateTime = 0;

    private isBattleTop(): boolean {
        return PlayerManager.getInstance().type === GameType.Battle;
    }

    private getBattleTopNode(path: string): cc.Node {
        return this.getChildByUrl(`top/battle/${path}`);
    }

    private getStageTopNode(path: string): cc.Node {
        return this.getChildByUrl(`top/stage/${path}`);
    }

    private setTopModeVisible() {
        const battle = this.getChildByUrl('top/battle');
        const stage = this.getChildByUrl('top/stage');
        if (battle) battle.active = this.isBattleTop();
        if (stage) stage.active = !this.isBattleTop();
    }

    private canSwitchGameType(): boolean {
        return PlayerManager.getInstance().canSwitchGameType(PlayerManager.getInstance().unlock_other_mode_stage);
    }

    private refreshSwitchGameType(): void {
        const unlockStage = PlayerManager.getInstance().unlock_other_mode_stage;
        const canSwitch = this.canSwitchGameType();
        this.getChildByUrl('bottom/switch').active = canSwitch;

        const player = PlayerManager.getInstance();
        let hasEnteredCasual = gameStorage().getItem(CasualFreePowerTipEnteredKey) === '1';
        if (
            !hasEnteredCasual &&
            !this.isBattleTop() &&
            Number.isFinite(unlockStage) &&
            (player.pass_stage >= unlockStage || player.new_user !== 0)
        ) {
            gameStorage().setItem(CasualFreePowerTipEnteredKey, '1');
            hasEnteredCasual = true;
        }

        const tip = this.getChildByUrl('bottom/switch/tip');
        if (tip) {
            tip.active = false; //canSwitch && hasEnteredCasual && player.pass_casual < unlockStage;
        }
    }

    private refreshRankButton(): void {
        const player = PlayerManager.getInstance();
        const maxLevelID = Math.max(player.getCasualID(), player.getBattleID());
        const unlocked = maxLevelID >= ModelLevel.Rank;
        this.getChildByUrl('bottom/rankBtn/normal').active = unlocked;
        this.getChildByUrl('bottom/rankBtn/lock').active = !unlocked;
    }

    async onLoad() {
        super.onLoad();
        this.setTopModeVisible();
        const accountType = PlayerManager.getInstance().HLDDZ_user.accountType;
        this.getChildByUrl('bottom/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('bottom/shareBtn/wx').active = accountType === AccountType.WeChat;
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptMain();
        }
        this.AddDelayButtonListener('bottom/startBtn', this.clickStartBtn, this);
        this.AddDelayButtonListener('bottom/setBtn', this.clickSetBtn, this);
        this.AddDelayButtonListener('bottom/unionBtn', this.clickUnionBtn, this);
        this.AddDelayButtonListener('bottom/shareBtn', this.clickShareBtn, this);
        this.AddDelayButtonListener('topLeft/backBtn', this.clickBackBtn, this);
        this.AddDelayButtonListener('top/battle/goldBtn/add', this.clickAddGoldBtn, this);
        this.AddDelayButtonListener('top/battle/goldBtn/event', this.clickAddGoldBtn, this); //商城按钮
        this.AddDelayButtonListener('topRight/boxBtn', this.clickBoxBtn, this); //宝箱按钮
        this.AddDelayButtonListener('topLeft/godBtn', this.clickGodBtn, this);
        this.AddDelayButtonListener('bottom/rankBtn', this.clickRankBtn, this);
        this.AddDelayButtonListener('bottom/guide/rankBtn', this.clickRankBtn, this);
        this.AddDelayButtonListener('gk/giftBtn', this.clickGiftBtn, this);
        this.AddDelayButtonListener('topRight/curBtn', this.jumpToMap.bind(this, true), this);

        this.AddDelayButtonListener('bottom/shopBtn', this.clickShopBtn, this); //商城按钮

        this.AddDelayButtonListener('topRight/challengeBtn', this.challengeBtn, this); //连胜挑战按钮
        this.AddDelayButtonListener('bottom/switch/btn', this.clickSwitchBtn, this); //切换模式
        this.AddDelayButtonListener('top/battle/powerBtn/addBtn', this.clickPowerAddBtn, this); //体力增加按钮
        this.AddDelayButtonListener('top/battle/powerBtn/33', this.clickPowerTipBtn, this); //TIP体力
        this.AddDelayButtonListener('top/battle/powerBtn/33/event', this.clickPowerTipBtn, this); //TIP体力
        this.AddDelayButtonListener('top/stage/cakeBtn/addBtn', this.clickCakeBtn, this); //蛋糕增加按钮
        //this.AddDelayButtonListener("top/powerBtn/num", this.clickPowerAddBtn, this); //体力增加按钮

        this.addUIEventListener(UIEventName.UIMain_refreshShareBtn, this.refreshShareBtn, this);
        this.addUIEventListener(UIEventName.UIMain_setPower, this.refreshTopPower, this);
        this.addUIEventListener(UIEventName.UIMain_setMenu, this.refreshTopMenu, this);
        this.addUIEventListener(UIEventName.UIMain_setChallenge, this.HTTPcountDownChallenge, this); //设置连胜挑战
        this.addUIEventListener(UIEventName.removeShopHot, this.removeShopHot, this); //设置连胜挑战
        this.addUIEventListener(UIEventName.UIMain_switchGameType, this.switchGameType, this); //切换 GameType 后刷新
        this.addUIEventListener(UIEventName.UIMain_showStartGuide, this.showStartGuide, this);

        //this.getChildByUrl("gk/giftBtn").active=true;

        this.tsMainMap = this.node.addComponent(MainMap);
        this.tsMainMap.loadTableView(this.realHeight);

        this.getChildByUrl('bottom/startBtn/gk').active =
            PlayerManager.getInstance().getCurrentPassStage() < GameManager.getInstance().maxMapID;
        this.getChildByUrl('bottom/startBtn/gk').getComponent(cc.Label).string =
            `第${PlayerManager.getInstance().getMapID()}关`;
        const shareState =
            PlayerManager.getInstance().type === GameType.Stage
                ? PlayerManager.getInstance().casual_share_game
                : PlayerManager.getInstance().share_game;
        this.getChildByUrl('bottom/shareBtn/hot').active = shareState === 0;

        const curLevel = PlayerManager.getInstance().getMapID();
        this.refreshRankButton();

        const num = PlayerManager.getInstance().auto_count > 10 ? 10 : PlayerManager.getInstance().auto_count;
        this.getChildByUrl('topLeft/godBtn/normal/num').getComponent(cc.Label).string =
            num >= 10 ? '已激活' : `嘉年华${num}/10`;
        this.getChildByUrl('topLeft/godBtn/normal/num').active = num < 10;
        this.getChildByUrl('topLeft/godBtn/normal/acitve').active = num >= 10;
        this.getChildByUrl('topLeft/godBtn').active =
            curLevel > ModelLevel.God && PlayerManager.getInstance().auto_open === 1;
        this.getChildByUrl('topLeft/godBtn/guide').active = PlayerManager.getInstance().auto_guide === 1;
        this.getChildByUrl('topLeft/godBtn/normal/on_s').getComponent(cc.Sprite).fillRange = num / 10;

        this.getChildByUrl('topRight/challengeBtn/normal').active = curLevel >= ModelLevel.Actity;
        this.getChildByUrl('topRight/challengeBtn/lock').active = curLevel < ModelLevel.Actity;
        const chaGuide = PlayerManager.getInstance().chaGuide;
        if (chaGuide === 0 && curLevel >= ModelLevel.Actity) {
            this.getChildByUrl('topRight/challengeBtn/guide').active = true;
            HttpManager.Instance.request<ShopItem, chaGuild>(
                {
                    msgId: NetRequestCode.Guild,
                    param: { 'guild': 1, 'value': 1 },
                },
                this._onChaGuildSuccess.bind(this),
                this._onMapPlayRewardFailed.bind(this),
            );
        }
        const curGK = PlayerManager.getInstance().getMapID();
        const stageGuild = PlayerManager.getInstance().stageGuide;
        if (stageGuild < ModelLevel.Rank && curGK > ModelLevel.Rank) {
            this.getChildByUrl('bottom/guide').active = true;
        }

        //PlayerManager.getInstance().extraStr = 588 + "";
        if (
            PlayerManager.getInstance().extraStr !== '' &&
            PlayerManager.getInstance().extraStr !== `${PlayerManager.getInstance().role_id}`
        ) {
            HttpManager.Instance.request<MapPlayRewardResponse, MapPlayRewardRequest>(
                {
                    msgId: NetRequestCode.MapPlayReward,
                    param: { 'role_id': Number(PlayerManager.getInstance().extraStr), 'id': 0 },
                },
                this._onMapPlayRewardSuccess.bind(this),
                this._onMapPlayRewardFailed.bind(this),
            );
        }
        this.refreshTopMenu();

        this.loadEffect();

        this.getChildByUrl('bottom/unionBtn').active = false; //!SDKAdapter.getInstance().isAppGame();
        this.refreshShareBtn();

        const shopData = PlayerManager.getInstance().getShopData();
        if (shopData) {
            this._setShopShow(shopData);
        } else {
            HttpManager.Instance.request(
                { msgId: NetRequestCode.shopShow, param: {} },
                this._setShopShow.bind(this),
                this._setShopShowFailed.bind(this),
            );
        }

        this.playGodAddAction();

        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.getChildByUrl('bottom/shareBtn').active = false;
            this.getChildByUrl('bottom/setBtn').setPosition(cc.v2(-324, -423));
        }

        if (PlayerManager.getInstance().order_id > 0 && PlayerManager.getInstance().costDiamondType === 0) {
            //补单
            const shop_id = PlayerManager.getInstance().order_id;
            const billNo = PlayerManager.getInstance().order;
            console.warn('补单', PlayerManager.getInstance().order_id, PlayerManager.getInstance().order);

            SDKAdapter.getInstance().HLDDZ_payDiamond(shop_id, billNo, (data: number) => {
                GameManager.getInstance().viewableAdCb();
                if (1 === data) {
                    util.Log('购买成功', shop_id);
                    PlayerManager.getInstance().order_id = 0;
                    GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;
                    this.shopHttpBuy(shop_id.toString(), 1);
                }
            });
        }
        //this.emitUI(UIControllerName.UIController_UIRewardCommon, { type: 2, arr:[{id:10001,num:111},{id:10002,num:111},{id:10003,num:111},{id:10004,num:111},{id:10005,num:111},{id:10006,num:111},{id:10007,num:111},{id:10008,num:111}] });
        //通用奖励
        if (PlayerManager.getInstance().rewardTag > 0) {
            HttpManager.Instance.request<MapPlayRewardResponse, MapPlayRewardRequest>(
                { msgId: NetRequestCode.RewardCommon, param: { 'id': 0, role_id: 0 } },
                this._onRewardCommonSuccess.bind(this),
                this._onMapPlayRewardFailed.bind(this),
            );
        }
        //
        this.switchGameType();
        if (PlayerManager.getInstance().type === GameType.Stage && this.canSwitchGameType()) {
            const gameData = DataManager.getInstance().getModel<GameData>(ModelName.GameData);
            // 老玩家引导等自动切回普通模式后再展示，避免把自动切换当作引导点击。
            if (gameData?.shouldShowOldPlayerModeGuide()) this.guideMode = 'waitForBattle';
            gameData?.netStageMode(GameType.Battle);
        }
        //
        const headArr = PlayerManager.getInstance().getHeadSpriteFrame();
        if (headArr.length === 0) {
            if (SDKAdapter.getInstance().isWebGame()) {
                return;
            }
            //加载头像
            const randomInt = this.generateUniqueRandomByShuffle(60, 0, this.TbImage.length);
            util.Log(randomInt);
            randomInt.forEach((element: number) => {
                LoadRemoteManager.getInstance().loadImage(util.processUrl(this.TbImage[element]['name']));
                PlayerManager.getInstance().setHeadSpriteFrame(util.processUrl(this.TbImage[element]['name']));
                util.Log('加载头像', PlayerManager.getInstance().getHeadSpriteFrame());
            });
        }
    }

    showModeSwitchGuide(fromWin: boolean) {
        const player = PlayerManager.getInstance();
        const gameData = DataManager.getInstance().getModel<GameData>(ModelName.GameData);
        const shouldShow = fromWin ? player.isModeGuideEnabledFor(1) : gameData?.shouldShowOldPlayerModeGuide();
        if (this.guideMode || !shouldShow) return;

        this.guideSwitch = this.getChildByUrl('guideSwitch');
        this.guideSwitchMask = this.getChildByUrl('guideSwitch/mask');
        if (!this.guideSwitch || !this.guideSwitchMask) return;

        const currentType = player.type;
        this.pendingGuideTargetType = currentType === GameType.Stage ? GameType.Battle : GameType.Stage;
        this.guideMode = 'switch';
        this.setupGuideSwitch(currentType);
        this.guideSwitchMask.active = true;
        this.guideSwitchMask.opacity = 200;
        this.bindGuideSwitchEvents(this.guideSwitchMask);
        this.guideSwitch.active = true;
        if (!fromWin) {
            gameData?.markOldPlayerModeGuideShown();
        }
    }

    private bindGuideSwitchEvents(node: cc.Node) {
        node.off(cc.Node.EventType.TOUCH_END, this.onGuideSwitchTouch, this);
        node.on(cc.Node.EventType.TOUCH_END, this.onGuideSwitchTouch, this);
        node.off(cc.Node.EventType.MOUSE_UP, this.onGuideSwitchTouch, this);
        node.on(cc.Node.EventType.MOUSE_UP, this.onGuideSwitchTouch, this);
    }

    private setupGuideSwitch(currentType: number) {
        if (!this.guideSwitch) return;

        const textNode = this.getChildByUrl('guideSwitch/bg/19/text');
        const text = textNode?.getComponent(cc.Label);
        if (text) {
            text.string =
                currentType === GameType.Stage
                    ? '恭喜你解锁了普通模式，\n看看有什么特别吧'
                    : '恭喜你解锁了休闲模式，\n看看有什么特别吧';
        }

        const sourceSwitch = this.getChildByUrl('bottom/switch');
        if (!sourceSwitch) return;

        this.guideSwitchCopy?.destroy();
        this.guideSwitchCopy = cc.instantiate(sourceSwitch);
        this.guideSwitchCopy.name = 'switch';
        this.guideSwitch.addChild(this.guideSwitchCopy);
        const sourceSwitchWorldPosition = sourceSwitch.convertToWorldSpaceAR(cc.Vec2.ZERO);
        this.guideSwitchCopy.setPosition(this.guideSwitch.convertToNodeSpaceAR(sourceSwitchWorldPosition));
        this.guideSwitchCopy.setSiblingIndex(1);
        const guideSwitchButton = this.guideSwitchCopy.getChildByName('btn')?.getComponent(cc.Button);
        if (guideSwitchButton) {
            guideSwitchButton.enabled = false;
        }
        const tip = this.guideSwitchCopy.getChildByName('tip');
        if (tip) tip.active = false;

        this.refreshGuideSwitchMode(currentType);

        const targetName = currentType === GameType.Battle ? 'stageNormal' : 'battleNormal';
        const targetNode = this.guideSwitchCopy.getChildByName(targetName);
        if (!targetNode) return;

        // 让指尖和气泡箭头对准待切换的模式，避开文字。
        const target = this.guideSwitch.convertToNodeSpaceAR(targetNode.convertToWorldSpaceAR(cc.Vec2.ZERO));
        this.getChildByUrl('guideSwitch/shouzhi')?.setPosition(target.x + 75, target.y - 70);
        this.getChildByUrl('guideSwitch/bg')?.setPosition(target.x + 100, target.y + 90);
    }

    showStartGuide() {
        this.guideMode = 'start';
        this.pendingGuideTargetType = undefined;

        this.guideSwitch = this.guideSwitch || this.getChildByUrl('guideSwitch');
        if (!this.guideSwitch) return;

        if (this.guideSwitchCopy) {
            this.guideSwitchCopy.active = false;
        }
        const guideBg = this.getChildByUrl('guideSwitch/bg');
        const guideLabel = this.getChildByUrl('guideSwitch/New Label');
        const hand = this.getChildByUrl('guideSwitch/shouzhi');
        const startBtn = this.getChildByUrl('bottom/startBtn');
        if (guideBg) guideBg.active = false;
        if (guideLabel) guideLabel.active = false;
        if (hand && startBtn) {
            hand.active = true;
            const startBtnWorldPosition = startBtn.convertToWorldSpaceAR(cc.Vec2.ZERO);
            const startBtnPosition = this.guideSwitch.convertToNodeSpaceAR(startBtnWorldPosition);
            hand.setPosition(startBtnPosition.x + 100, startBtnPosition.y - 70);
        }

        this.guideSwitchMask = this.guideSwitchMask || this.getChildByUrl('guideSwitch/mask');
        if (this.guideSwitchMask) {
            // 软引导不显示黑色遮罩，但保留透明点击层拦截点击并关闭引导。
            this.guideSwitchMask.active = true;
            this.guideSwitchMask.opacity = 0;
        }
        const blockInput = this.guideSwitchMask?.getComponent(cc.BlockInputEvents);
        if (blockInput) blockInput.enabled = true;
        if (this.guideSwitchMask) {
            this.bindGuideSwitchEvents(this.guideSwitchMask);
        }
        this.guideSwitch.active = true;
    }

    private refreshGuideSwitchMode(modeType: number) {
        if (!this.guideSwitchCopy) return;

        const stageNode = this.guideSwitchCopy.getChildByName('stage');
        const battleNode = this.guideSwitchCopy.getChildByName('battle');
        if (stageNode) stageNode.active = modeType === GameType.Stage;
        if (battleNode) battleNode.active = modeType === GameType.Battle;
    }

    private onGuideSwitchTouch(event: cc.Event) {
        if (this.guideMode === 'start') {
            event.stopPropagation();
            const startBtn = this.getChildByUrl('bottom/startBtn');
            const point = (event as cc.Event.EventTouch).getLocation();
            const clickStart = !!startBtn && startBtn.getBoundingBoxToWorld().contains(point);
            this.guideMode = '';
            if (this.guideSwitch) {
                this.guideSwitch.active = false;
            }
            if (clickStart) {
                this.clickStartBtn();
            }
            return;
        }

        if (this.guideMode !== 'switch') return;
        event.stopPropagation();
        this.clickSwitchBtn();
    }

    switchGameType(modeSwitched = false) {
        this.setTopModeVisible();
        const isBattle = this.isBattleTop();
        this.getChildByUrl('topRight/challengeBtn').active = isBattle;
        this.getChildByUrl('topLeft/godBtn').active = isBattle;
        this.getChildByUrl('bottom/switch/stage').active = !isBattle;
        this.getChildByUrl('bottom/switch/battle').active = isBattle;
        const boxTitle = this.getChildByUrl('topRight/boxBtn/normal/bg/time');
        if (boxTitle) {
            boxTitle.getComponent(cc.Label).string = '进度奖励';
        }
        this.getChildByUrl('bottom/startBtn/gk').active =
            PlayerManager.getInstance().getCurrentPassStage() < GameManager.getInstance().maxMapID;
        this.getChildByUrl('bottom/startBtn/gk').getComponent(cc.Label).string =
            `第${PlayerManager.getInstance().getMapID()}关`;
        this.refreshGkEditBox();
        this.refreshRankButton();
        this.tsMainMap?.reloadMode();
        if (modeSwitched) {
            this.tsMainMap?.jumpToMap(true, false);
            // 模式切换后重新读取当前模式的资源，避免沿用另一模式的体力/蛋糕显示。
            this.setHTTPPower();
        }
        this.refreshTopMenu();

        if (modeSwitched && isBattle && this.guideMode === 'waitForBattle') {
            this.guideMode = '';
            this.showModeSwitchGuide(false);
            return;
        }

        if (modeSwitched && PlayerManager.getInstance().type === this.pendingGuideTargetType) {
            this.pendingGuideTargetType = undefined;
            this.guideMode = '';
            if (this.guideSwitch) {
                this.guideSwitch.active = false;
            }
            this.emitUI(
                isBattle ? UIControllerName.UIController_UIBattleRule : UIControllerName.UIController_UIStageRule,
            );
        }
    }

    clickSwitchBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const targetType = PlayerManager.getInstance().type === GameType.Stage ? GameType.Battle : GameType.Stage;
        const gameData = DataManager.getInstance().getModel<GameData>(ModelName.GameData);
        if (gameData) {
            gameData.netStageMode(targetType);
        }
    }

    _onRewardCommonSuccess(res: MapPlayRewardResponse) {
        util.Log('_onRewardScoreSuccess', res);
        PlayerManager.getInstance().rewardTag = 0;
        const show = res['show'] || [];
        const arr: { id: number; num: number }[] = [];
        for (const item of show) {
            arr.push({ 'id': item['id'], 'num': item['num'] });
        }
        if (arr.length <= 0) return;
        this.emitUI(UIEventName.UIMain_setMenu);
        this.emitUI(UIControllerName.UIController_UIRewardCommon, { type: 2, 'arr': arr });
    }

    adaptPC() {
        this.adaptMain();
        this.node.scale = 1.2;
        this.getChildByUrl('topRight/boxBtn').active = false;
        this.getChildByUrl('bottom/shareBtn').active = false;
        this.getChildByUrl('bottom/setBtn').setPosition(cc.v2(-325, -423));
    }

    async playGodAddAction() {
        if (GameManager.getInstance().godAdd <= 0) return;
        GameManager.getInstance().godAdd = 0;

        const godnum = this.getChildByUrl('topLeft/godBtn/add/num');
        const godicon = this.getChildByUrl('topLeft/godBtn/add/godicon');
        godicon.getComponent(cc.Animation).play('godAdd');
        godnum.getComponent(cc.Animation).play('godNum');

        const num = PlayerManager.getInstance().auto_count > 10 ? 10 : PlayerManager.getInstance().auto_count;
        if (num <= 0) return;

        this.getChildByUrl('topLeft/godBtn/add').active = num > 0;
        this.getChildByUrl('topLeft/godBtn/normal/num').getComponent(cc.Label).string =
            num >= 10 ? '已激活' : `嘉年华${num - 1}/10`;
        this.getChildByUrl('topLeft/godBtn/normal/num').active = num < 10;
        this.getChildByUrl('topLeft/godBtn/normal/acitve').active = num >= 10;
        this.getChildByUrl('topLeft/godBtn/normal/on_s').getComponent(cc.Sprite).fillRange = (num - 1) / 10;

        await this.delay(0.6);

        this.getChildByUrl('topLeft/godBtn/normal/num').getComponent(cc.Label).string =
            num >= 10 ? '已激活' : `嘉年华${num}/10`;
        this.getChildByUrl('topLeft/godBtn/normal/on_s').getComponent(cc.Sprite).fillRange = num / 10;
    }

    _onChaGuildSuccess() {
        PlayerManager.getInstance().chaGuide = 1;
    }
    //设置商城
    private _setShopShow(data: Record<number, shopItemRequest>) {
        PlayerManager.getInstance().setShopData(data);
        const num = data['10009']['max'] - data['10009']['count'];
        if (num > 0) {
            this.getChildByUrl('bottom/shopBtn/hot').active = !util.isAppPCGame();
        } else {
            this.getChildByUrl('bottom/shopBtn/hot').active = false;
        }
    }

    private removeShopHot() {
        this.getChildByUrl('bottom/shopBtn/hot').active = false;
    }

    clickGiftBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        this.successBuy(10005002);
    }

    private successBuy(shop_id: number) {
        HttpManager.Instance.request<ShopOrderRequest, ShopOrderResponse>(
            {
                msgId: NetRequestCode.ordertoken,
                param: { 'id': Number(shop_id), 'cate': 1 },
            },
            ShopOrderData => {
                GameManager.getInstance().sdkState = SDKState.Diamond;
                const billNo = ShopOrderData['token'];
                util.Log(shop_id, PlayerManager.getInstance().getShopData());
                const price: number = PlayerManager.getInstance().getShopData()[shop_id]['price'][0]['num'];
                util.Log('购买成功', billNo, shop_id, price);
                this.shopHttpBuy(shop_id.toString(), 1);
                this.emitUI(UIEventName.UIMain_setMenu);
            },
            this._setShopShowFailed.bind(this),
        );
    }

    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    private shopHttpBuy(shop_id: string, num: number) {
        this.shopId = shop_id;
        HttpManager.Instance.request<ShopBuyPowerRequest, ShopBuyResponse>(
            {
                msgId: NetRequestCode.shopBuy,
                param: { 'id': Number(shop_id), 'num': num },
            },
            this._onShopBuySuccess.bind(this),
            this._setShopShowFailed.bind(this),
        );
    }

    private _onShopBuySuccess(data: ShopBuyPowerRequest) {
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);

        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }
        //this.httpShop();
        const name: string = PlayerManager.getInstance().getShopData()[Number(this.shopId)]['name'];
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `恭喜获得${name}` });
        this.emitUI(UIEventName.UIShop_setMenu);
        this.emitUI(UIEventName.UIMain_setMenu);
        this.emitUI(UIEventName.UIShopLayer_setMenu);
        this.emitUI(UIEventName.RefreshGold);
    }

    generateUniqueRandomByShuffle(count: number, min: number, max: number) {
        // 1. 创建包含min到max所有数字的数组
        const allNumbers = Array.from({ length: max - min + 1 }, (_, index) => index + min);

        // 2. 使用Fisher-Yates算法洗牌
        for (let i = allNumbers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allNumbers[i], allNumbers[j]] = [allNumbers[j], allNumbers[i]]; // 交换元素
        }

        // 3. 返回前count个数字
        return allNumbers.slice(0, count);
    }
    async loadEffect() {
        const FX_ui_baoxiang = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_baoxiang,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_ui_baoxiangNode = cc.instantiate(FX_ui_baoxiang);
        FX_ui_baoxiangNode.parent = this.getChildByUrl('topRight/boxBtn/normal/openBox');
        FX_ui_baoxiangNode.setPosition(cc.v2(0, 0));

        const FX_ui_yq = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_yq,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_ui_yqNode = cc.instantiate(FX_ui_yq);
        FX_ui_yqNode.parent = this.getChildByUrl('topRight/challengeBtn/normal/39');
        FX_ui_yqNode.setPosition(cc.v2(0, 0));
        FX_ui_yqNode.getComponent(cc.Animation).play('yq');

        const FX_god = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_god,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_godNode = cc.instantiate(FX_god);
        FX_godNode.parent = this.getChildByUrl('topLeft/godBtn/normal/39');
        FX_godNode.setPosition(cc.v2(0, 0));
        FX_godNode.getComponent(cc.Animation).play('jinbi');
    }

    jumpToMap(isCur: boolean) {
        this.onClickTipsFale();
        this.tsMainMap.jumpToMap(isCur);
    }

    private refreshGkEditBox(): void {
        const editBox = this.getChildByUrl('gk/EditBox')?.getComponent(cc.EditBox);
        if (editBox) {
            editBox.string = `${PlayerManager.getInstance().getMapID()}`;
        }
    }

    startTouch() {
        this.getChildByUrl('touch').active = false;
    }

    clickGodBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.getChildByUrl('topLeft/godBtn/guide').active = false;
        this.emitUI(UIControllerName.UIController_UIGodMain);
    }

    clickBoxBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        this.emitUI(UIControllerName.UIController_UIBoxInfo);
    }

    clickCakeBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        this.emitUI(UIControllerName.UIController_UICake);
    }

    async start() {
        const timeLabel = this.getChildByUrl('topLeft/time/num').getComponent(cc.Label);
        timeLabel.string = util.getCurrentTimeString();
        this.getChildByUrl('gk').active = SeverIPs.official !== HttpManager.address;
        const gkEditBox = this.getChildByUrl('gk/EditBox').getComponent(cc.EditBox);
        if (gkEditBox) gkEditBox.string = `${PlayerManager.getInstance().getMapID()}`;

        if (!SDKAdapter.getInstance().isWebGame()) {
            HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                {
                    msgId: PlayerManager.getInstance().getRankRequestCode(),
                    param: { 'id': 1 },
                },
                this._onRankSuccess.bind(this),
                this._onRankFailed.bind(this),
            );
        }
        //初始设置体力
        if (this.isBattleTop()) this.setHTTPPower();
        else {
            this.setStageMenu();
            this.setHTTPPower();
        }
        this.HTTPcountDownChallenge();

        SpriteAtlasManager.getInstance().preloadStageRes(PlayerManager.getInstance().getMapID());
    }

    private setMenu() {
        this.setTopModeVisible();
        const player = PlayerManager.getInstance();

        const goldLabel = this.getBattleTopNode('goldBtn/num').getComponent(cc.Label);
        const goldFormat = util.formatNumber(player.getItemNum(Items.Coin));
        goldLabel.string = goldFormat;
        const powerW = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const serverTime = PlayerManager.getInstance().getServerTime();
        this.diffpowerWTime = PlayerManager.getInstance().getDiffTime();
        if (powerW >= serverTime) {
            this.getBattleTopNode('powerBtn').active = false;
            this.getBattleTopNode('power2Btn').active = true;
            this.powerWLabel = this.getBattleTopNode('power2Btn/countDown').getComponent(cc.Label);
            this.powerWTime = powerW;
            this.diffpowerWTime = PlayerManager.getInstance().getDiffTime();
            this.powerWDiffDays = this.powerWTime - serverTime - 1;
            if (typeof this.powerWDiffDays === 'number' && this.powerWDiffDays > 0) {
                this.unschedule(this.countdownpowerW);
                this.powerWLabel.string = util.timestampToDateTime(this.powerWDiffDays);
                this.schedule(this.countdownpowerW, 1);
            } else {
                this.scheduleOnce(() => {
                    this.setHTTPPower();
                }, 1);
            }
        } else {
            this.getBattleTopNode('powerBtn').active = true;
            this.getBattleTopNode('power2Btn').active = false;
        }
        //const curLevel = PlayerManager.getInstance().getMapID();
        //this.getChildByUrl("topRight/challengeBtn").active = curLevel > ModelLevel.Actity;
    }

    private countdownpowerW() {
        if (typeof this.powerWDiffDays === 'number' && this.powerWDiffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.diffpowerWTime);
            this.powerWDiffDays = this.powerWTime - currentTime;
            this.powerWLabel.string = util.timestampToDateTime(this.powerWDiffDays);
        } else {
            this.unschedule(this.countdownpowerW);
            this.getBattleTopNode('powerBtn').active = true;
            this.getBattleTopNode('power2Btn').active = false;
            this.setHTTPPower();
        }
    }

    challengeShow(data: dailyshowResponse) {
        const tomorrowZeroTimestamp = new Date(new Date().setDate(new Date().getDate() + 1)).setHours(0, 0, 0, 0);
        this.challangeTime = tomorrowZeroTimestamp / 1000;
        const time = PlayerManager.getInstance().getReset_time();
        if (time > PlayerManager.getInstance().getServerTime()) {
            this.challangeTime = time;
            if (data['reward_tag'] === 2) {
                this.getChildByUrl('topRight/challengeBtn/reward').active = true;
            } else {
                this.getChildByUrl('topRight/challengeBtn/reward').active = false;
            }
        } else {
            if (time > 0 && data['start_stage'] === 0) {
                this.getChildByUrl('topRight/challengeBtn/hot').active =
                    ModelLevel.Actity <= PlayerManager.getInstance().getMapID();
            } else {
                this.getChildByUrl('topRight/challengeBtn/hot').active = false;
            }
        }

        this.countDownChallangeLabel = this.getChildByUrl('topRight/challengeBtn/normal/bg/time').getComponent(
            cc.Label,
        );
        const serverTime = PlayerManager.getInstance().getServerTime();
        this.difftime = PlayerManager.getInstance().getDiffTime();
        this.challangeDiffDays = this.challangeTime - serverTime - 1;
        if (typeof this.challangeDiffDays === 'number' && this.challangeDiffDays > 0) {
            this.unschedule(this.countdownChallenge);
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.challangeDiffDays);
            this.schedule(this.countdownChallenge, 1);
        } else {
            this.scheduleOnce(() => {
                this.HTTPcountDownChallenge();
            }, 1);
        }
    }

    private countdownChallenge() {
        if (typeof this.challangeDiffDays === 'number' && this.challangeDiffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.challangeDiffDays = this.challangeTime - currentTime;
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.challangeDiffDays);
        } else {
            this.unschedule(this.countdownChallenge);
            this.HTTPcountDownChallenge();
        }
    }
    HTTPcountDownChallenge() {
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.dailyshow,
                param: { 'id': 0 },
            },
            this.successCountdownChallenge.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
        this.refreshTopMenu();
    }

    private refreshTopMenu() {
        this.refreshSwitchGameType();
        if (this.isBattleTop()) this.setMenu();
        else this.setStageMenu();
    }

    private setStageMenu() {
        this.setTopModeVisible();
        this.setStagePower();
    }

    successCountdownChallenge(data: dailyshowResponse) {
        PlayerManager.getInstance().setReset_time(data['reset_time']);
        PlayerManager.getInstance().setDailyshow(data);
        this.challengeShow(data);
    }

    onEnable() {
        this.adaptMain();
        cc.view.on('canvas-resize', this.adaptMain, this);
    }

    onDisable() {
        cc.view.off('canvas-resize', this.adaptMain, this);
    }

    adaptMain(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);
        // 两种模式都复用现有地图，只重排可视窗口和操作栏。
        this.tsMainMap?.resizeViewport(this.realHeight);
        const extra = (this.realHeight - designHeight) / 2;
        this.getChildByUrl('bottom').setPosition(0, -extra);
        const top = Math.min(Math.max(0, extra - 60), extra - (screenInsets()?.top ?? 0));
        for (const name of ['top', 'topLeft', 'topRight']) {
            this.getChildByUrl(name).setPosition(0, top);
        }
    }

    refreshShareBtn() {
        const player = PlayerManager.getInstance();
        const shareState = player.type === GameType.Stage ? player.casual_share_game : player.share_game;
        this.getChildByUrl('bottom/shareBtn/hot').active = shareState === 0;
    }

    _onMapPlayRewardSuccess(res: MapPlayRewardResponse) {
        util.Log('MapPlayRewardSuccess', res);
        PlayerManager.getInstance().extraStr = '';
        let add = res['remain_item'] || 0;
        if (res['items']) {
            for (const v of res['items']) {
                if (v['id'] === 10010) {
                    add = 4;
                }
            }
        }

        PlayerManager.getInstance().friend_items = res['remain_item'];
        this.emitUI(UIControllerName.UIController_uiShareReward, { 'add': add });
    }
    _onMapPlayRewardFailed(res: ErrorResponse) {
        util.Log('MapPlayRewardFailed', res);
    }

    clickUnionBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.getInstance().sdkState = SDKState.Share;
        GameManager.getInstance().report.shareOpen++;
        SDKAdapter.getInstance().HLDDZ_shareMessage(
            ShareType.Union,
            { realShare: false, rankName: 'stage' },
            (data: number) => {
                GameManager.getInstance().sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                util.Log(data);
                if (data === 0) {
                    util.Log(data);
                } else {
                    util.Log(data);
                }
            },
        );
    }

    clickRankBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        const player = PlayerManager.getInstance();
        const maxLevelID = Math.max(player.getCasualID(), player.getBattleID());
        if (maxLevelID < ModelLevel.Rank) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `通过第${ModelLevel.Rank}关时功能开启` });
            return;
        }
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        util.Log(123);
        const stageGuild = PlayerManager.getInstance().stageGuide;
        if (stageGuild < ModelLevel.Rank && maxLevelID >= ModelLevel.Rank) {
            HttpManager.Instance.request<ShopItem, chaGuild>(
                {
                    msgId: NetRequestCode.Guild,
                    param: { 'guild': 8, 'value': ModelLevel.Rank },
                },
                this._onGuildSuccess.bind(this),
                this._onMapPlayRewardFailed.bind(this),
            );
            this.getChildByUrl('bottom/guide').active = false;
        }

        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiRank);
    }
    _onGuildSuccess() {
        const curLevel = PlayerManager.getInstance().getMapID();
        PlayerManager.getInstance().stageGuide = curLevel;
    }
    clickAddGoldBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiShopLayer);
    }
    clickShopBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiShop);
    }

    clickStartBtn() {
        if (this.guideMode === 'start') {
            this.guideMode = '';
            if (this.guideSwitch) {
                this.guideSwitch.active = false;
            }
        }
        this.onClickTipsFale();
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.getInstance().maxMapID <= PlayerManager.getInstance().getCurrentPassStage()) {
            this.emitUI(UIControllerName.UIController_uiCommon, {
                type: 1,
                texts: ['全部通关', '敬请期待后续关卡更新'],
            });
            return;
        }
        if (SeverIPs.official !== HttpManager.address) {
            const gkEditBox = this.getChildByUrl('gk/EditBox').getComponent(cc.EditBox);
            const mapID = gkEditBox ? Number(gkEditBox.string) : PlayerManager.getInstance().getMapID();
            PlayerManager.getInstance().setMapID(mapID);
        }

        if (PlayerManager.getInstance().type === GameType.Stage) {
            const player = PlayerManager.getInstance();
            if (!player.hasCasualCake()) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '蛋糕不足!' });
                this.emitUI(UIControllerName.UIController_UICake);
                return;
            }
            this.netPlay();
            return;
        }
        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        if (power <= 0 && curTime >= powerTime) {
            this.emitUI(UIControllerName.UIController_UITipPower);
            return;
        }
        if (PlayerManager.getInstance().getMapID() >= ModelLevel.OutTime) {
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 0 });
        } else {
            this.netPlay();
        }
    }

    netPlay() {
        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };

        const msgId = PlayerManager.getInstance().getPlayRequestCode(SeverIPs.official === HttpManager.address);

        HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
            {
                msgId,
                param: params,
            },
            this._onPlaySuccess.bind(this),
            this._onPlayFailed.bind(this),
        );
    }

    _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        UIManager.Instance.DestroyUIView(UIName.UIMain);
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(response: ErrorResponse) {
        console.error('PlayFailed', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    clickPowerAddBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        const myPower = PlayerManager.getInstance().getItemNum(Items.Power);
        const myPower2 = PlayerManager.getInstance().item;
        if (myPower + myPower2 >= MaxPowerValue) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '当前体力已满~' });
            return;
        } else {
            this.emitUI(UIControllerName.UIController_UITipPower, 'fromMain');
        }
    }

    challengeBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        const curLevel = PlayerManager.getInstance().getMapID();
        const dailyshow = PlayerManager.getInstance().getDailyshow();
        const serverTime = PlayerManager.getInstance().getServerTime();
        if (dailyshow['reward_tag'] === 2 && dailyshow['reset_time'] > serverTime) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '已通关挑战！' });
            return;
        }
        if (curLevel < ModelLevel.Actity) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `通过第${ModelLevel.Actity}关时功能开启` });
            return;
        }
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.getChildByUrl('topRight/challengeBtn/guide').active = false;
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.dailyshow,
                param: { 'id': 0 },
            },
            this._ondailyshowSuccess.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
    }

    _ondailyshowSuccess(data: dailyshowResponse) {
        PlayerManager.getInstance().setDailyshow(data);
        if (data['reset_time'] > PlayerManager.getInstance().getServerTime() && data['reward_tag'] !== 2) {
            this.emitUI(UIControllerName.UIController_uiChallengeFail);
            return;
        }
        if (data['start_stage'] === 0 && data['reward_tag'] !== 1) {
            this.emitUI(UIControllerName.UIController_uiChallengeReg);
            return;
        }

        this.emitUI(UIControllerName.UIController_uiChallenge, 'fromMain');
    }

    clickSetBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiSet, { type: 0 });
    }

    clickShareBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        const player = PlayerManager.getInstance();
        const shareState = player.type === GameType.Stage ? player.casual_share_game : player.share_game;
        if (shareState === 1) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '今日已分享' });
            return;
        }
        if (this.btnAwait > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '操作过于频繁，请稍后再试！' });
            return;
        }
        this.btnAwait = timeAwait;
        this.emitUI(UIControllerName.UIController_uiShareTip);
    }

    //获取体力 //等接口 NetRequestCode.MapPlayReward
    setPower(data?: MapPlayRewardResponse) {
        const player = PlayerManager.getInstance();
        const powerTime = Number(data?.['power_time']);
        if (Number.isFinite(powerTime)) {
            player.setPowerTime(powerTime);
        }
        if (!this.isBattleTop()) {
            this.setStagePower();
            return;
        }
        //const on_hook_time = this.globalData[0]["on_hook_time"];
        //const on_hook_max = this.globalData[0]["on_hook_max"];
        const power = player.getItemNum(Items.Power) || 0;
        util.Log('获取体力', power);
        const power2 = PlayerManager.getInstance().item;
        let text;
        if (power2) {
            text = `有${power2}点限时体力即将零点失效`;
        } else {
            text = `每半小时自动恢复一点体力`;
        }

        this.getBattleTopNode('powerBtn/33/bg/text').getComponent(cc.Label).string = text;
        this.getBattleTopNode('power2Btn/33/bg/text').getComponent(cc.Label).string = text;
        this.powerTime = player.getPowerTime() === 0 ? 0 : player.getPowerTime(); // + on_hook_time || 0;
        this.countDownLable = this.getBattleTopNode('powerBtn/countDown').getComponent(cc.Label);
        const maxLabel = this.getBattleTopNode('powerBtn/maxLabel');
        this.getBattleTopNode('powerBtn/num').getComponent(cc.Label).string = `${power + power2}`;
        this.getBattleTopNode('powerBtn/num').active = true;
        maxLabel.active = power + power2 >= MaxPowerValue;
        this.countDownLable.node.active = power + power2 < MaxPowerValue;
        this.getBattleTopNode('powerBtn/addBtn').active = power + power2 < MaxPowerValue;

        const serverTime = player.getServerTime();
        this.difftime = player.getDiffTime();
        this.diffDays = this.powerTime - serverTime - 1;
        if (0 === player.getPowerTime()) {
            return;
        }

        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            this.unschedule(this.countdownInterval);
            this.countDownLable.string = util.timestampToDateTime(this.diffDays);
            this.schedule(this.countdownInterval, 1);
        } else {
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }

    private countdownInterval() {
        if (typeof this.diffDays === 'number' && this.diffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.diffDays = this.powerTime - currentTime;
            this.countDownLable.string = util.timestampToDateTime(this.diffDays);
        } else {
            this.unschedule(this.countdownInterval);
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }

    private refreshTopPower(data?: MapPlayRewardResponse) {
        if (this.isBattleTop()) this.setPower(data);
        else {
            const powerTime = Number(data?.['power_time']);
            if (Number.isFinite(powerTime)) {
                PlayerManager.getInstance().setPowerTime(powerTime);
            }
            this.setStagePower();
        }
    }

    private setStagePower() {
        const player = PlayerManager.getInstance();
        const cakeCount = player.getItemNum(Items.Cake);
        const cakeBtn = this.getStageTopNode('cakeBtn');
        const cake2Btn = this.getStageTopNode('cake2Btn');
        const serverTime = player.getServerTime() || Math.ceil(Date.now() / 1000 + player.getDiffTime());
        const unlimitedCakeTime = Math.max(player.getItemNum(Items.CakeM), player.getItemNum(Items.CakeH));
        const hasUnlimitedCake = unlimitedCakeTime > serverTime;

        cakeBtn.active = !hasUnlimitedCake;
        cake2Btn.active = hasUnlimitedCake;
        if (hasUnlimitedCake) {
            this.unschedule(this.countdownStageCake);
            this.cakePowerTime = unlimitedCakeTime;
            this.cakeDiffTime = player.getDiffTime();
            this.cakeDiffDays = unlimitedCakeTime - serverTime - 1;
            this.cakeCountDownLabel = this.getStageTopNode('cake2Btn/countDown').getComponent(cc.Label);
            if (this.cakeDiffDays > 0) {
                this.cakeCountDownLabel.string = util.timestampToDateTime(this.cakeDiffDays);
                this.schedule(this.countdownStageCake, 1);
            } else {
                this.cakeCountDownLabel.string = util.timestampToDateTime(0);
                this.scheduleOnce(() => {
                    this.setHTTPPower();
                }, 1);
            }
            return;
        }

        const maxLabel = cakeBtn.getChildByName('maxLabel');
        const countDown = cakeBtn.getChildByName('countDown');
        const isFull = cakeCount >= MaxPowerValue;

        this.getStageTopNode('cakeBtn/num').getComponent(cc.Label).string = util.formatNumber(cakeCount);
        maxLabel.active = isFull;
        countDown.active = !isFull;
        this.getStageTopNode('cakeBtn/addBtn').active = !isFull;

        this.cakeCountDownLabel = countDown.getComponent(cc.Label);
        if (isFull) {
            this.unschedule(this.countdownStageCake);
            this.cakeCountDownLabel.string = '';
            return;
        }

        this.cakePowerTime = player.getCasualCakeTime();
        this.cakeDiffTime = player.getDiffTime();
        this.cakeDiffDays = this.cakePowerTime - serverTime - 1;
        if (this.cakePowerTime > serverTime && this.cakeDiffDays > 0) {
            this.unschedule(this.countdownStageCake);
            this.cakeCountDownLabel.string = util.timestampToDateTime(this.cakeDiffDays);
            this.schedule(this.countdownStageCake, 1);
        } else {
            this.unschedule(this.countdownStageCake);
            this.cakeCountDownLabel.string = util.timestampToDateTime(0);
            this.scheduleOnce(() => {
                this.setHTTPPower();
            }, 1);
        }
    }

    private countdownStageCake() {
        if (this.cakePowerTime > 0 && this.cakeDiffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.cakeDiffTime);
            this.cakeDiffDays = this.cakePowerTime - currentTime;
            this.cakeCountDownLabel.string = util.timestampToDateTime(Math.max(0, this.cakeDiffDays));
        } else {
            this.unschedule(this.countdownStageCake);
            this.setHTTPPower();
        }
    }

    //获取体力 //等接口 NetRequestCode.MapPlayReward
    setHTTPPower() {
        HttpManager.Instance.request<MapPlayRewardResponse, ItemUseResponse>(
            {
                msgId: this.isBattleTop() ? NetRequestCode.SetPower : NetRequestCode.stageRestore,
                param: { id: 0 },
            },
            this.setPower.bind(this),
            this._setPowerFailed.bind(this),
        );
    }
    //设置体力失败
    _setPowerFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }

    async clickBackBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBack);
        if (!view) return;
        view.addComponent(UIBackUICtrl);
    }

    _onRankSuccess(res: unknown) {
        const responseData: { own: Titem; all: Titem[] } = res as { own: Titem; all: Titem[] };
        LoadRemoteManager.getInstance().loadImage(util.processUrl(responseData['own']['avatar']));
        for (const v of responseData['all']) {
            LoadRemoteManager.getInstance().loadImage(util.processUrl(v['avatar']));
        }
    }

    _onRankFailed(err: unknown) {
        console.error('RankFailed', err);
    }

    clickPowerTipBtn() {
        if (!this.isBattleTop()) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onClickTipsFale();
        //this.unschedule(this.onClickTipsFale);
        const player = PlayerManager.getInstance();
        const power = player.getItemNum(Items.Power) || 0;
        const power2 = PlayerManager.getInstance().item;
        this.getBattleTopNode('powerBtn/33/bg').active = power < MaxPowerValue;
        if (power2 > 0) {
            this.getBattleTopNode('powerBtn/33/bg').active = true;
        }
        this.getBattleTopNode('power2Btn/33/bg').active = false;

        //this.schedule(this.onClickTipsFale, 3);
    }

    onClickTipsFale() {
        if (this.isBattleTop()) {
            this.getBattleTopNode('powerBtn/33/bg').active = false;
            this.getBattleTopNode('power2Btn/33/bg').active = false;
        }
        //this.unschedule(this.onClickTipsFale);
    }

    update(dt: number) {
        if (this.btnAwait > 0) {
            this.btnAwait -= dt;
        }

        this.updateTime += dt;
        if (this.updateTime >= 60) {
            this.updateTime = 0;
            const timeLabel = this.getChildByUrl('topLeft/time/num').getComponent(cc.Label);
            timeLabel.string = util.getCurrentTimeString();
        }
    }
}
