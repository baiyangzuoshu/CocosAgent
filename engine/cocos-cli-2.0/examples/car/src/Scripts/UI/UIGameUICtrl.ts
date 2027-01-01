import { quietLog } from "../../platform/log";
import { MD5 } from '../../FrameWork/Lib/MD5';
import { util } from '../../FrameWork/Utils/util';
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import {
    BundleName,
    CarState,
    ErrorCode,
    GameMagic,
    GameState,
    Gold,
    ItemType,
    MapMiddle,
    MaxEnery,
    NetRequestCode,
    ParkState,
    SDKState,
    ShareType,
    SoundID,
    StageType,
    TableName,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
    WallType,
} from '../Constant';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import Car from '../Map/Car';
import Map from '../Map/Map';
import MapCar from '../Map/MapCar';
import MapPark from '../Map/MapPark';
import MapPass from '../Map/MapPass';
import MapWall from '../Map/MapWall';
import SDKAdapter from '../SDKAdapter';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import { LoginRequest } from '../requests/LoginRequest';
import type { ItemUseResponse, VipData, WorldCar } from '../types';
import {bindParking,takeParking,type ParkingSave} from '../../platform/local'

bindParking(()=>{
    const map=MapManager.Instance, game=GameManager.Instance
    if(!map?.passMap.length || !map.activeCars.length || game?.state!==GameState.Start)return
    const queue=map.passMap.map(n=>n.getComponent(MapPass).getType())
    const vehicles=map.activeCars.map(n=>{
        const car=n.getComponent(MapCar)
        return {id:car.getID(),color:car.getColor(),loaded:car.getCurpass(),
            slot:car.isPark()&&!car.isBusy()?car.ParkIndex():0}
    })
    // 行驶中的车辆从出发位继续。引导仍指向首辆未出发车辆。
    const guide=vehicles.findIndex(c=>!c.loaded&&!c.slot)+1
    return {vehicles,queue,guide:guide||5,moves:game.carGoCount}
})

function validParking(board:ParkingSave, cars:cc.Node[]) {
    if(!Array.isArray(board.vehicles)||board.vehicles.length!==cars.length||
        !Array.isArray(board.queue)||!board.queue.length||!Number.isInteger(board.guide)||
        board.guide<1||board.guide>cars.length+1||!Number.isSafeInteger(board.moves)||board.moves<0)return false
    const seats:number[]=[], slots=new Set<number>()
    for(const [i,n] of cars.entries()){
        const car=n.getComponent(MapCar), s=board.vehicles[i]
        if(!s||s.id!==car.getID()||s.color!==car.getColor()||!Number.isInteger(s.loaded)||
            s.loaded<0||s.loaded>car.getMaxpass()||!Number.isInteger(s.slot)||s.slot<0||s.slot>7||
            (s.slot && (slots.has(s.slot)||s.loaded===car.getMaxpass()))||
            (!s.slot && s.loaded && s.loaded!==car.getMaxpass()))return false
        if(s.slot)slots.add(s.slot)
        for(let j=s.loaded;j<car.getMaxpass();j++)seats.push(s.color)
    }
    return seats.length===board.queue.length && board.queue.every(c=>Number.isInteger(c)) &&
        seats.sort().join()===board.queue.slice().sort().join()
}
import UIADShareTipCtrl from './UIADShareTipCtrl';
import UIBagTipUICtrl from './UIBagTipUICtrl';
import UIEneryTipCtrl from './UIEneryTipCtrl';
import UIGameGoodUICtrl from './UIGameGoodUICtrl';
import UIParkTipUICtrl from './UIParkTipUICtrl';
import UIRewardInfoUICtrl from './UIRewardInfoUICtrl';
import UISetUICtrl from './UISetUICtrl';

const BAGState = {
    None: 0,
    Close: 1,
    Open: 2,
};

export default class UIGameUICtrl extends UIComponent {
    private mapRoot!: cc.Node;
    private tsMap!: Map;

    private lockNode!: cc.Node;
    private cleanNode!: cc.Node;
    private goldNode!: cc.Node;
    private gkNode!: cc.Node;
    private gkNumNode!: cc.Node;
    private passNumNode!: cc.Node;
    private specialNode!: cc.Node;
    private sortNode!: cc.Node;
    private myProgressBar!: cc.Node;
    private myPercent!: cc.Node;
    private nongmin_banyuna!: cc.Node;
    private nongmin_banyunb!: cc.Node;
    private nongmin_lose!: cc.Node;
    private nongmin_win!: cc.Node;
    private nongmin!: cc.Node;
    private bagState: number = BAGState.None;
    private liveRoot!: cc.Node;
    private FX_fuhuoClone!: cc.Node;
    private FX_fuhuobClone!: cc.Node;
    private tipNode!: cc.Node;
    private tipWarn!: cc.Node;
    private tipOverNode!: cc.Node;
    private coinNode!: cc.Node;
    private addNode!: cc.Node;
    private moneyNode!: cc.Node;
    private canNode!: cc.Node;
    private canSpNode!: cc.Node;
    private newNode!: cc.Node;
    private bagCleanNode!: cc.Node;
    private btnAwait = 0;
    private bagUI!: cc.Node;
    private selectedPark!: cc.Node;

    private awaitTime = 20;
    private awaitInvertal = 0.3;
    private firstCarTime = 0;

    private specialGoodX = 0;
    private bagX = 0;
    expStrategy = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();

        this.adaptUI();
        if (util.isAppPCGame()) {
            this.adaptPC();
        }

        this.specialGoodX = this.getChildByUrl('node/leftBottom/specialGood').x;
        this.bagX = this.getChildByUrl('node/rightBottom/6').x;
        this.expStrategy = PlayerManager.Instance.expStrategy;
        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.expStrategy = 3;
        }
        this.initUI();
        this.refreshGK();
        this.refreshBagUI();
        this.refreshBagState(BAGState.Close);
        this.registerTouchEvent();
        this.playStartAction();
        this.refreshEneryui();

        this.AddDelayButtonListener('node/rightBottom/6/bg/refreshBtn', this.refreshClickEvent, this);
        this.AddDelayButtonListener('node/rightBottom/6/bg/clearBtn', this.cleanClickEvent, this);
        this.AddDelayButtonListener('node/rightBottom/6/bg/sortBtn', this.sortClickEvent, this);

        this.AddDelayButtonListener('node/rightBottom/6/leftBtn', this.bagleftClickEvent, this);
        this.AddDelayButtonListener('node/rightBottom/6/rightBtn', this.bagrightClickEvent, this);
        this.AddButtonListener('node/leftTop/exitBtn', this.exitClickEvent, this);
        this.AddButtonListener('node/rightTop/exitBtn', this.exitClickEvent, this);
        this.AddMOUSEListener('node/rightTop/enery', this.eneryClickEvent, this.eneryTimeClickEvent, this);

        this.AddDelayButtonListener('node/leftBottom/specialGood', this.specialGoodClickEvent, this);

        if (util.isAppPCGame()) {
            this.AddDelayButtonListener('node/Parking/park5', this.parkPCClickEvent, this);
            this.AddDelayButtonListener('node/Parking/park6', this.parkPCClickEvent, this);
            this.AddDelayButtonListener('node/Parking/park7', this.parkPCClickEvent, this);

            LoginRequest.requestStart(
                { msgId: NetRequestCode.RestoreEnergy, token: LoginRequest.token, param: {} },
                this._onRestoreEnergySuccess.bind(this),
                this._onRestoreEnergyFailed.bind(this),
            );
        } else {
            this.AddDelayButtonListener('node/Parking/park5', this.parkClickEvent, this);
            this.AddDelayButtonListener('node/Parking/park6', this.parkClickEvent, this);
            this.AddDelayButtonListener('node/Parking/park7', this.parkClickEvent, this);
        }

        this.AddDelayButtonListener('node/ui/modelBtn', this.switchModel, this);

        this.addUIEventListener(UIEventName.UIGame_nextMap, this.playStartAction, this);
        this.addUIEventListener(UIEventName.UIGame_refreshPassNum, this.refreshTotalPass, this);
        this.addUIEventListener(UIEventName.UIGame_refreshGold, this.refreshGold, this);
        this.addUIEventListener(UIEventName.UIGame_refreshPercent, this.refreshPercent, this);
        this.addUIEventListener(UIEventName.UIGame_bagrightClickEvent, this.bagrightClickEvent, this);
        this.addUIEventListener(UIEventName.UIGame_playBanyuna, this.playBanyuna, this);
        this.addUIEventListener(UIEventName.UIGame_playBanyunb, this.playBanyunb, this);
        this.addUIEventListener(UIEventName.UIGame_playBanyunlose, this.playBanyunlose, this);
        this.addUIEventListener(UIEventName.UIGame_playBanyunwin, this.playBanyunwin, this);
        this.addUIEventListener(UIEventName.UIGame_playNongmin, this.playNongmin, this);
        this.addUIEventListener(UIEventName.UIGame_playLiveAction, this.playLiveAction, this);
        this.addUIEventListener(UIEventName.UIGame_playTipAction, this.playTipAction, this);
        this.addUIEventListener(UIEventName.UIGame_playOverTipAction, this.playOverTipAction, this);
        this.addUIEventListener(UIEventName.UIGame_showFail, this.showFail, this);
        this.addUIEventListener(UIEventName.UIGame_showWin, this.showWin, this);
        this.addUIEventListener(UIEventName.UIGame_restartGame, this.restartGame, this);
        this.addUIEventListener(UIEventName.UIGame_addCoin, this.addCoin, this);
        this.addUIEventListener(UIEventName.UIGame_moneyAction, this.moneyAction, this);
        this.addUIEventListener(UIEventName.UIGame_checkPass, this.checkPass, this);
        this.addUIEventListener(UIEventName.UIGame_refreshBagUI, this.refreshBagUI, this);
        this.addUIEventListener(UIEventName.UIGame_refreshAction, this.refreshAction, this);
        this.addUIEventListener(UIEventName.UIGame_refreshSpecialGKTip, this.refreshSpecialGKTip, this);
        this.addUIEventListener(UIEventName.UIGame_playTipWarn, this.playTipWarn, this);
        this.addUIEventListener(UIEventName.UIGame_closeAllUI, this.closeAllUI, this);
        this.addUIEventListener(UIEventName.UIGame_refreshAllCarColor, this.refreshAllCarColor, this);
        this.addUIEventListener(UIEventName.UIGame_refreshModel, this.refreshModel, this);
        this.addUIEventListener(UIEventName.UIGame_refreshCarPark, this.refreshCarPark, this);
        this.addUIEventListener(UIEventName.UIGame_refreshShareCar, this.refreshShareCar, this);
        this.addUIEventListener(UIEventName.UIGame_refreshEneryui, this.refreshEneryui, this);
    }

    eneryClickEvent() {
        this.getChildByUrl('node/rightTop/eneryTime').active = true;
    }
    eneryTimeClickEvent() {
        this.getChildByUrl('node/rightTop/eneryTime').active = false;
    }

    private refreshEneryui() {
        const eneryNum = this.getChildByUrl('node/rightTop/enery/num').getComponent(cc.Label);
        const eneryTimeNum = this.getChildByUrl('node/rightTop/eneryTime/num').getComponent(cc.Label);
        eneryNum.string = `${PlayerManager.Instance.pcEnergy}/${MaxEnery}`;

        this.getChildByUrl('node/rightTop/eneryTime/num').active = PlayerManager.Instance.pcEnergy < MaxEnery;
        this.getChildByUrl('node/rightTop/eneryTime/info').active = PlayerManager.Instance.pcEnergy >= MaxEnery;
        if (PlayerManager.Instance.pcEnergy >= MaxEnery) {
            return;
        }
        // 获取小时和分钟
        const refreshTime = 60 * 60;
        const time = util.clamp(
            refreshTime * 2 - HttpRequest.time + PlayerManager.Instance.timeEnergy + 1,
            0,
            refreshTime * 2,
        );
        const hours = Math.floor(time / refreshTime);
        const minutes = Math.floor((time - hours * refreshTime) / 60);
        const tt = Math.floor(time - hours * refreshTime - minutes * 60);

        // 格式化为两位数，比如 9 要显示为 09
        const hoursStr = hours < 10 ? `0${hours}` : hours.toString();
        const minutesStr = minutes < 10 ? `0${minutes}` : minutes.toString();
        const ttStr = tt < 10 ? `0${tt}` : tt.toString();

        // 拼接成 "HH:mm"
        const timeStr = `${hoursStr}:${minutesStr}:${ttStr}`;

        eneryTimeNum.string = timeStr;

        if (time <= 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.RestoreEnergy, token: LoginRequest.token, param: {} },
                this._onRestoreEnergySuccess.bind(this),
                this._onRestoreEnergyFailed.bind(this),
            );
        }
    }

    _onRestoreEnergyFailed() {
        util.Log('_onRestoreEnergyFailed');
    }

    _onRestoreEnergySuccess(res: unknown) {
        util.Log(res);

        const responseData: { energy: number; power_time: number } = res as { energy: number; power_time: number };
        PlayerManager.Instance.pcEnergy = responseData['energy'];
        PlayerManager.Instance.timeEnergy = responseData['power_time'];
    }

    protected adaptPC() {
        this.node.scale = 1.0;
        this.node.setContentSize(cc.size(1668, 900));
        this.getChildByUrl('node').setContentSize(cc.size(1668, 900));
        this.getChildByUrl('node/ui/modelBtn').setPosition(cc.v2(-650, -14.797));
        this.getChildByUrl('node').setPosition(cc.v2(0, -70));
        this.getChildByUrl('node/ui/gk').setPosition(cc.v2(-554, 220));

        this.getChildByUrl('node/leftBottom/specialGood').setPosition(cc.v2(-750, -277));
        this.getChildByUrl('node/rightBottom/6').setPosition(cc.v2(750, -140));

        this.getChildByUrl('node/Parking/park5/lock').active = false;
        this.getChildByUrl('node/Parking/park5/pc').active = true;
        this.getChildByUrl('node/Parking/park6/lock').active = false;
        this.getChildByUrl('node/Parking/park6/pc').active = true;
        this.getChildByUrl('node/Parking/park7/lock').active = false;
        this.getChildByUrl('node/Parking/park7/pc').active = true;

        this.getChildByUrl('node/leftTop/exitBtn').active = false;
        this.getChildByUrl('node/rightBottom/6/leftBtn').active = false;
        this.getChildByUrl('node/rightBottom/6/rightBtn').active = false;
    }

    switchModel() {
        GameManager.Instance.gameHelp = !GameManager.Instance.gameHelp;
        this.refreshModel();
    }

    refreshModel() {
        this.getChildByUrl('node/ui/modelBtn/selected').active = GameManager.Instance.gameHelp;
        this.getChildByUrl('node/ui/modelBtn/unselected').active = !GameManager.Instance.gameHelp;
        for (const car of MapManager.Instance.activeCars) {
            const ts = car.getComponent(Car);
            ts.setNodeAngle(car.angle, GameManager.Instance.gameHelp);
        }
    }

    refreshAllCarColor() {
        this.getChildByUrl('node/ui/modelBtn').active = PlayerManager.Instance.help;
        GameManager.Instance.gameHelp = PlayerManager.Instance.help;
        quietLog('GameManager.Instance.gameHelp=', GameManager.Instance.gameHelp);

        this.refreshModel();
    }

    closeAllUI() {
        UIManager.Instance.DestroyUIView(UIName.UIBagTip);
        UIManager.Instance.DestroyUIView(UIName.UIGameGood);
    }

    initNewAction() {
        const quanNode = this.getChildByUrl('node/new/guide/quan');
        const szNode = this.getChildByUrl('node/new/guide/shouzhi');
        quanNode.scale = 0.5;
        szNode.scale = 0.5;

        cc.tween(quanNode)
            .repeatForever(cc.tween().to(1.0, { scale: 1 }).to(1.0, { scale: 0.5 }))
            .start();

        cc.tween(szNode)
            .repeatForever(cc.tween().to(1.0, { scale: 1 }).to(1.0, { scale: 0.5 }))
            .start();

        const guideNode = this.getChildByUrl('node/new/guide');
        const car = MapManager.Instance.activeCars[GameManager.Instance.newGuideStep - 1];
        const worldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = guideNode.parent.convertToNodeSpaceAR(worldPos);
        guideNode.setPosition(nodePos);
    }

    async specialGoodClickEvent() {
        if (PlayerManager.Instance.getMapID() > 10000) return;
        if (this.btnAwait > 0) return;
        this.btnAwait = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (GameManager.Instance.type === StageType.Day) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRewardInfo);
            if (!view) return;
            const ts = view.addComponent(UIRewardInfoUICtrl);
            ts.initData(PlayerManager.Instance.sign_game, StageType.Day);
        } else {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameGood);
            if (!view) return;
            view.addComponent(UIGameGoodUICtrl);
        }
    }

    registerTouchEvent(): void {
        this.newNode.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    nodeTouchStartEvent(e: cc.Event.EventTouch): boolean {
        const guideNode = this.getChildByUrl('node/new/guide');
        const worldPos = guideNode.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const worldRect = new cc.Rect(worldPos.x - 50, worldPos.y - 50, 100, 100);
        if (!worldRect.contains(e.getLocation())) {
            return false;
        }

        const car = MapManager.Instance.activeCars[GameManager.Instance.newGuideStep - 1];
        car.getComponent(MapCar).OnClick();

        GameManager.Instance.newGuideStep++;
        for (let i = 1; i < 5; i++) {
            this.getChildByUrl(`node/new/tip${i}`).active = false;
        }

        if (GameManager.Instance.newGuideStep < 5) {
            this.getChildByUrl(`node/new/tip${GameManager.Instance.newGuideStep}`).active = true;

            const guideNode = this.getChildByUrl('node/new/guide');
            const car = MapManager.Instance.activeCars[GameManager.Instance.newGuideStep - 1];
            const worldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const nodePos = guideNode.parent.convertToNodeSpaceAR(worldPos);
            guideNode.setPosition(nodePos);
        } else {
            this.newNode.active = false;
        }

        return true;
    }

    checkPass() {
        GameManager.Instance.checkPass();
    }

    playStartAction() {
        this.coinNode.active = false;

        const tipUp = this.getChildByUrl('node/tipUp');
        this.mapRoot.removeAllChildren();
        if (PlayerManager.Instance.getMapID() === 1 && GameManager.Instance.type !== StageType.Day) {
            tipUp.active = false;
            this.nextMap();
            return;
        }

        tipUp.active = true;
        for (let i = 1; i <= 4; i++) {
            const node = this.getChildByUrl(`node/tipUp/29/${i}`);
            node.active = true;

            cc.tween(node)
                .repeat(
                    3,
                    cc
                        .tween()
                        .by(
                            0.5,
                            {
                                position: cc.v3(0, 50),
                            },
                            { easing: 'sineInOut' },
                        )
                        .by(0.5, { position: cc.v3(0, -50) }, { easing: 'sineInOut' }),
                )
                .start();
        }

        this.nextMap();

        cc.tween(tipUp)
            .delay(1.0)
            .delay(0.5)
            .call(() => {
                tipUp.active = false;
            })
            .start();
    }

    addCoin(data: { worldPos: cc.Vec2 }) {
        const item = cc.instantiate(this.addNode);
        const worldPos = data.worldPos;
        const nodePos = this.addNode.parent.convertToNodeSpaceAR(worldPos);
        item.setPosition(cc.v3(nodePos.x, nodePos.y));
        item.active = true;
        item.parent = this.addNode.parent;

        const t = cc.tween;
        t(item)
            .parallel(t().to(0.5, { scale: 0.5 }), t().by(0.5, { position: cc.v2(0, 50) }))
            .removeSelf()
            .start();
    }

    moneyAction(data: { startWorldPos: cc.Vec2; count: number }) {
        SoundManager.Instance.PlaySound(SoundID.coin);

        //SaveManager.getInstance().save();
        //quietLog(JSON.stringify(SaveManager.getInstance()));

        for (let i = 0; i < data.count; i++) {
            const item = cc.instantiate(this.moneyNode);
            // 设置初始位置
            const nodePos = this.moneyNode.parent.convertToNodeSpaceAR(data.startWorldPos);
            item.setPosition(cc.v3(nodePos.x, nodePos.y));
            item.active = true;
            item.parent = this.moneyNode.parent;
            // 获取目标位置
            const worldPos = this.nongmin.convertToWorldSpaceAR(cc.v3(0, 100, 0));
            const nodePos2 = this.moneyNode.parent.convertToNodeSpaceAR(worldPos);

            // 设置高度（抛物线的峰值高度偏移）
            const peakHeight = 80; // 抛物线的最大高度，可以根据需要调整
            const controlPoint = cc.v2((nodePos.x + nodePos2.x) / 2, Math.max(nodePos.y, nodePos2.y) + peakHeight);
            cc.tween(item)
                .delay(i * 0.1)
                .bezierTo(0.5, nodePos, controlPoint, cc.v2(nodePos2.x, nodePos2.y)) // 使用贝塞尔曲线实现抛物线
                .removeSelf()
                .start();
        }

        GameManager.Instance.curGold = GameManager.Instance.curGold + Gold * data.count;

        cc.tween(this.node)
            .delay(0.3)
            .call(() => {
                let curGold = GameManager.Instance.curGold - Gold * data.count;
                this.goldNode.getComponent(cc.Label).string = `${curGold}`;

                this.coinNode.active = true;

                cc.tween(this.coinNode)
                    .call(() => {
                        curGold += Gold;
                        this.goldNode.getComponent(cc.Label).string = `${curGold}`;
                    })
                    .delay(0.05)
                    .call(() => {
                        curGold += Gold;
                        this.goldNode.getComponent(cc.Label).string = `${curGold}`;
                    })
                    .delay(0.05)
                    .call(() => {
                        curGold += Gold;
                        this.goldNode.getComponent(cc.Label).string = `${curGold}`;
                    })
                    .delay(0.05)
                    .call(() => {
                        curGold += Gold;
                        this.goldNode.getComponent(cc.Label).string = `${curGold}`;
                    })
                    .delay(0.05)
                    .call(() => {
                        this.goldNode.getComponent(cc.Label).string = `${GameManager.Instance.curGold}`;
                    })
                    .start();
            })
            .start();
    }

    private async showFail() {
        this.closeAllUI();
        this.bagUI.active = false;

        this.emitUI(UIControllerName.UIController_showFail);
    }

    private async showWin() {
        this.closeAllUI();
        this.bagUI.active = false;

        const val = `${GameManager.Instance.gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        if (GameManager.Instance.type === StageType.Day) {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.SignResult,
                    token: LoginRequest.token,
                    param: { token, 'win': 1, 'ad': GameManager.Instance.reportADCount },
                },
                this._onDayPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        } else {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.Result,
                    token: LoginRequest.token,
                    param: { token, 'win': 1, 'ad': GameManager.Instance.reportADCount },
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        }
    }

    async _onDayPlaySuccess(res: unknown) {
        if (this.handleCheatResult(res)) return;

        GameManager.Instance.report.mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            GameManager.Instance.report.mapID = GameManager.Instance.dayStageID;
        }
        GameManager.Instance.reportNew.pass = 1;
        GameManager.Instance.report.pass = 1;
        GameManager.Instance.report.gkCount = 1;
        GameManager.Instance.report.time = Math.floor(GameManager.Instance.time);

        GameManager.Instance.gameResultReport();
        //
        const responseData: { sign_item: number; stage_id: number; items: { id: number; num: number }[] } = res as {
            sign_item: number;
            stage_id: number;
            items: { id: number; num: number }[];
        };

        for (const item of responseData['items']) {
            const v = item;
            if (v['id'] === 10001) {
                PlayerManager.Instance.curGold = v['num'];
            }
            PlayerManager.Instance.setItem(v['id'], v['num']);
        }

        GameManager.Instance.curRefreshNum = 0;
        GameManager.Instance.curCleanNum = 0;
        GameManager.Instance.curSortNum = 0;

        PlayerManager.Instance.sign_item = responseData['sign_item'];
        if (PlayerManager.Instance.sign_item > 0) {
            if (PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] > 0) {
                PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] = 2;
            } else {
                PlayerManager.Instance.magic[PlayerManager.Instance.sign_item] = 1;
            }
        }

        this.refreshGK();
        this.refreshBagUI();

        this.emitUI(UIEventName.UIGameGood_loadIcon);
        this.emitUI(UIControllerName.UIController_win);
    }

    async _onPlaySuccess(res: unknown) {
        if (this.handleCheatResult(res)) return;

        GameManager.Instance.report.mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            GameManager.Instance.report.mapID = GameManager.Instance.dayStageID;
        }
        GameManager.Instance.reportNew.pass = 1;
        GameManager.Instance.report.pass = 1;
        GameManager.Instance.report.gkCount = 1;
        GameManager.Instance.report.time = Math.floor(GameManager.Instance.time);

        GameManager.Instance.gameResultReport();
        //
        const responseData: { next_id: number; stage_id: number; items: { id: number; num: number }[] } = res as {
            next_id: number;
            stage_id: number;
            items: { id: number; num: number }[];
        };
        util.Log(responseData);
        if (responseData) {
            for (const item of responseData['items']) {
                const v = item;
                if (v['id'] === 10001) {
                    PlayerManager.Instance.curGold = v['num'];
                }
                PlayerManager.Instance.setItem(v['id'], v['num']);
            }

            GameManager.Instance.curRefreshNum = 0;
            GameManager.Instance.curCleanNum = 0;
            GameManager.Instance.curSortNum = 0;

            PlayerManager.Instance.max_stage = responseData['stage_id']; //通关ID
            PlayerManager.Instance.setMapID(responseData['next_id']);

            //this.refreshGK();
            this.refreshBagUI();

            const jsonData2 = (await ResManager.Instance.IE_GetAsset(
                BundleName,
                TableName.car_level,
                cc.JsonAsset,
            )) as cc.JsonAsset;
            for (const key in jsonData2.json) {
                const data = jsonData2.json[key];
                const map = data.map as string;
                const ids = map.split(',');
                if (Number(ids[0]) === responseData['next_id'] - 1 && PlayerManager.Instance.max_stage > 1) {
                    this.emitUI(UIControllerName.UIController_Upgrade);
                    return;
                }
            }
        }

        this.emitUI(UIEventName.UIGameGood_loadIcon);
        this.emitUI(UIControllerName.UIController_win);
    }

    private handleCheatResult(res: unknown): boolean {
        const responseData = res as { cheat?: number | string };
        if (Number(responseData && responseData.cheat) !== 1) return false;

        this.emitUI(UIControllerName.UIController_UITip, {
            type: 7,
            text: '数据异常，请联系客服!',
        });
        return true;
    }

    _onPlayFailed(res: unknown) {
        const data: { code: number } = res as { code: number };
        util.Log('_onPlayFailed code=', data.code);
        if (ErrorCode.MD5 === data.code) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.stage2 });
        } else if (ErrorCode.RoleExist === data.code) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.RoleExist });
        } else if (ErrorCode.ParamExist === data.code) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.ParamExist });
        } else if (ErrorCode.ParamWinExist === data.code) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.ParamWinExist });
        } else if (ErrorCode.ParamWinTypeErr === data.code) {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.ParamWinTypeErr });
        } else {
            this.emitUI(UIControllerName.UIController_UITip, { type: 2, text: TipText.stage3 });
        }
    }

    private async restartGame() {
        SoundManager.Instance.PlaySound(SoundID.restart);

        UIManager.Instance.DestroyUIView(UIName.UIRestart);

        GameManager.Instance.resetInvertTime();
        MapManager.Instance.cleanParkCars();

        this.playLiveAction();
    }

    private playLiveAction() {
        this.liveRoot.removeAllChildren();
        const item = cc.instantiate(this.FX_fuhuoClone);
        this.liveRoot.addChild(item);
        item.active = true;

        cc.tween(this.node)
            .delay(1.5)
            .call(() => {
                GameManager.Instance.state = GameState.Start;
                GameManager.Instance.checkPass(true);
            })
            .start();
    }

    private refreshAction() {
        const item = cc.instantiate(this.FX_fuhuobClone);
        this.node.addChild(item);
        item.active = true;
    }

    private initUI() {
        this.bagUI = this.getChildByUrl('node/rightBottom/6');
        this.bagCleanNode = this.getChildByUrl('node/ui/bagClean');
        this.canSpNode = this.getChildByUrl('node/ui/canSP');
        this.canNode = this.getChildByUrl('node/can');
        this.newNode = this.getChildByUrl('node/new');
        this.addNode = this.getChildByUrl('node/ui/add');
        this.moneyNode = this.getChildByUrl('node/ui/money');
        this.tipNode = this.getChildByUrl('node/ui/tip');
        this.tipWarn = this.getChildByUrl('node/ui/tipWarn');
        this.coinNode = this.getChildByUrl('node/ui/coin');
        this.tipOverNode = this.getChildByUrl('node/ui/tipOver');
        this.mapRoot = this.getChildByUrl('node/map');
        this.liveRoot = this.getChildByUrl('node/ui/live');
        const FX_fuhuo = this.getChildByUrl('node/ui/live/FX_fuhuo');
        this.FX_fuhuoClone = cc.instantiate(FX_fuhuo);
        const FX_fuhuob = this.getChildByUrl('node/FX_fuhuob');
        this.FX_fuhuobClone = cc.instantiate(FX_fuhuob);

        this.lockNode = this.getChildByUrl('node/rightBottom/6/bg/refreshBtn/tip/num');
        this.cleanNode = this.getChildByUrl('node/rightBottom/6/bg/clearBtn/tip/num');
        this.sortNode = this.getChildByUrl('node/rightBottom/6/bg/sortBtn/tip/num');
        this.goldNode = this.getChildByUrl('node/ui/coin/num');
        this.gkNode = this.getChildByUrl('node/ui/gk');

        this.nongmin = this.getChildByUrl('node/ui/farmer/nongmin_idle');
        this.nongmin_banyuna = this.getChildByUrl('node/ui/farmer/nongmin_banyuna');
        this.nongmin_banyunb = this.getChildByUrl('node/ui/farmer/nongmin_banyunb');
        this.nongmin_lose = this.getChildByUrl('node/ui/farmer/nongmin_lose');
        this.nongmin_win = this.getChildByUrl('node/ui/farmer/nongmin_win');

        this.gkNumNode = this.getChildByUrl('node/ui/gk/num');
        this.passNumNode = this.getChildByUrl('node/ui/2/num');
        this.specialNode = this.getChildByUrl('node/leftBottom/specialGood/icon');
        this.myProgressBar = this.getChildByUrl('node/leftBottom/specialGood/New ProgressBar');
        this.myPercent = this.getChildByUrl('node/leftBottom/specialGood/percent');

        this.newNode.active = false;

        this.getChildByUrl('node/everyday').active = GameManager.Instance.type === StageType.Day;
        this.getChildByUrl(`node/Parking/park5/lock/${this.expStrategy}`).active = true;
        this.refreshShareParkTip();

        MapManager.Instance.vipNode = this.getChildByUrl('node/ui/vip');
        MapManager.Instance.resetPassroot(this.getChildByUrl('node/ui/Passenger'));
        MapManager.Instance.resetFarmerroot(this.getChildByUrl('node/ui/farmer'));
    }

    private refreshShareParkTip() {
        const lockNode = this.getChildByUrl('node/Parking/park5/lock');
        const weChatText = this.getChildByUrl('node/Parking/park5/lock/39');
        const qqText = this.getChildByUrl('node/Parking/park5/lock/40');
        const isShareStrategy = !util.isAppPCGame() && (this.expStrategy === 1 || this.expStrategy === 2);
        const sdkAdapter = SDKAdapter.getInstance();
        weChatText.active = isShareStrategy && sdkAdapter.isWeChatLogin();
        qqText.active = isShareStrategy && sdkAdapter.isQQLogin();
        lockNode.getComponent(cc.Sprite).enabled = !weChatText.active && !qqText.active;
    }

    playNongmin() {
        this.nongmin_banyuna.active = false;
        this.nongmin_banyunb.active = false;
        this.nongmin_lose.active = false;
        this.nongmin_win.active = false;
        this.nongmin.active = true;

        this.nongmin.getComponent(cc.Animation).play('nongminidle');
    }

    playBanyuna() {
        this.nongmin_banyuna.active = true;
        this.nongmin_banyunb.active = false;
        this.nongmin_lose.active = false;
        this.nongmin_win.active = false;
        this.nongmin.active = false;

        this.nongmin_banyuna.getComponent(cc.Animation).play('banyuna');
    }

    playBanyunb() {
        this.nongmin_banyuna.active = false;
        this.nongmin_banyunb.active = true;
        this.nongmin_lose.active = false;
        this.nongmin_win.active = false;
        this.nongmin.active = false;

        this.nongmin_banyunb.getComponent(cc.Animation).play('banyunb');
    }

    playBanyunwin() {
        this.nongmin_banyuna.active = false;
        this.nongmin_banyunb.active = false;
        this.nongmin_lose.active = false;
        this.nongmin_win.active = true;
        this.nongmin.active = false;

        this.nongmin_win.getComponent(cc.Animation).play('win');
    }

    playBanyunlose() {
        this.nongmin_banyuna.active = false;
        this.nongmin_banyunb.active = false;
        this.nongmin_lose.active = true;
        this.nongmin_win.active = false;
        this.nongmin.active = false;

        this.nongmin_lose.getComponent(cc.Animation).play('lose');
    }

    playTipAction(data: { id: number }): void {
        if (123 === data.id) {
            data.id = 1;
        }

        this.tipNode.active = true;
        const textId = [1, 4, 16, 8];
        for (const id of textId) {
            this.getChildByUrl(`node/ui/tip/bg/text${id}`).active = false;
        }

        this.getChildByUrl(`node/ui/tip/bg/text${data.id}`).active = true;

        cc.tween(this.tipNode).to(0.1, { scale: 0.8 }).to(0.5, { scale: 1 }).delay(1.5).start();
    }

    playTipWarn(): void {
        if (this.firstCarTime > 0) return;

        this.firstCarTime = 30;
        this.tipWarn.active = true;

        cc.tween(this.tipWarn)
            .to(0.1, { scale: 0.8 })
            .to(0.5, { scale: 1 })
            .delay(1.5)
            .call(() => {
                this.tipWarn.active = false;
            })
            .start();
    }

    playOverTipAction(): void {
        this.tipOverNode.active = true;
        cc.tween(this.tipOverNode)
            .to(0.1, { scale: 0.8 })
            .to(0.5, { scale: 1 })
            .delay(1.0)
            .call(async () => {
                this.tipOverNode.active = false;

                this.emitUI(UIControllerName.UIController_restart);
            })
            .start();
    }

    private refreshBagState(s: number) {
        if (this.bagState === s || util.isAppPCGame()) {
            return false;
        }

        this.bagState = s;

        const left = this.getChildByUrl('node/rightBottom/6/leftBtn');
        const right = this.getChildByUrl('node/rightBottom/6/rightBtn');
        const bg6 = this.getChildByUrl('node/rightBottom/6/bg');

        const FIXED = util.setDesignResolution();

        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const bgSize = new cc.Rect(0, 0, 2130 * 0.85, 1186 * 0.85);
        let designWidth = curDesign.width;
        const designHeight = curDesign.height;
        let doubleY = 1.0;
        const area = SDKAdapter.getInstance().HLDDZ_getSafeArea();
        const diffX = area.x;
        const diffY = 0; //area.y;
        if (cc.ResolutionPolicy.FIXED_HEIGHT === FIXED) {
            if (frameSize.height < designHeight) {
                realSize.height = designHeight;
                realSize.width = (designHeight / frameSize.height) * frameSize.width;
            } else {
                realSize.width = frameSize.width;
                realSize.height = frameSize.height;

                doubleY = frameSize.height / designHeight;

                designWidth = doubleY * designWidth;
                // designHeight = frameSize.height;
            }
        }

        if (realSize.width > designWidth) {
            left.active = false;
            right.active = false;

            const leftBottom = this.getChildByUrl('node/leftBottom');
            const rightBottom = this.getChildByUrl('node/rightBottom');

            const disX = Math.min(bgSize.width * doubleY, realSize.width) / 2 - designWidth / 2;

            if (leftBottom) {
                leftBottom.setPosition(cc.v3((-disX + diffX) / doubleY, diffY));
            }
            if (rightBottom) {
                rightBottom.setPosition(cc.v3((disX - diffX) / doubleY, diffY));
            }

            this.getChildByUrl('node/rightBottom/6/bg/6').active = false;

            return true;
        }

        const sortBtn = this.getChildByUrl('node/rightBottom/6/bg/sortBtn');

        const specialGood = this.getChildByUrl('node/leftBottom/specialGood');
        left.active = this.bagState === BAGState.Close;
        right.active = this.bagState === BAGState.Open;

        sortBtn.active = true;
        bg6.active = true;
        specialGood.active = true;

        let x1 = this.bagX;
        if (this.bagState === BAGState.Close) {
            x1 += 130;
        }

        cc.tween(this.getChildByUrl('node/rightBottom/6'))
            .to(0.5, { position: cc.v3(x1, -140) })
            .start();

        let x2 = this.specialGoodX;
        if (this.bagState === BAGState.Close) {
            x2 -= 130;
        }

        cc.tween(this.getChildByUrl('node/leftBottom/specialGood'))
            .to(0.5, { position: cc.v3(x2, -277) })
            .call(() => {
                if (this.bagState === BAGState.Close) {
                    sortBtn.active = false;
                    bg6.active = false;
                    specialGood.active = false;
                }
            })
            .start();

        return true;
    }

    private bagleftClickEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.Instance.playTime = 0;
        this.refreshBagState(BAGState.Open);
    }

    private bagrightClickEvent() {
        if (GameManager.Instance.useClean) {
            util.Log('bagleftClickEvent GameManager.Instance.useClean', GameManager.Instance.useClean);
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.Instance.playTime = 0;
        this.refreshBagState(BAGState.Close);
        this.canNode.removeAllChildren();
        this.bagCleanNode.active = false;
    }

    private refreshSpecialGKTip() {
        this.tipNode.active = false;
    }

    private refreshGold() {
        this.goldNode.getComponent(cc.Label).string = `${GameManager.Instance.curGold}`;
    }

    private refreshPercent() {
        this.myProgressBar.getComponent(cc.ProgressBar).progress =
            MapManager.Instance.getPassLength() / MapManager.Instance.curTotal;
        this.myPercent.getComponent(cc.Label).string =
            `${100 - Math.floor((MapManager.Instance.getPassLength() * 100) / MapManager.Instance.curTotal)}%`;
    }

    private refreshTotalPass() {
        this.passNumNode.active = true;
        this.passNumNode.getComponent(cc.Label).string = `${MapManager.Instance.getPassLength()}`;
    }

    private async refreshGK() {
        const mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            // mapID = GameManager.Instance.dayStageID;
            this.gkNode.getComponent(cc.Label).string = '';
            this.gkNumNode.getComponent(cc.Label).string = '每日挑战';
            this.gkNumNode.setPosition(cc.v2(2, -5));

            this.specialNode.active = false;
            this.getChildByUrl('node/leftBottom/specialGood/10').active = false;

            const skillTitle = this.getChildByUrl('node/leftBottom/specialGood/skillTitle');
            skillTitle.active = true;

            skillTitle.getChildByName(`skill${PlayerManager.Instance.sign_game}`).active = true;
        } else {
            this.getChildByUrl('node/leftBottom/specialGood/10').active = mapID <= 10000;

            let configMapID = mapID;
            if (configMapID > 10000) {
                configMapID = 9001 + ((configMapID - 10001) % 1000);
            }

            const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(`${configMapID}`)) as IConfigCar_Map;
            if (!cc.isValid(this, true) || !cc.isValid(this.gkNode, true)) return;

            this.gkNode.getComponent(cc.Label).string = jsonData['name'] as string;
            this.gkNumNode.getComponent(cc.Label).string = `第${mapID}关`;

            const iconSprite = this.specialNode.getComponent(cc.Sprite);

            iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(`veg_${jsonData['icon']}`) as cc.SpriteFrame;
        }
    }
    //
    private nextMap() {
        GameControl.Instance.reset();

        const wallBottom = this.getChildByUrl('node/ui/wall/Bottom');
        if (!wallBottom.getComponent(MapWall)) {
            wallBottom.addComponent(MapWall).setWallType(WallType.Bottom);
        }

        const wallTop = this.getChildByUrl('node/ui/wall/Top');
        if (!wallTop.getComponent(MapWall)) {
            wallTop.addComponent(MapWall).setWallType(WallType.Top);
        }

        const wallLeft = this.getChildByUrl('node/ui/wall/Left');
        if (!wallLeft.getComponent(MapWall)) {
            wallLeft.addComponent(MapWall).setWallType(WallType.Left);
        }

        const wallRight = this.getChildByUrl('node/ui/wall/Right');
        if (!wallRight.getComponent(MapWall)) {
            wallRight.addComponent(MapWall).setWallType(WallType.Right);
        }

        MapManager.Instance.insertWall(wallBottom);
        MapManager.Instance.insertWall(wallTop);
        MapManager.Instance.insertWall(wallLeft);
        MapManager.Instance.insertWall(wallRight);

        for (let i = 1; i <= 7; i++) {
            const park = this.getChildByUrl(`node/Parking/park${i}`);
            let ts = park.getComponent(MapPark);
            if (!ts) {
                ts = park.addComponent(MapPark);
            }
            ts.setState(i > 4 ? ParkState.Lock : ParkState.Idle);
            ts.setIndex(i);
            MapManager.Instance.insertPark(park);
        }

        for (let i = 1; i <= 1; i++) {
            const park = this.getChildByUrl(`node/Parking/parkVip${i}`);
            let ts = park.getComponent(MapPark);
            if (!ts) {
                ts = park.addComponent(MapPark);
            }
            ts.setState(ParkState.Idle);
            ts.setIndex(i);
            park.active = false;
            MapManager.Instance.vipPark.push(park);
        }

        this.nongmin.active = true;
        this.nongmin_banyuna.active = false;
        this.nongmin_banyunb.active = false;
        this.nongmin_lose.active = false;
        this.nongmin_win.active = false;
        this.tipNode.active = false;
        this.tipOverNode.active = false;
        this.addNode.active = false;
        this.moneyNode.active = false;
        this.gkNode.active = true;
        this.bagUI.active = true;
        this.newNode.active = PlayerManager.Instance.getMapID() === 1 && GameManager.Instance.type !== StageType.Day;

        this.liveRoot.removeAllChildren();

        this.refreshBagUI();

        this.myProgressBar.getComponent(cc.ProgressBar).progress = 1;
        this.myPercent.getComponent(cc.Label).string = '0%';

        this.refreshGold();
        this.coinNode.active = false;

        this.refreshGK();
        this.refreshBagState(BAGState.Close);
        this.playNongmin();

        this.initMap();

        this.getChildByUrl('node/ui/tip/bg/text1').getComponent(cc.Label).string =
            '开走冰冻车上相应数量的其他车辆即可解冻！';
        //
        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.Instance.canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });
        //
        if (GameManager.Instance.type === StageType.Day) {
            return;
        }
        if (
            123 === PlayerManager.Instance.getMapID() ||
            4 === PlayerManager.Instance.getMapID() ||
            16 === PlayerManager.Instance.getMapID() ||
            8 === PlayerManager.Instance.getMapID()
        ) {
            this.playTipAction({ id: PlayerManager.Instance.getMapID() });
        }
    }

    async initMap() {
        await MapManager.Instance.loadCarPrefab();
        if (!cc.isValid(this, true)) return;
        await SpriteAtlasManager.Instance.loadCarPrefab();
        if (!cc.isValid(this, true)) return;

        let mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            mapID = GameManager.Instance.dayStageID;
        }

        if (SDKAdapter.getInstance().isTestGame()) {
            util.Log('本地关卡');
            const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(`${mapID}`)) as IConfigCar_Map;
            MapManager.Instance.offsetPercentage = jsonData['diff'] as number;
            MapManager.Instance.oddPercentage = jsonData['odd'] as number;
            MapManager.Instance.maxExchanges = jsonData['change'] as number;

            const mapData = (await LoadRemoteManager.getInstance().loadJson(`${mapID}`)) as cc.JsonAsset;
            this.generateCarsFromData(mapData.json);
        } else {
            util.Log('服务器关卡');
            MapManager.Instance.offsetPercentage = GameManager.Instance.netDiff;
            MapManager.Instance.oddPercentage = GameManager.Instance.netOdd;
            MapManager.Instance.maxExchanges = GameManager.Instance.netChange;
            this.generateCarsFromData(GameManager.Instance.mapDatas.get(mapID) as WorldCar[]);
        }

        this.refreshAllCarColor();
    }
    //
    refreshBagUI() {
        if (GameManager.Instance.useClean) {
            this.bagCleanNode.active = true;
        }

        this.getChildByUrl('node/rightBottom/6/bg/refreshBtn/tip').active = true;
        this.getChildByUrl('node/rightBottom/6/bg/refreshBtn/gray').active = false;
        this.getChildByUrl('node/rightBottom/6/bg/clearBtn/tip').active = true;
        this.getChildByUrl('node/rightBottom/6/bg/clearBtn/gray').active = false;
        this.getChildByUrl('node/rightBottom/6/bg/sortBtn/tip').active = true;
        this.getChildByUrl('node/rightBottom/6/bg/sortBtn/gray').active = false;

        this.getChildByUrl('node/rightBottom/6/bg/refreshBtn').getComponent(cc.Button).enabled = true;
        this.getChildByUrl('node/rightBottom/6/bg/clearBtn').getComponent(cc.Button).enabled = true;
        this.getChildByUrl('node/rightBottom/6/bg/sortBtn').getComponent(cc.Button).enabled = true;

        const refreshNum =
            (PlayerManager.Instance.magic[GameMagic.refresh] || 0) +
            PlayerManager.Instance.getItemNum(ItemType.Refresh);
        if (refreshNum > 0) {
            this.lockNode.getComponent(cc.Label).string = `${refreshNum}`;
        } else if (GameManager.Instance.curRefreshNum >= GameManager.Instance.maxRefreshNum) {
            this.getChildByUrl('node/rightBottom/6/bg/refreshBtn/tip').active = false;
            this.getChildByUrl('node/rightBottom/6/bg/refreshBtn/gray').active = true;
            this.getChildByUrl('node/rightBottom/6/bg/refreshBtn').getComponent(cc.Button).enabled = false;
        } else {
            this.lockNode.getComponent(cc.Label).string = '+';
        }

        const cleanNum =
            (PlayerManager.Instance.magic[GameMagic.clean] || 0) + PlayerManager.Instance.getItemNum(ItemType.Clean);
        if (cleanNum > 0) {
            this.cleanNode.getComponent(cc.Label).string = `${cleanNum}`;
        } else if (GameManager.Instance.curCleanNum >= GameManager.Instance.maxCleanNum) {
            this.getChildByUrl('node/rightBottom/6/bg/clearBtn/tip').active = false;
            this.getChildByUrl('node/rightBottom/6/bg/clearBtn/gray').active = true;
            this.getChildByUrl('node/rightBottom/6/bg/clearBtn').getComponent(cc.Button).enabled = false;
        } else {
            this.cleanNode.getComponent(cc.Label).string = '+';
        }

        const sortNum =
            (PlayerManager.Instance.magic[GameMagic.sort] || 0) + PlayerManager.Instance.getItemNum(ItemType.Sort);
        if (sortNum > 0) {
            this.sortNode.getComponent(cc.Label).string = `${sortNum}`;
        } else if (GameManager.Instance.curSortNum >= GameManager.Instance.maxSortNum) {
            this.getChildByUrl('node/rightBottom/6/bg/sortBtn/tip').active = false;
            this.getChildByUrl('node/rightBottom/6/bg/sortBtn/gray').active = true;
            this.getChildByUrl('node/rightBottom/6/bg/sortBtn').getComponent(cc.Button).enabled = false;
        } else {
            this.sortNode.getComponent(cc.Label).string = '+';
        }
    }

    private tryUseInventoryItem(itemID: number, onSuccess: () => void): boolean {
        if (PlayerManager.Instance.getItemNum(itemID) <= 0) return false;

        LoginRequest.requestStart(
            {
                msgId: NetRequestCode.UseItem,
                token: LoginRequest.token,
                param: { 'item_id': itemID },
            },
            (response: unknown) => {
                const res = response as ItemUseResponse;
                util.Log(res);
                if (res['items'] && res['items'].length > 0) {
                    for (const item of res['items']) {
                        PlayerManager.Instance.setItem(item['id'], item['num']);
                    }
                } else {
                    PlayerManager.Instance.setItem(itemID, PlayerManager.Instance.getItemNum(itemID) - 1);
                }

                if (res['share_game'] !== undefined) {
                    PlayerManager.Instance.share_game = res['share_game'];
                }
                if (res['sign_item'] !== undefined) {
                    PlayerManager.Instance.sign_item = res['sign_item'];
                }
                onSuccess();
            },
            () => {
                util.Log('UseItem fail');
            },
        );
        return true;
    }

    async refreshClickEvent() {
        if (this.btnAwait > 0) return;
        this.btnAwait = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        this.canNode.removeAllChildren();
        if (this.bagCleanNode.active) {
            console.error('this.bagCleanNode=', this.bagCleanNode.active);
            return;
        }

        if (GameManager.Instance.bagAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag2 });
            return;
        }

        if (
            GameManager.Instance.maxRefreshNum <= GameManager.Instance.curRefreshNum &&
            PlayerManager.Instance.getItemNum(ItemType.Refresh) <= 0
        ) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
            return;
        }

        const cars = MapManager.Instance.getAllStateCars(CarState.Idle);
        if (cars.length <= 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.notBag });
            return;
        }
        //
        quietLog(
            'PlayerManager.Instance.magic[GameMagic.refresh]=',
            PlayerManager.Instance.magic[GameMagic.refresh],
        );
        if (PlayerManager.Instance.magic[GameMagic.refresh] > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseMagic, token: LoginRequest.token, param: { 'id': GameMagic.refresh } },
                (response: unknown) => {
                    const res: { share_game: number; sign_item: number } = response as {
                        share_game: number;
                        sign_item: number;
                    };
                    util.Log(res);
                    GameManager.Instance.curRefreshNum++;
                    PlayerManager.Instance.magic[GameMagic.refresh] -= 1;
                    PlayerManager.Instance.share_game = res['share_game'];
                    PlayerManager.Instance.sign_item = res['sign_item'];

                    this.emitUI(UIEventName.UIGame_refreshBagUI);
                    this.emitUI(UIEventName.UIGame_refreshAction);
                    MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);
                },
                () => {
                    util.Log('UseMagic fail');
                },
            );
        } else if (
            !this.tryUseInventoryItem(ItemType.Refresh, () => {
                GameManager.Instance.curRefreshNum++;
                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_refreshAction);
                MapManager.Instance.refreshCar(GameManager.Instance.gameHelp);
            })
        ) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBagTip);
            if (!view) return;
            const ts = view.addComponent(UIBagTipUICtrl);
            ts.initData(GameMagic.refresh);
        }
    }

    async cleanClickEvent() {
        if (this.btnAwait > 0) return;
        this.btnAwait = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        this.canNode.removeAllChildren();
        if (this.bagCleanNode.active) {
            console.error('this.bagCleanNode=', this.bagCleanNode.active);
            return;
        }
        if (GameManager.Instance.bagAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag2 });
            return;
        }
        if (
            GameManager.Instance.maxCleanNum <= GameManager.Instance.curCleanNum &&
            PlayerManager.Instance.getItemNum(ItemType.Clean) <= 0
        ) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
            return;
        }

        if (GameManager.Instance.cleanCarTime > 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.cleanCar });
            return;
        }

        const stateCars = MapManager.Instance.getAllStateCars(CarState.Idle);
        if (stateCars.length <= 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.notBag });
            return;
        }

        const cars = MapManager.Instance.getActiveCarsById(0);
        if (cars.length <= 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '仅剩传送带上有车时不可使用消除道具' });
            return;
        }
        //
        if (PlayerManager.Instance.magic[GameMagic.clean] > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseMagic, token: LoginRequest.token, param: { 'id': GameMagic.clean } },
                response => {
                    const res: { share_game: number; sign_item: number } = response as {
                        share_game: number;
                        sign_item: number;
                    };
                    util.Log(res);
                    GameManager.Instance.curCleanNum++;

                    PlayerManager.Instance.magic[GameMagic.clean] -= 1;
                    PlayerManager.Instance.share_game = res['share_game'];
                    PlayerManager.Instance.sign_item = res['sign_item'];

                    GameManager.Instance.useCleanProp();
                    this.emitUI(UIEventName.UIGame_refreshBagUI);
                },
                () => {
                    util.Log('UseMagic fail');
                },
            );
        } else if (
            !this.tryUseInventoryItem(ItemType.Clean, () => {
                GameManager.Instance.curCleanNum++;
                GameManager.Instance.useCleanProp();
                this.emitUI(UIEventName.UIGame_refreshBagUI);
            })
        ) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBagTip);
            if (!view) return;
            const ts = view.addComponent(UIBagTipUICtrl);
            ts.initData(GameMagic.clean);
        }
    }

    async sortClickEvent() {
        if (this.btnAwait > 0) return;
        this.btnAwait = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        this.canNode.removeAllChildren();
        if (this.bagCleanNode.active) {
            console.error('this.bagCleanNode=', this.bagCleanNode.active);
            return;
        }
        if (GameManager.Instance.bagAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag2 });
            return;
        }
        if (
            GameManager.Instance.maxSortNum <= GameManager.Instance.curSortNum &&
            PlayerManager.Instance.getItemNum(ItemType.Sort) <= 0
        ) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.bag });
            return;
        }
        const cars = MapManager.Instance.getAllStateCars(CarState.Idle);
        if (cars.length <= 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.notBag });
            return;
        }
        //
        if (PlayerManager.Instance.magic[GameMagic.sort] > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.UseMagic, token: LoginRequest.token, param: { 'id': GameMagic.sort } },
                response => {
                    const res: { share_game: number; sign_item: number } = response as {
                        share_game: number;
                        sign_item: number;
                    };
                    util.Log(res);
                    GameManager.Instance.curSortNum++;
                    PlayerManager.Instance.magic[GameMagic.sort] -= 1;
                    PlayerManager.Instance.share_game = res['share_game'];
                    PlayerManager.Instance.sign_item = res['sign_item'];

                    this.emitUI(UIEventName.UIGame_refreshBagUI);
                    this.emitUI(UIEventName.UIGame_playLiveAction);
                    MapManager.Instance.restartSortPass();
                    GameManager.Instance.checkPass();
                },
                () => {
                    util.Log('UseMagic fail');
                },
            );
        } else if (
            !this.tryUseInventoryItem(ItemType.Sort, () => {
                GameManager.Instance.curSortNum++;
                this.emitUI(UIEventName.UIGame_refreshBagUI);
                this.emitUI(UIEventName.UIGame_playLiveAction);
                MapManager.Instance.restartSortPass();
                GameManager.Instance.checkPass();
            })
        ) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBagTip);
            if (!view) return;
            const ts = view.addComponent(UIBagTipUICtrl);
            ts.initData(GameMagic.sort);
        }
    }
    //
    async parkClickEvent(btn: cc.Button) {
        if (this.btnAwait > 0) return;
        this.btnAwait = 2;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.bagCleanNode.active) {
            console.error('this.bagCleanNode=', this.bagCleanNode.active);
            return;
        }

        if (
            !MapManager.Instance.getParkByState(ParkState.Idle) &&
            !MapManager.Instance.getParkByState(ParkState.Used)
        ) {
            const len = MapManager.Instance.handerPassenger();
            if (len === 0) {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.carParkExit });
                return;
            }
        }
        this.selectedPark = btn.node;
        quietLog('expStrategy=', this.expStrategy);
        //1、直接点击第5个停车位，分享后解锁车位（不重排队列）2、直接点击6~7停车，看广告解锁对应车位（不重排队列）
        const ts = btn.node.getComponent(MapPark);
        if (ts.isLock()) {
            if (btn.node.name === 'park5' && 4 === this.expStrategy) {
                const view = await UIManager.Instance.IE_ShowUIView(UIName.UIADShareTip);
                if (!view) return;
                view.addComponent(UIADShareTipCtrl);
                return;
            }

            if (btn.node.name === 'park5' && 3 > this.expStrategy) {
                GameManager.Instance.sdkState = SDKState.Share;
                GameManager.Instance.report.shareOpen++;
                let index = Math.ceil(Math.random() * 2);
                let id = ShareType.Unlock;
                index = util.clamp(index, 1, 2);
                if (2 === index) {
                    id = ShareType.Unlock2;
                }

                if (GameManager.Instance.type === StageType.Day) {
                    id = ShareType.UnlockDay;
                }

                this.btnAwait = 10;
                SDKAdapter.getInstance().HLDDZ_shareMessage(id, 1 === this.expStrategy, (data: number) => {
                    if (1 === this.expStrategy) {
                        if (1 === data) {
                            //
                            SDKAdapter.getInstance().HLDDZ_onEnterFromShareLink(() => {
                                GameManager.Instance.sdkState = SDKState.None;
                                this.btnAwait = 1;
                                SoundManager.Instance.ResumeMusic();
                                if (ts.isLock()) {
                                    GameManager.Instance.report.shareCount++;
                                    GameManager.Instance.report.lockPard++;

                                    ts.playDelayMZAction();
                                }
                            });
                            //
                            GameManager.Instance.sdkState = SDKState.None;
                            this.btnAwait = 1;
                            SoundManager.Instance.ResumeMusic();
                            SDKAdapter.getInstance().HLDDZ_showShareRewardsGuide();
                        } else if (0 === data) {
                            GameManager.Instance.sdkState = SDKState.None;
                            this.btnAwait = 1;
                            SoundManager.Instance.ResumeMusic();
                            this.emitUI(UIControllerName.UIController_UIShareTip);
                        }
                    } else if (2 === this.expStrategy) {
                        GameManager.Instance.sdkState = SDKState.None;
                        this.btnAwait = 1;
                        SoundManager.Instance.ResumeMusic();
                        if (1 === data) {
                            GameManager.Instance.report.shareCount++;
                            GameManager.Instance.report.lockPard++;

                            ts.playMZAction();
                        } else if (0 === data) {
                            this.emitUI(UIControllerName.UIController_UIShareTip);
                        }
                    }
                });
            } else {
                if (GameManager.Instance.gameADCount >= GameManager.Instance.gameADMax) {
                    const view = await UIManager.Instance.IE_ShowUIView(UIName.UIParkTip);
                    if (!view) return;
                    const ts = view.addComponent(UIParkTipUICtrl);
                    ts.initData(2);
                    return;
                }

                if (0 === GameManager.Instance.isCanAD()) {
                    this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
                    return;
                }

                if (PlayerManager.Instance.vip.count > 0) {
                    this.btnAwait = 10;
                    LoginRequest.requestStart(
                        { msgId: NetRequestCode.UseVip, token: LoginRequest.token, param: {} },
                        this._onVipSuccess.bind(this),
                        this._onVipFailed.bind(this),
                    );
                    return;
                }

                GameManager.Instance.sdkState = SDKState.Ad;
                GameManager.Instance.report.adOpen++;
                this.btnAwait = 10;

                GameManager.Instance.state = GameState.Pause;

                SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
                    this.btnAwait = 1;
                    SoundManager.Instance.ResumeMusic();
                    if (1 === data) {
                        if (btn.node.name !== 'park5') {
                            GameManager.Instance.gameADCount++;
                            GameManager.Instance.reportADCount++;
                        }
                        GameManager.Instance.reportNew.trueAdCount++;
                        GameManager.Instance.report.adCount++;
                        GameManager.Instance.report.lockPard++;
                        ts.playMZAction();

                        GameManager.Instance.queryViewableAdCount();
                    } else if (data < 0) {
                        if (-1 === data) {
                            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd1 });
                        } else if (-2 === data || -3 === data) {
                            this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.appAd2 });
                        }
                    }

                    GameManager.Instance.viewableAdCb();
                });
            }
        }
    }

    async parkPCClickEvent(btn: cc.Button) {
        if (this.btnAwait > 0) return;
        this.btnAwait = 2;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.bagCleanNode.active) {
            console.error('this.bagCleanNode=', this.bagCleanNode.active);
            return;
        }

        if (
            !MapManager.Instance.getParkByState(ParkState.Idle) &&
            !MapManager.Instance.getParkByState(ParkState.Used)
        ) {
            const len = MapManager.Instance.handerPassenger();
            if (len === 0) {
                this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.carParkExit });
                return;
            }
        }
        this.selectedPark = btn.node;
        //1、直接点击第5个停车位，分享后解锁车位（不重排队列）2、直接点击6~7停车，看广告解锁对应车位（不重排队列）
        const ts = btn.node.getComponent(MapPark);
        if (ts.isLock()) {
            //
            if (GameManager.Instance.gameADCount >= GameManager.Instance.gameADMax && btn.node.name !== 'park5') {
                //this.emitUI(UIControllerName.UIController_UITip, { type: 3 });
                //return;
            }

            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIEneryTip);
            if (!view) return;
            const ts = view.addComponent(UIEneryTipCtrl);
            ts.initData(btn.node.name === 'park5' ? 1 : 2);

            return;
        }
    }

    _onUseEnergyFailed() {
        this.btnAwait = 1;
        util.Log('_onUseEnergyFailed');
    }

    _onUseEnergySuccess(res: unknown) {
        util.Log(res, this.selectedPark.name);
        this.btnAwait = 1;
        const responseData: { energy: number; power_time: number } = res as { energy: number; power_time: number };
        PlayerManager.Instance.pcEnergy = responseData['energy'];
        PlayerManager.Instance.timeEnergy = responseData['power_time'];

        this.refreshCarPark();

        this.emitUI(UIControllerName.UIController_UICommonTip, { text: '能量-1' });
    }

    _onVipFailed() {
        util.Log('_onVipFailed');
        this.btnAwait = 1;
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);
        const responseData: VipData = res as VipData;
        this.btnAwait = 1;
        PlayerManager.Instance.resetVip(responseData);
        //
        this.refreshCarPark();
        //
        this.emitUI(UIControllerName.UIController_UICommonTip2, {
            text: `月卡免${util.getPCTip()}，今日剩余：${PlayerManager.Instance.vip.count}次`,
        });
    }

    refreshCarPark() {
        this.btnAwait = 1;
        if (this.selectedPark.name !== 'park5') {
            GameManager.Instance.gameADCount++;
            GameManager.Instance.reportADCount++;
            GameManager.Instance.report.adCount++;
        }
        GameManager.Instance.report.lockPard++;
        const ts = this.selectedPark.getComponent(MapPark);
        ts.playMZAction();
    }

    refreshShareCar() {
        this.btnAwait = 1;
        const ts = this.selectedPark.getComponent(MapPark);

        if (ts.isLock()) {
            GameManager.Instance.report.shareCount++;
            GameManager.Instance.report.lockPard++;

            ts.playDelayMZAction();
        }
    }

    async exitClickEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISet);
        if (!view) return;
        const ts = view.addComponent(UISetUICtrl);
        ts.showGameSet();
    }
    //
    async generateCarsFromData(data: WorldCar[]) {
        this.mapRoot.removeAllChildren();

        const level = (await ResManager.Instance.IE_GetAsset(BundleName, 'Map/Map/map1', cc.Prefab)) as cc.Prefab;
        if (!cc.isValid(this, true) || !cc.isValid(this.mapRoot, true)) return;
        const mapNode = cc.instantiate(level) as cc.Node;
        this.mapRoot.addChild(mapNode);

        this.tsMap = mapNode.addComponent(Map);
        this.tsMap.updateWallBg({
            width: this.getChildByUrl('node/wallBg').width,
            height: this.getChildByUrl('node/wallBg').height,
        });
        this.tsMap.generateCarsFromData(data);

        const total=MapManager.Instance.totalPass.length
        const board=takeParking()
        const cars=MapManager.Instance.activeCars
        const restore=board && validParking(board,cars)
        if(restore)MapManager.Instance.totalPass=board.queue
        MapManager.Instance.startPass();

        GameManager.Instance.state = GameState.Start;

        MapManager.Instance.curTotal = total;
        if(restore){
            GameManager.Instance.carGoCount=board.moves
            for(const [i,c] of board.vehicles.entries()){
                const slot=c.slot?this.getChildByUrl('node/Parking/park'+c.slot):undefined
                cars[i].getComponent(MapCar).restoreParking(c.loaded,slot)
            }
            if(this.newNode.active){
                GameManager.Instance.newGuideStep=board.guide
                for(let i=1;i<=4;i++)this.getChildByUrl('node/new/tip'+i).active=i===board.guide
                if(board.guide>4)this.newNode.active=false
            }
            GameManager.Instance.checkPass()
        }

        this.getChildByUrl('node/ui/modelBtn').active = PlayerManager.Instance.help;
        this.refreshModel();

        if(GameManager.Instance.newGuideStep<5)this.initNewAction();
    }

    public checkAllLevel0Car(type: number) {
        this.canNode.removeAllChildren();

        const pass = MapManager.Instance.passMap[0];
        const color = pass.getComponent(MapPass).getType();

        const car0Levels: cc.Node[] = [];

        for (const car of MapManager.Instance.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.canChange() && color === ts.getColor()) {
                const angle = car.angle;
                const radians = (-angle * Math.PI) / 180; // 将角度转换为弧度
                const vx = Math.sin(radians); // x方向的速度分量
                const vy = Math.cos(radians); // y方向的速度分量
                const speed = 10;
                const maxSteps = 1000; // 最大移动次数
                const carPos = car.position.clone();
                for (let i = 1; i <= maxSteps; i++) {
                    // 计算车辆移动后的新位置
                    const dx = vx * speed + car.position.x;
                    const dy = vy * speed + car.position.y;
                    car.position = cc.v3(dx, dy);
                    const overCar = MapManager.Instance.isOverlapping(car);

                    if (overCar) {
                        car.position = carPos;
                        break;
                    }

                    const wallTypes = MapManager.Instance.isWithinBounds(car, 1);
                    if (wallTypes.length > 1) {
                        car.position = carPos;
                        if (0 === type) {
                            car0Levels.push(car);
                        }
                    }
                }

                car.position = carPos;
            }
        }

        if (car0Levels.length <= 0) {
            return;
        }

        car0Levels.sort((a, b) => {
            return a.y - b.y;
        });

        for (const car of car0Levels) {
            if (car.x > MapMiddle) {
                this.pointCar(car);
                return;
            }
        }

        this.pointCar(car0Levels[0]);
    }

    pointCar(car: cc.Node) {
        const ts = car.getComponent(Car);

        const worldPos = car.getComponent(Car).getCanWorldPos();
        const nodePos = this.canNode.convertToNodeSpaceAR(worldPos);
        const canSP = cc.instantiate(this.canSpNode);
        canSP.active = true;
        canSP.parent = this.canNode;
        canSP.setPosition(nodePos);

        cc.tween(canSP)
            .repeatForever(
                cc
                    .tween()
                    .by(1.0, { position: cc.v3(-15, 15) })
                    .by(1.0, { position: cc.v3(15, -15) }),
            )
            .start();

        ts.showCanAction();
    }

    update(dt: number) {
        super.update(dt);

        this.btnAwait -= dt;
        HttpRequest.time += dt;

        this.refreshEneryui();

        if (GameManager.Instance.state !== GameState.Start) {
            return;
        }

        if (SDKState.None === GameManager.Instance.sdkState) {
            GameManager.Instance.time += dt;
            GameManager.Instance.playTime += dt;

            GameManager.Instance.carGoTime -= dt;
            GameManager.Instance.cleanCarTime -= dt;

            this.firstCarTime -= dt;
        }

        if (GameManager.Instance.playTime > this.awaitTime) {
            GameManager.Instance.playTime = 0;

            if (this.refreshBagState(BAGState.Open) && PlayerManager.Instance.getMapID() > 1) {
                this.checkAllLevel0Car(0);
            }
        }
    }
}
