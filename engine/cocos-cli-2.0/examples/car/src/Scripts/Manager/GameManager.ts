import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    DiamondSkipAD,
    GameMagic,
    GameState,
    NetRequestCode,
    ParkState,
    SDKState,
    StageType,
    UIEventName,
} from '../Constant';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import { ReportLog, ReportLogNew } from '../types';
import MapManager from './MapManager';
import PlayerManager from './PlayerManager';

export default class GameManager extends UIComponent {
    public static Instance: GameManager;

    public useClean = false;
    public useConveyor: Map<number, boolean> = new Map<number, boolean>();
    public state: number = GameState.None;
    public sdkState: number = SDKState.None;
    public time = 0;
    public maxRefreshNum = 3;
    public curRefreshNum = 0;
    public maxCleanNum = 3;
    public curCleanNum = 0;
    public maxSortNum = 3;
    public curSortNum = 0;
    public restartNum = 5; //复活次数
    public playTime = 0;

    public carGoTime = 0;
    public cleanCarTime = 0;
    public carGoCount = 0;

    private invertTime = 0;
    public curGold = 0;

    public hasLeftConveyor = false;
    public hasRightConveyor = false;
    public converyorDelayTime = 0;
    public canAd = 0;
    public newGuideStep = 1;
    public report: ReportLog = new ReportLog();
    public reportNew: ReportLogNew = new ReportLogNew();
    public mapDatas: Map<number, unknown> = new Map<number, unknown>();
    public netChange = 0;
    public netDiff = 0;
    public netOdd = 0;
    public netGold = 0;
    public maxMapID = 200;
    public gameMD5Time = 0;
    public type = StageType.Normal;
    public dayStageID = 0;
    public gameHelp = false; //视觉辅助
    public gameADCount = 0;
    public reportADCount = 0;
    public gameADMax = 60;
    public signAction = false;
    public bagAwaitTime = 0;
    public delayTime = 0;

    public diamondCount = 0; //纪录充值前的钻石
    private queryTime = 0;
    private queryCount = 0;
    private queryInvertal = [0.3, 3, 5, 9];
    private queryDiamond = 0;
    /*
    1.单局内能使用多少次参照竞品。如果他非分享的车位没解锁完，刷新没用完，就可以一直复活，相当于复活+使用对应的道具。（解锁2个车位+使用3次刷新）
    2.如果他已经看广告解锁了一个车位，那能复活的次数对应-1
    3.或者已经看广告用过1次刷新，那能复活的次数也对应-1
    */
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        GameManager.Instance = this;
    }

    reset() {
        this.time = 0;
        this.maxRefreshNum = 3 + PlayerManager.Instance.magic[GameMagic.refresh];
        this.curRefreshNum = 0;
        this.maxCleanNum = 3 + PlayerManager.Instance.magic[GameMagic.clean];
        this.curCleanNum = 0;
        this.maxSortNum = 3 + PlayerManager.Instance.magic[GameMagic.sort];
        this.curSortNum = 0;
        this.restartNum = 5;
        this.curGold = 0;
        this.playTime = 0;
        this.newGuideStep = 1;
        this.carGoCount = 0;

        this.useClean = false;
        this.hasLeftConveyor = false;
        this.hasRightConveyor = false;
        this.useConveyor = new Map<number, boolean>();
        this.state = GameState.None;
        this.report = new ReportLog();
        this.reportNew = new ReportLogNew();
    }

    playVibrateShort() {
        if (SoundManager.Instance.GetShakeMute()) {
            SDKAdapter.getInstance().HLDDZ_vibrateShort();
        }
    }
    public isCardAD(): number {
        if (this.gameADCount >= this.gameADMax) {
            return 0;
        }

        if (PlayerManager.Instance.vip.count > 0) {
            return 1;
        }

        return 0;
    }

    public isCanAD(): number {
        if (this.gameADCount >= this.gameADMax) {
            return 0;
        }

        if (PlayerManager.Instance.vip.count > 0) {
            return 1;
        }

        if (util.isAppPCGame()) {
            if (PlayerManager.Instance.pcEnergy > 0) {
                return 1;
            }
        }

        return this.canAd;
    }
    //
    addGold(num: number) {
        this.curGold += num;
    }
    //
    useCleanProp() {
        this.useClean = true;
    }

    unuseClean(): boolean {
        if (this.useClean) {
            this.useClean = false;
            return true;
        }

        return false;
    }
    //
    gameResultReport() {
        const log = GameManager.Instance.report;

        const data = `${log.mapID},${log.pass},${log.gkCount},${log.shareCount},${log.adCount},${
            log.adOpen
        },${log.shareOpen},${log.diamond},${log.restartPark},${
            log.restart
        },${log.lockPard},${log.refresh},${log.clean},${log.sort},${log.person},${
            log.time
        },${log.itemCont},${log.abnormal_status_type},`;

        util.Log('data=', data);
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Report, token: LoginRequest.token, param: { data, 'type': 2 } },
            () => {
                util.Log('s');
            },
            () => {
                util.Log('s');
            },
        );
        //
        const logNew = GameManager.Instance.reportNew;

        logNew.mapID = log.mapID; //关卡号
        //logNew.pass = 0;//1结束且过关，2结束未过关，3未结束主动退出
        logNew.shareReward = log.shareCount; //本关分享成功获得奖励数
        logNew.trueShareCount = 0; //本关真分享数（通过真分享返回获得奖励）
        logNew.adReward = log.adCount; //本关看广告成功获得奖励数
        //logNew.trueAdCount = log.adCount;//本关真实看广告数（月卡跳过不算）
        logNew.adOpen = log.adOpen; //本关打开广告弹窗数（无论是否获得广告奖励）
        logNew.shareOpen = log.shareOpen; //本关打开 分享弹窗数（无论是否分享成功）
        logNew.diamond = log.diamond; //本关消耗钻石数
        logNew.time = log.time; //本关玩家耗时数
        logNew.restartPark = log.restartPark; //复活加解锁车位
        logNew.lockPard = log.lockPard; //纯解锁车位
        logNew.restart = log.restart; //纯复活未解锁车位
        logNew.refresh = log.refresh; //刷新
        logNew.clean = log.clean; //消除
        logNew.sort = log.sort; //排序
        logNew.abnormal_status_type = log.abnormal_status_type; // 1：成功通关以及少于解锁三个车位的失败结算退出，2：重复通关，3：解锁三个车位后失败结算退出，4：解锁三个停车位后主动点返回退出，5：未解锁三个停车位但主动点返回退出
        logNew.gkCount = log.gkCount; //本次是第几次该关卡结束
        logNew.person = log.person; //本关玩家成功运走蔬菜（小人）数

        let mapType = 0;
        if (GameManager.Instance.type === StageType.Day) {
            mapType = 1;
        }

        const dataNew = `${logNew.mapID},${logNew.pass},${logNew.shareReward},${
            logNew.trueShareCount
        },${logNew.adReward},${logNew.trueAdCount},${logNew.adOpen},${
            logNew.shareOpen
        },${logNew.diamond},${logNew.time},${logNew.restartPark},${
            logNew.lockPard
        },${logNew.restart},${logNew.refresh},${logNew.clean},${
            logNew.sort
        },${logNew.abnormal_status_type},${logNew.gkCount},${logNew.person},${mapType}`;

        util.Log('dataNew=', dataNew);
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Report, token: LoginRequest.token, param: { 'data': dataNew, 'type': 7 } },
            () => {
                util.Log('s');
            },
            () => {
                util.Log('s');
            },
        );
    }
    //
    async checkGameState(): Promise<void> {
        if (GameManager.Instance.state === GameState.Start) {
            if (0 === MapManager.Instance.getPassLength()) {
                GameManager.Instance.state = GameState.Win;

                this.emitUI(UIEventName.UIGame_showWin);
            }
        }
    }

    checkGameFail() {
        if (MapManager.Instance.getParkByState(ParkState.Idle) || MapManager.Instance.getParkByState(ParkState.Used)) {
            this.resetInvertTime();
        }
    }

    resetInvertTime() {
        this.invertTime = 60 * 1;
    }
    //
    checkPass(isSort = false) {
        if (GameState.Start === this.state) {
            const len = MapManager.Instance.handerPassenger(isSort);

            if (len > 0) {
                this.resetInvertTime();
                this.emitUI(UIEventName.UIGame_refreshPercent);
            } else {
                this.emitUI(UIEventName.UIGame_playNongmin);
            }
        }
    }
    //
    public isUseConveyor() {
        let is = false;
        this.useConveyor.forEach(item => {
            if (item) {
                is = true;
            }
        });

        return is;
    }
    //
    handleGame() {
        this.invertTime--;
        if (this.invertTime <= 0) {
            if (
                !MapManager.Instance.getParkByState(ParkState.Idle) &&
                !MapManager.Instance.getParkByState(ParkState.Used)
            ) {
                const len = MapManager.Instance.handerPassenger();
                if (len > 0) {
                    this.resetInvertTime();
                    return;
                }

                if (this.restartNum <= 0) {
                    GameManager.Instance.state = GameState.Fail;

                    this.emitUI(UIEventName.UIGame_showFail);
                } else {
                    this.restartNum--;
                    this.resetInvertTime();

                    GameManager.Instance.state = GameState.Restart;

                    this.emitUI(UIEventName.UIGame_playOverTipAction);
                }
            } else {
                this.resetInvertTime();
            }
        }
    }
    //
    viewableAdCb() {
        GameManager.Instance.converyorDelayTime = 1;
        GameManager.Instance.state = GameState.Start;
        GameManager.Instance.sdkState = SDKState.None;
        GameManager.Instance.checkPass(true);
    }
    //
    queryViewableAdCount() {
        this.scheduleOnce(() => {
            SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
                GameManager.Instance.canAd = data;
            });
        }, 3.0);
    }
    //
    startQuery(diamond = DiamondSkipAD) {
        this.queryCount = 4;
        this.queryTime = this.queryInvertal[4 - this.queryCount];
        this.queryCount--;
        this.queryDiamond = diamond;

        //this.emitUI(UIControllerName.UIController_UIPayTip, { type: 1 });

        if (SDKAdapter.getInstance().isWebGame()) {
            this.scheduleOnce(() => {
                util.Log('scheduleOnce', this.queryCount, PlayerManager.Instance.HLDDZ_user.diamondCount);
                PlayerManager.Instance.HLDDZ_user.diamondCount += 300;
            }, 2.3);
        }
    }

    handleQuery(dt: number) {
        if (this.queryCount > 0) {
            this.queryTime -= dt;
            if (this.queryTime <= 0) {
                this.queryTime = this.queryInvertal[4 - this.queryCount];
                this.queryCount--;
                util.Log('this.queryTime=', this.queryTime);
                this.queryOrder();
            }
        }
    }

    queryOrder() {
        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('queryOrder', data, PlayerManager.Instance.HLDDZ_user.diamondCount);
            if (PlayerManager.Instance.HLDDZ_user.diamondCount >= this.queryDiamond) {
                this.queryCount = 0;
                this.emitUI(UIEventName.UIBagTip_refreshUI);
                this.emitUI(UIEventName.UIRestart_refreshUI);
                this.emitUI(UIEventName.UICardBuy_refreshUI);
                //this.emitUI(UIControllerName.UIController_UIPaySuccess, { type: 2 });
            }
        });
    }
    //
    async update(dt: number) {
        this.handleQuery(dt);
        if (GameState.Start === this.state) {
            this.handleGame();

            this.bagAwaitTime -= dt;
            GameManager.Instance.converyorDelayTime -= 0.016;
        }

        GameManager.Instance.delayTime -= dt;
    }
}
