import { screenInsets } from '@cocos/runtime/web'
import { quietLog } from "../../platform/log";
import { MD5 } from '../../FrameWork/Lib/MD5';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BundleName,
    GameMagic,
    GameState,
    GameType,
    Items,
    ModelLevel,
    NetRequestCode,
    PowerDiamondID,
    SoundID,
    StageSkillItemID,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import GameAction from '../Game/GameAction';
import { GameBlock } from '../Game/GameBlock';
import GameCreate from '../Game/GameCreate';
import GameGuide from '../Game/GameGuide';
import GameRefresh from '../Game/GameRefresh';
import { GameSkill } from '../Game/GameSkill';
import GameTouch from '../Game/GameTouch';
import WorkFlow from '../Game/WorkFlow';
import { BlockManager } from '../Manager/BlockManager';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import {
    ReportLog,
    ReportLogNew,
    type dailyshowResponse,
    type ErrorResponse,
    type ItemUseResponse,
    type MapPlayRewardResponse,
    type shopItemRequest,
    type WinRequest,
    type WinResponse,
} from '../types';

export default class UIGameUICtrl extends UIComponent {
    private readonly casualIdleSeconds = 30;
    private gameCreate!: GameCreate;
    private workFlow = new WorkFlow();
    gameTouch!: GameTouch;
    gameGuide!: GameGuide;
    gameRefresh!: GameRefresh;

    private getGoldInfoPath(): string | null {
        const newPath = 'top/gkInfo/game/goldInfo';
        if (this.getChildByUrl(newPath)) {
            return newPath;
        }
        const legacyPath = 'top/goldInfo';
        return this.getChildByUrl(legacyPath) ? legacyPath : null;
    }

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
            this.adaptMap();
        }
        BlockManager.getInstance().initMap(this.getChildByUrl('map'), 12, 7);
        //
        this.gameTouch = this.addComponent(GameTouch);
        this.workFlow = this.addComponent(WorkFlow);
        this.gameCreate = this.addComponent(GameCreate);
        GameManager.getInstance().gameCreate = this.gameCreate;
        this.gameGuide = this.addComponent(GameGuide);
        this.gameRefresh = this.addComponent(GameRefresh);
        this.addComponent(GameRefresh);
        GameManager.getInstance().gameSkill = this.addComponent(GameSkill);

        this.addComponent(GameAction);
        //
        this.AddDelayButtonListener('top/setBtn', this.onSetBtnClick, this);
        this.AddDelayButtonListener('winBtn', this.onWinBtnClick, this);
        this.AddDelayButtonListener('nextBtn', this.workFlow.onNextClick, this.workFlow);

        this.getChildByUrl('nextBtn').active = false;

        this.AddButtonListener('bottomBtn/bag/timeBtn', this.workFlow.onCoolBtnClick, this.workFlow);
        this.AddButtonListener('bottomBtn/bag/colorBtn', this.workFlow.onColorBtnClick, this.workFlow);
        this.AddButtonListener('bottomBtn/bag/cleanBtn', this.workFlow.onCleanBtnClick, this.workFlow);
        this.AddButtonListener('bottomBtn/bag/rocketBtn', this.workFlow.onRocketBtnClick, this.workFlow);
        this.AddButtonListener('top/gkInfo/restartBtn', this.workFlow.onRestartBtnClick, this.workFlow);
        const goldInfoPath = this.getGoldInfoPath();
        if (goldInfoPath) {
            this.AddButtonListener(goldInfoPath, this.ongoldInfoBtnClick, this);
        }
        this.AddButtonListener('bg2/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg2/sureBtn', this.onSureClick, this);
        this.AddButtonListener('top/tips', this.onClickTips, this);
        this.AddButtonListener('bottomBtn/tip_bgnew5/closeBtn', this.onCancleSkill, this);
        this.AddButtonListener('bottomBtn/tip_bgnew4/closeBtn', this.onCancleSkill, this);
        this.AddButtonListener('bottomBtn/tip_bgnew3/closeBtn', this.onCancleSkill, this);
        //
        this.addUIEventListener(UIEventName.GameCheck, this.onGameCheck, this);
        this.addUIEventListener(UIEventName.SortBlock, this.SortBlock, this);
        this.addUIEventListener(UIEventName.RefreshGold, this.refreshGold, this);
        this.addUIEventListener(UIEventName.UIGame_refreshBagUI, this.refreshBag, this);
        this.addUIEventListener(UIEventName.UIGame_showFail, this.showFail, this);
        this.addUIEventListener(UIEventName.UIGame_restart, this.restart, this);
        this.addUIEventListener(UIEventName.UIGame_exit, this.exitGame, this);
        this.addUIEventListener(UIEventName.UIGame_operation, this.resetCasualIdleTimer, this);
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();
        const bagNode = this.getChildByUrl('bottomBtn/bag');
        bagNode.active = false;
        this.gameCreate.nextMap().then(() => {
            if (bagNode && bagNode.isValid) {
                bagNode.active = true;
            }
        });
        const daily = PlayerManager.getInstance().getDailyshow();

        if (daily && daily['start_stage'] > 0) {
            GameManager.getInstance().start_stage = daily['start_stage'];
        } else {
            GameManager.getInstance().start_stage = 0;
        }
        this.getChildByUrl('2D').active = PlayerManager.getInstance().help === 0;
        this.getChildByUrl('3D').active = PlayerManager.getInstance().help === 1;
        //
        const failUIName = PlayerManager.getInstance().type === GameType.Stage ? UIName.UIStageFail : UIName.UIFail;
        const winUIName = PlayerManager.getInstance().type === GameType.Stage ? UIName.UIStageWin : UIName.UIWin;
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, failUIName, cc.Prefab);
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, winUIName, cc.Prefab);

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
    }

    onEnable() {
        cc.view.on('canvas-resize', this.resizeGame, this);
    }

    onDisable() {
        cc.view.off('canvas-resize', this.resizeGame, this);
    }

    private resizeGame() {
        if (util.isAppPCGame()) return;
        this.node.scale = 1;
        this.adaptUI();
        this.adaptMap();
    }

    protected adaptPC() {
        this.adaptUI();
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;

        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        console.warn('UIGameUICtrl frameSize', frameSize.width, frameSize.height);
        console.warn('UIGameUICtrl realSize', realSize.width, realSize.height);
        console.warn('UIGameUICtrl curDesign', curDesign.width, curDesign.height);
        console.warn('realSize.height <= designHeight', realSize.height, designHeight);
        if (realSize.height <= designHeight) {
            this.node.scale = 0.9;
            BlockManager.getInstance().realHeight = realSize.height - 250;
            if (BlockManager.getInstance().realHeight < 1000) {
                BlockManager.getInstance().realHeight = 1100;
            }
            this.getChildByUrl('top').setPosition(0, 170);
            this.getChildByUrl('bottomBtn').setPosition(0, -30);
            this.getChildByUrl('map').setPosition(10, 20);

            return true;
        }
        BlockManager.getInstance().realHeight = realSize.height - 600;
        if (BlockManager.getInstance().realHeight < 1000) {
            BlockManager.getInstance().realHeight = 1100;
        }

        const area = cc.v2(80, 80); //SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const diffY = realSize.height / 2 - designHeight / 2 - area.y;
        this.getChildByUrl('bottomBtn').setPosition(0, -diffY + area.y);
        this.getChildByUrl('map').setPosition(10, diffY - 50);

        return true;
    }

    restart() {
        this.resetCasualIdleTimer();
        quietLog('restart');
        /*
            【2-结束未过关】定义：弹出复活弹窗，且玩家放弃复活，就是关卡失败了（只是这里UI上，我们不是弹出失败弹窗，而是回到主界面了）
            【3-未结束主动退出】定义： 玩家主动选择返回主界面，或者主动点击重玩。此时没有出现复活弹窗但是关卡结束了。
        */
        if (GameManager.getInstance().state !== GameState.Fail) {
            quietLog('上报');
            const mapID = PlayerManager.getInstance().getMapID();
            GameManager.getInstance().report.mapID = mapID;
            GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
            GameManager.getInstance().report.gkCount = 1;
            GameManager.getInstance().reportNew.pass = 3;
            GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
            GameManager.getInstance().gameResultReport();

            const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
            const token = MD5.getMD5(val);

            const params: WinRequest = {
                'win': 0,
                'token': token,
                'move': GameManager.getInstance().reportNew.Resulte4,
                'count': GameManager.getInstance().blockTotalCount,
                'item1': GameManager.getInstance().reportNew.Field3,
                'item2': GameManager.getInstance().reportNew.Field4,
                'item3': GameManager.getInstance().reportNew.Field5,
                'item4': GameManager.getInstance().reportNew.Field6,
            };

            HttpManager.Instance.request<WinResponse, WinRequest>(
                {
                    msgId: PlayerManager.getInstance().getResultRequestCode(),
                    param: params,
                },
                this._onRestartSuccess.bind(this),
                this._onRestartFailed.bind(this),
            );
        }
        //
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        GameManager.getInstance().restartCount = 0;
        GameManager.getInstance().godAdd = 0;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();
        this.emitUI(UIEventName.clearSelectBlocks);
        this.emitUI(UIEventName.GameRestart);
    }

    _onRestartSuccess(res: WinResponse) {
        util.Log(res);
        if (PlayerManager.getInstance().type !== GameType.Stage) {
            PlayerManager.getInstance().last_win = res['last_win'];
        }
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.dailyshow,
                param: { 'id': 0 },
            },
            this._ondailyshowSuccess.bind(this),
            this._onRestartFailed.bind(this),
        );
    }

    _ondailyshowSuccess(data: dailyshowResponse) {
        PlayerManager.getInstance().setDailyshow(data);
        const daily = PlayerManager.getInstance().getDailyshow();
        if (daily && daily['start_stage'] > 0) {
            GameManager.getInstance().start_stage = daily['start_stage'];
        } else {
            GameManager.getInstance().start_stage = 0;
        }
    }

    _onRestartFailed(res: ErrorResponse) {
        console.error('WinFailed', res);
    }

    exitGame() {
        util.Log('exitGame');
        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 3;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();

        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        const params: WinRequest = {
            'win': 0,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            this._onWinSuccess.bind(this),
            this._onWinFailed.bind(this),
        );
    }

    _onWinSuccess(res: WinResponse) {
        util.Log(res);
        if (PlayerManager.getInstance().type !== GameType.Stage) {
            PlayerManager.getInstance().last_win = res['last_win'];
        }
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        //
        this.exit();
    }

    _onWinFailed(res: ErrorResponse) {
        console.error('WinFailed', res);
        this.exit();
    }

    exit() {
        this.stopCasualIdleTimer();
        GameControl.Instance.reset();
        UIManager.Instance.DestroyUIView(UIName.UIGame);

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    onWinBtnClick() {
        if (this.gameCreate.time < 3) return;
        this.showWin();
    }

    onSetBtnClick() {
        if (this.gameCreate.time < 3) return;
        this.workFlow.onSetBtnClick();
    }

    onCancleSkill() {
        GameManager.getInstance().useBagType = 0;
        BlockManager.getInstance().sortAllBlocks();
        SoundManager.Instance.PlaySound(SoundID.point);
        for (const block of BlockManager.getInstance().mapBlocks) {
            if (!block.name.startsWith('box')) {
                continue;
            }
            block.getComponent(GameBlock).setSelect(false);
        }

        const miaozhuiParent = this.node.getChildByName('map').getChildByName('miaozhuiParent');
        miaozhuiParent.removeAllChildren();

        this.emitUI(UIEventName.refreshBagTip);
    }

    protected start(): void {
        GameManager.getInstance().isFirst = true;
        this.resetCasualIdleTimer();
    }

    private isCasualMode(): boolean {
        return PlayerManager.getInstance().type === GameType.Stage;
    }

    private getCasualIdleTip(): cc.Node | null {
        return this.getChildByUrl('bottomBtn/bag/cleanBtn/tip') || null;
    }

    private hideCasualIdleTip(): void {
        const tip = this.getCasualIdleTip();
        if (tip) {
            tip.active = false;
        }
    }

    private resetCasualIdleTimer(): void {
        this.stopCasualIdleTimer();

        if (this.isCasualMode()) {
            this.scheduleOnce(this.showCasualIdleTip, this.casualIdleSeconds);
        }
    }

    private stopCasualIdleTimer(): void {
        this.unschedule(this.showCasualIdleTip);
        this.hideCasualIdleTip();
    }

    private showCasualIdleTip(): void {
        if (!this.isCasualMode()) {
            return;
        }

        if (PlayerManager.getInstance().getMapID() < ModelLevel.SkillClean) {
            return;
        }

        const state = GameManager.getInstance().state;
        if (state !== GameState.Await && state !== GameState.Start) {
            return;
        }

        const tip = this.getCasualIdleTip();
        if (tip) {
            tip.active = true;
        }
    }

    protected onDestroy(): void {
        this.unschedule(this.showCasualIdleTip);
        super.onDestroy();
    }

    onCloseClick() {
        this.getChildByUrl('bg2').active = false;
        GameManager.getInstance().state = GameState.Start;
        SoundManager.Instance.PlaySound(SoundID.point);
    }
    onSureClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.getInstance().start_stage > 0) {
            this.emitUI(UIControllerName.UIController_uiChallengeFailMain);
        }
        GameManager.getInstance().start_stage = 0;

        if (PlayerManager.getInstance().type !== GameType.Stage) {
            PlayerManager.getInstance().last_win = 0;
        }

        this.getChildByUrl('bg2').active = false;
        if (
            PlayerManager.getInstance().type !== GameType.Stage &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutTime
        ) {
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 2 });
            return;
        }

        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        util.Log('onSureClick ', power, powerTime, curTime);
        if (PlayerManager.getInstance().type !== GameType.Stage && power <= 0 && curTime >= powerTime) {
            let index = 0;
            for (const id of PowerDiamondID) {
                const shopItem = PlayerManager.getInstance().getShopDataItem(id);
                if (!shopItem || shopItem['count'] >= shopItem['max']) {
                    index++;
                    continue;
                }
                this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index, fromData: 'inGame' });
                return;
            }
        }

        GameManager.getInstance().reportNew.Resulte1++;
        this.emitUI(UIEventName.UIGame_AmazingTip);

        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 3;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();
        //
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        GameManager.getInstance().restartCount = 0;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();
        this.emitUI(UIEventName.clearSelectBlocks);
        this.emitUI(UIEventName.GameRestart);

        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        const params: WinRequest = {
            'win': 0,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            this._onRestartSuccess.bind(this),
            this._onRestartFailed.bind(this),
        );
    }

    async _onStageOpSuccess(response: MapPlayRewardResponse) {
        util.Log('stageOp success=', response);

        GameManager.getInstance().reportNew.Resulte1++;
        this.emitUI(UIEventName.UIGame_AmazingTip);

        if (response && response['start_stage']) {
            const daily = PlayerManager.getInstance().getDailyshow();
            daily['start_stage'] = response['start_stage'];
        }

        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        GameManager.getInstance().restartCount = 0;
        this.emitUI(UIEventName.clearSelectBlocks);
        this.emitUI(UIEventName.GameRestart);
    }

    _onStageOpFail(response: ErrorResponse) {
        util.Log('stageOp failed=', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }
    // 打开商城
    private ongoldInfoBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiShopLayer);
    }
    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }
    private _setShopShow(data: Record<number, shopItemRequest>) {
        PlayerManager.getInstance().setShopData(data);
    }

    SortBlock() {
        BlockManager.getInstance().sortAllBlocks();
    }

    onGameCheck() {
        const gdm = BlockManager.getInstance();
        if (gdm.isCleared() && GameManager.getInstance().state !== GameState.Over) {
            cc.warn('game win');
            this.showWin();
        }
    }

    private showWin() {
        this.stopCasualIdleTimer();
        GameManager.getInstance().report.mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().reportNew.pass = 1;
        GameManager.getInstance().report.pass = 1;
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);

        GameManager.getInstance().gameResultReport();

        GameManager.getInstance().state = GameState.Win;
        if (PlayerManager.getInstance().type === GameType.Stage) {
            this.emitUI(UIControllerName.UIController_uiStageWin);
            return;
        }
        this.emitUI(UIControllerName.UIController_uiWin);
    }

    refreshGold() {
        const goldFormat = util.formatNumber(PlayerManager.getInstance().getItemNum(Items.Coin));

        const goldInfoPath = this.getGoldInfoPath();
        if (!goldInfoPath) {
            console.warn('UIGameUICtrl.refreshGold: goldInfo 节点不存在');
            return;
        }
        const goldNumNode = this.getChildByUrl(`${goldInfoPath}/num`);
        if (!goldNumNode) {
            console.warn(`UIGameUICtrl.refreshGold: ${goldInfoPath}/num 节点不存在`);
            return;
        }
        goldNumNode.getComponent(cc.Label).string = goldFormat;
    }

    setNodeOpacity(node: cc.Node, opacity: number) {
        node.opacity = opacity;
        for (const child of node.children) {
            child.opacity = opacity;
        }
    }

    refreshBag() {
        const curLevel = PlayerManager.getInstance().getMapID();
        const isStage = PlayerManager.getInstance().type === GameType.Stage;
        const colorCount = PlayerManager.getInstance().getItemNum(
            isStage ? StageSkillItemID[GameMagic.Color] : Items.Vacuum,
        );
        this.getChildByUrl('bottomBtn/bag/colorBtn/normal/bg/num').getComponent(cc.Label).string =
            colorCount.toString();
        this.getChildByUrl('bottomBtn/bag/colorBtn/normal/add').active = colorCount <= 0;
        this.getChildByUrl('bottomBtn/bag/colorBtn/normal/bg').active = colorCount > 0;
        this.getChildByUrl('bottomBtn/bag/colorBtn/normal').active = curLevel >= ModelLevel.SKillColor;
        this.getChildByUrl('bottomBtn/bag/colorBtn/lock').active = curLevel < ModelLevel.SKillColor;
        //this.getChildByUrl("bottomBtn/bag/colorBtn").getComponent(cc.Button).interactable = GameManager.getInstance().state != GameState.Await;
        //this.getChildByUrl("top/gkInfo/restartBtn").getComponent(cc.Button).interactable = GameManager.getInstance().state != GameState.Await;
        //this.setNodeOpacity(this.getChildByUrl("top/gkInfo/restartBtn"), GameManager.getInstance().state == GameState.Await ? 128 : 255);
        //this.setNodeOpacity(this.getChildByUrl("bottomBtn/bag/colorBtn/normal"), GameManager.getInstance().state == GameState.Await ? 128 : 255);

        const rocketCount = PlayerManager.getInstance().getItemNum(
            isStage ? StageSkillItemID[GameMagic.Rocket] : Items.Rocket,
        );
        this.getChildByUrl('bottomBtn/bag/rocketBtn/normal/bg/num').getComponent(cc.Label).string =
            rocketCount.toString();
        this.getChildByUrl('bottomBtn/bag/rocketBtn/normal/add').active = rocketCount <= 0;
        this.getChildByUrl('bottomBtn/bag/rocketBtn/normal/bg').active = rocketCount > 0;
        this.getChildByUrl('bottomBtn/bag/rocketBtn/normal').active = curLevel >= ModelLevel.SkillRocket;
        this.getChildByUrl('bottomBtn/bag/rocketBtn/lock').active = curLevel < ModelLevel.SkillRocket;
        //this.getChildByUrl("bottomBtn/bag/rocketBtn").getComponent(cc.Button).interactable = GameManager.getInstance().state != GameState.Await;
        //this.setNodeOpacity(this.getChildByUrl("bottomBtn/bag/rocketBtn/normal"), GameManager.getInstance().state == GameState.Await ? 128 : 255);

        const cleanCount = PlayerManager.getInstance().getItemNum(
            isStage ? StageSkillItemID[GameMagic.Clean] : Items.Hammer,
        );
        this.getChildByUrl('bottomBtn/bag/cleanBtn/normal/bg/num').getComponent(cc.Label).string =
            cleanCount.toString();
        this.getChildByUrl('bottomBtn/bag/cleanBtn/normal/add').active = cleanCount <= 0;
        this.getChildByUrl('bottomBtn/bag/cleanBtn/normal/bg').active = cleanCount > 0;
        this.getChildByUrl('bottomBtn/bag/cleanBtn/normal').active = curLevel >= ModelLevel.SkillClean;
        this.getChildByUrl('bottomBtn/bag/cleanBtn/lock').active = curLevel < ModelLevel.SkillClean;
        //this.getChildByUrl("bottomBtn/bag/cleanBtn").getComponent(cc.Button).interactable = GameManager.getInstance().state != GameState.Await;
        //this.setNodeOpacity(this.getChildByUrl("bottomBtn/bag/cleanBtn/normal"), GameManager.getInstance().state == GameState.Await ? 128 : 255);

        const timeBtnCount = PlayerManager.getInstance().getItemNum(Items.Freeze);
        this.getChildByUrl('bottomBtn/bag/timeBtn/normal/bg/num').getComponent(cc.Label).string =
            timeBtnCount.toString();
        this.getChildByUrl('bottomBtn/bag/timeBtn/normal/add').active = timeBtnCount <= 0;
        this.getChildByUrl('bottomBtn/bag/timeBtn/normal/bg').active = timeBtnCount > 0;
        this.getChildByUrl('bottomBtn/bag/timeBtn/normal').active = curLevel >= ModelLevel.SkillTime;
        this.getChildByUrl('bottomBtn/bag/timeBtn/lock').active = curLevel < ModelLevel.SkillTime;
        //this.getChildByUrl("bottomBtn/bag/timeBtn").getComponent(cc.Button).interactable = GameManager.getInstance().state != GameState.Await;
        //this.setNodeOpacity(this.getChildByUrl("bottomBtn/bag/timeBtn/normal"), GameManager.getInstance().state == GameState.Await ? 128 : 255);
    }

    private adaptMap() {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;

        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        util.Log('UIGameUICtrl frameSize', frameSize.width, frameSize.height);
        util.Log('UIGameUICtrl realSize', realSize.width, realSize.height);
        util.Log('UIGameUICtrl curDesign', curDesign.width, curDesign.height);

        if (realSize.height <= designHeight) {
            this.node.scale = 0.9;
            BlockManager.getInstance().realHeight = realSize.height - 250;
            if (BlockManager.getInstance().realHeight < 1000) {
                BlockManager.getInstance().realHeight = 1100;
            }
            const safe = screenInsets();
            const top = safe ? (designHeight / 2 - safe.top) / this.node.scale - designHeight / 2 : 70;
            this.getChildByUrl('top').setPosition(0, top);
            this.getChildByUrl('bottomBtn').setPosition(0, 80);
            this.getChildByUrl('map').setPosition(10, 20);

            return true;
        }
        BlockManager.getInstance().realHeight = realSize.height - 600;
        if (BlockManager.getInstance().realHeight < 1000) {
            BlockManager.getInstance().realHeight = 1100;
        }

        const area = cc.v2(80, 80); //SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const diffY = realSize.height / 2 - designHeight / 2 - area.y;
        const safe = screenInsets();
        if (safe) this.getChildByUrl('top').setPosition(0, Math.min(diffY, (realSize.height - designHeight) / 2 - safe.top));
        this.getChildByUrl('bottomBtn').setPosition(0, -diffY + area.y);
        this.getChildByUrl('map').setPosition(10, diffY - 50);

        return true;
    }

    _onMapPlayRewardSuccess(res: MapPlayRewardResponse) {
        util.Log('MapPlayRewardSuccess', res);
        const add = res['friend_items'] - PlayerManager.getInstance().friend_items;
        PlayerManager.getInstance().friends = res['friends'];
        PlayerManager.getInstance().friend_items = res['friend_items'];
        const names = res['friend_name'];
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIControllerName.UIController_uiShareReward, { 'names': names, 'add': add });
    }
    _onMapPlayRewardFailed(res: ErrorResponse) {
        console.error('MapPlayRewardFailed', res);
    }

    onClickTips() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiJIZHIUnlock, `formGame`);
    }

    showFail() {
        this.stopCasualIdleTimer();
        GameManager.getInstance().state = GameState.Restart;
        this.emitUI(UIControllerName.UIController_uiRestart);
    }
}
