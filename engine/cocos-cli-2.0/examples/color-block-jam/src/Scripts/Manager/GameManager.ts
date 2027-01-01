import { quietLog } from "../../platform/log";
import { EventManager } from '../../FrameWork/manager/EventManager';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { util } from '../../FrameWork/Utils/util';
import { GameState, GameType, NetRequestCode, SDKState, UIControllerName, UIEventName } from '../Constant';
import ErrorMessage from '../ErrorMessage';
import type GameCreate from '../Game/GameCreate';
import type { GameSkill } from '../Game/GameSkill';
import SDKAdapter from '../SDKAdapter';
import {
    type ErrorResponse,
    MapData,
    type MapPlayRewardRequest,
    type MapPlayRewardResponse,
    type PlayResponse,
    ReportLog,
    ReportLogNew,
    type ReportRequest,
    type ReportResponse,
} from '../types';
import PlayerManager from './PlayerManager';
import SpriteAtlasManager from './SpriteAtlasManager';

export default class GameManager {
    public state: number = GameState.None;
    public sdkState: number = SDKState.None;
    public time = 0;
    public canAd = 0;
    public moveBlockID = -999999;

    public report: ReportLog = new ReportLog();
    public reportNew: ReportLogNew = new ReportLogNew();
    public maxMapID = 200;
    public gameMD5Time = 0;
    public gameADCount = 0;
    public reportADCount = 0;
    public gameADMax = 60;
    public casualReviveAdCount = 0; //本局休闲模式复活广告次数
    public bagAwaitTime = 0;
    public bagTipTime = -99999;
    public bagTipCount = 0;
    public blockTotalCount = 0;
    public dayMax = 0;
    public outRocketCount = 0; //局外火箭次数
    public outClockCount = 0; //局外时钟次数
    public coolDownTime = 0;
    public diamondCount = 0; //纪录充值前的钻石
    public gameSkill!: GameSkill;
    public gameCreate!: GameCreate;
    public failType = 0; //1时间到时 2炸弹到时 3闭门
    public start_stage = 0;
    public gameMap: MapData = new MapData();
    public level = 0;
    public guide_level = 0;
    public last_lose = 0; //连败
    public useBagType = 0;
    public restartCount = 0;
    public isFirst = true;
    public useSkillAwaitTime = 0;
    public isWin = false;
    public keyCloseCount = 0;
    public scissorsCloseCount = 0;
    public iceBlockCount = 0;
    public boxBlockCount = 0;
    public noColorBlockCount = 0;
    public noColorBlock2Count = 0;
    public gateCloseCount = 0;
    public iceCloseCount = 0;
    public dirCloseCount = 0;
    public doubleCloseCount = 0;
    public starCloseCount = 0;
    public godAdd = 0;
    public gamePlayArr: number[] = []; //游戏玩法数组
    public start_time = 0;

    private static instance: GameManager;

    public static getInstance() {
        if (!GameManager.instance) {
            GameManager.instance = new GameManager();
        }
        return GameManager.instance;
    }

    reset() {
        this.moveBlockID = -999999;
        this.time = 0;
        this.bagTipTime = -99999;
        this.bagTipCount = 0;
        this.coolDownTime = 0;
        this.restartCount = 0;
        this.casualReviveAdCount = 0;
        this.useBagType = 0;
        this.blockTotalCount = 0;
        this.state = GameState.None;
        this.sdkState = SDKState.None;
        GameManager.getInstance().reportNew.Resulte4 = 0;
    }

    HLDDZ_vibrateShort() {
        if (SoundManager.Instance.GetShakeMute()) {
            SDKAdapter.getInstance().HLDDZ_vibrateShort();
        }
    }

    stageOp() {
        EventManager.getInstance().emit(UIEventName.UIGame_operation);
        if (GameManager.getInstance().state === GameState.Await) {
            GameManager.getInstance().state = GameState.Start;
            EventManager.getInstance().emit(UIEventName.UIGame_refreshBagUI);
            if (GameManager.getInstance().isFirst) {
                HttpManager.Instance.request<MapPlayRewardResponse, MapPlayRewardRequest>(
                    {
                        msgId:
                            PlayerManager.getInstance().type === GameType.Stage
                                ? NetRequestCode.casualOp
                                : NetRequestCode.stageOp,
                        param: { 'role_id': 0, 'id': 0 },
                    },
                    this._onStageOpSuccess.bind(this),
                    this._onStageOpFail.bind(this),
                );
            } else {
                HttpManager.Instance.request<MapPlayRewardResponse, MapPlayRewardRequest>(
                    {
                        msgId:
                            PlayerManager.getInstance().type === GameType.Stage
                                ? NetRequestCode.casualOp
                                : NetRequestCode.stageOp,
                        param: { 'role_id': 0, 'id': 1 },
                    },
                    this._onStageOpSuccess.bind(this),
                    this._onStageOpFail.bind(this),
                );
            }
            GameManager.getInstance().isFirst = false;
        }
    }

    _onStageOpSuccess(response: MapPlayRewardResponse) {
        util.Log('stageOp success=', response);
        //GameManager.getInstance().gameMD5Time = response["end_time"];
        GameManager.getInstance().last_lose = response['last_lose'];
        if (PlayerManager.getInstance().type !== GameType.Stage && response && response['last_win']) {
            PlayerManager.getInstance().last_win = response['last_win'];
        }
        if (response && response['start_stage']) {
            const daily = PlayerManager.getInstance().getDailyshow();
            daily['start_stage'] = response['start_stage'];
        }

        const daily = PlayerManager.getInstance().getDailyshow();
        quietLog('daily:', daily);
        if (daily && daily['start_stage'] > 0) {
            GameManager.getInstance().start_stage = daily['start_stage'];
        } else {
            GameManager.getInstance().start_stage = 0;
        }
        quietLog('start_stage=', GameManager.getInstance().start_stage);
    }

    _onStageOpFail(response: ErrorResponse) {
        util.Log('stageOp failed=', response);
        if (response['code'] > 70000) {
            EventManager.getInstance().emit(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.state = GameState.Pause;
            EventManager.getInstance().emit(UIControllerName.UIController_uiCommon, {
                type: 1, texts: [], fromData: 'stageOpNetworkError',
            });
        }
    }

    public useSkill(block: cc.Node, pos: cc.Vec2) {
        this.gameSkill.useSkill(block, pos);
    }

    public isCardAD(): number {
        if (this.gameADCount >= this.gameADMax) {
            return 0;
        }

        return 0;
    }

    public isCanAD(): number {
        if (this.gameADCount >= this.gameADMax) {
            return 0;
        }

        return this.canAd;
    }
    //
    setDataMap(response: PlayResponse) {
        ErrorMessage.settlementReentered({
            stage: response['stage'],
            chapter: PlayerManager.getInstance().getMapID(),
            mode: PlayerManager.getInstance().type,
            progressAfter: response['stage'],
            displayedStageAfterReenter: PlayerManager.getInstance().getCurrentPassStage(),
            pendingSubmissionRecovered: false,
            serverResult: {
                'stage': response['stage'],
                'current_stage': response['current_stage'],
                'max_stage': response['max_stage'],
                'last_lose': response['last_lose'],
            },
        });
        GameManager.getInstance().gameADCount = response['ad_count'];
        GameManager.getInstance().gameADMax = response['ad_max'];
        GameManager.getInstance().dayMax = response['day_max'];
        GameManager.getInstance().last_lose = response['last_lose'];
        GameManager.getInstance().gameMD5Time = response['end_time'];
        GameManager.getInstance().level = response['level'] || 0;
        GameManager.getInstance().guide_level = response['guide_level'] || 0;

        if (response['map'] !== '') {
            const map = JSON.parse(response['map']);
            util.Log('map=', map);
            GameManager.getInstance().gameMap = map;
        }
        if (response['start_time']) {
            GameManager.getInstance().start_time = response['start_time'];
        }
    }
    //
    gameResultReport() {
        const log = GameManager.getInstance().report;
        //
        const logNew = GameManager.getInstance().reportNew;

        logNew.mapID = log.mapID; //关卡号
        logNew.shareReward = log.shareCount; //本关分享成功获得奖励数
        logNew.trueShareCount = 0; //本关真分享数（通过真分享返回获得奖励）
        logNew.adReward = log.adCount; //本关看广告成功获得奖励数
        logNew.adOpen = log.adOpen; //本关打开广告弹窗数（无论是否获得广告奖励）
        logNew.shareOpen = log.shareOpen; //本关打开 分享弹窗数（无论是否分享成功）
        logNew.diamond = log.diamond; //本关消耗钻石数
        logNew.time = log.time; //本关玩家耗时数
        logNew.refresh = log.refresh; //刷新
        logNew.clean = log.clean; //消除
        logNew.match = log.match; //匹配

        //服务器做是否作弊判断
        logNew.Resulte5 = GameManager.getInstance().blockTotalCount;

        if (PlayerManager.getInstance().expStrategies.includes(7261066)) {
            logNew.Resulte6 = 7261066;
        } else if (PlayerManager.getInstance().expStrategies.includes(7261067)) {
            logNew.Resulte6 = 7261067;
        }

        const dataNew = `${logNew.mapID},${logNew.pass},${logNew.shareReward},${logNew.trueShareCount},${
            logNew.adReward
        },${logNew.trueAdCount},${logNew.adOpen},${logNew.shareOpen},${
            logNew.diamond
        },${logNew.time},${logNew.Field1},${logNew.Field2},${logNew.Field3},${
            logNew.Field4
        },${logNew.Field5},${logNew.Field6},${logNew.Field7},${logNew.Field8},${
            logNew.Field9
        },${logNew.Resulte1},${logNew.Resulte2},${logNew.Resulte3},${logNew.Resulte4},${logNew.Resulte5},${logNew.Resulte6},${PlayerManager.getInstance().type}`;

        util.Log('dataNew=', dataNew);
        const params2: ReportRequest = {
            'data': dataNew,
            'type': 7,
        };

        HttpManager.Instance.request<ReportResponse, ReportRequest>(
            {
                msgId: NetRequestCode.Report,
                param: params2,
            },
            (responseData: ReportResponse) => {
                util.Log('s', responseData);
            },
            () => {
                util.Log('s');
            },
        );
    }
    //
    viewableAdCb() {
        GameManager.getInstance().sdkState = SDKState.None;
    }
    //
    update(dt: number) {
        if (GameState.Start === this.state) {
            if (SDKState.None === GameManager.getInstance().sdkState) {
                this.bagAwaitTime -= dt;
                this.bagTipTime += dt;

                this.time += dt;
            }
        }
    }
}
