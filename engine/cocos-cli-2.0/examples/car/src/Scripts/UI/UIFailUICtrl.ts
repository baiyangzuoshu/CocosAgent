import { quietLog } from "../../platform/log";
import { MD5 } from '../../FrameWork/Lib/MD5';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SeverIPs, SoundID, StageType, UIControllerName, UIEventName, UIName } from '../Constant';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import { type NetPlay, type TPlay } from '../types';

export default class UIFailUICtrl extends UIComponent {
    onLoad() {
        SoundManager.Instance.PlaySound(SoundID.fail);
        this.emitUI(UIEventName.UIGame_playBanyunlose);

        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.initUI();

        this.AddButtonListener('normal/mainBtn', this.onBtnClick, this);
        this.AddButtonListener('day/mainBtn', this.onBtnClick, this);
        this.AddButtonListener('day/battleBtn', this.onBattleClick, this);

        const val = `${GameManager.Instance.gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);
        if (GameManager.Instance.type === StageType.Day) {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.SignResult,
                    token: LoginRequest.token,
                    param: { token, 'win': 0, 'ad': GameManager.Instance.reportADCount },
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        } else {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.Result,
                    token: LoginRequest.token,
                    param: {
                        token,
                        'win': 0,
                        'time': Math.floor(GameManager.Instance.time),
                        'num': GameManager.Instance.curGold,
                        'ad': GameManager.Instance.reportADCount,
                    },
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        }
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    _onPlaySuccess(responseData: unknown) {
        let mapID = PlayerManager.Instance.getMapID();
        if (GameManager.Instance.type === StageType.Day) {
            mapID = GameManager.Instance.dayStageID;
        }

        GameManager.Instance.report.mapID = mapID;
        GameManager.Instance.report.pass = 0;
        GameManager.Instance.report.gkCount = 1;
        GameManager.Instance.reportNew.pass = 2;
        GameManager.Instance.report.time = Math.floor(GameManager.Instance.time);
        const park = GameManager.Instance.report.restartPark + GameManager.Instance.report.lockPard;
        if (park >= 3) {
            GameManager.Instance.report.abnormal_status_type = 2;
            GameManager.Instance.reportNew.abnormal_status_type = 1;
        }

        GameManager.Instance.gameResultReport();
        util.Log(responseData);
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }

    async initUI() {
        const mapID = PlayerManager.Instance.getMapID();
        let configMapID = mapID;
        if (configMapID > 10000) {
            configMapID = 9001 + ((configMapID - 10001) % 1000);
        }

        const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(`${configMapID}`)) as IConfigCar_Map;
        const iconNode = this.getChildByUrl('13/icon');
        const iconSprite = iconNode.getComponent(cc.Sprite);

        iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(`veg_${jsonData['icon']}`) as cc.SpriteFrame;

        if (mapID > 10000) {
            this.getChildByUrl('13').active = false;
        }

        this.getChildByUrl('normal').active = false;
        this.getChildByUrl('day').active = false;
        if (GameManager.Instance.type === StageType.Day) {
            this.getChildByUrl('day').active = true;
            const timeNode = this.getChildByUrl('day/8/tip/num');
            timeNode.getComponent(cc.Label).string =
                `${100 - Math.floor((MapManager.Instance.getPassLength() * 100) / MapManager.Instance.curTotal)}%`;

            this.getChildByUrl('day')
                .getChildByName('13')
                .getChildByName(`skill${PlayerManager.Instance.sign_game}`).active = true;
        } else {
            this.getChildByUrl('normal').active = true;
            this.getChildByUrl('day').getChildByName('13').active = false;
            const timeNode = this.getChildByUrl('normal/8/tip/num');
            timeNode.getComponent(cc.Label).string =
                `${100 - Math.floor((MapManager.Instance.getPassLength() * 100) / MapManager.Instance.curTotal)}%`;

            if (mapID > 10000) {
                const normal8 = this.getChildByUrl('normal/8');
                normal8.setPosition(cc.v3(normal8.position.x, 0, normal8.position.z));

                const tip = this.getChildByUrl('normal/8/tip');
                const tipLabel = tip.getComponent(cc.Label) as cc.Label;
                tipLabel.string = '当前进度        ！还差一点就可以通关啦！';
                timeNode.setPosition(cc.v2(-89, 0));
            }
        }
    }

    async onBtnClick() {
        GameControl.Instance.reset();
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIGame);
        UIManager.Instance.DestroyUIView(UIName.UIFail);

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    onBattleClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.Instance.type === StageType.Day) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.SignPlay, token: LoginRequest.token, param: {} },
                this._onSignPlaySuccess.bind(this),
                this._onSignPlayFailed.bind(this),
            );
        } else {
            if (SeverIPs.official === HttpRequest.address) {
                LoginRequest.requestStart(
                    {
                        msgId: NetRequestCode.Game,
                        token: LoginRequest.token,
                        param: { 'id': PlayerManager.Instance.getMapID() },
                    },
                    this._onGameSuccess.bind(this),
                    this._onGameFailed.bind(this),
                );
            } else {
                LoginRequest.requestStart(
                    {
                        msgId: NetRequestCode.Play,
                        token: LoginRequest.token,
                        param: { 'id': PlayerManager.Instance.getMapID() },
                    },
                    this._onPlaySuccess2.bind(this),
                    this._onPlayFailed2.bind(this),
                );
            }
        }
    }

    async _onGameSuccess(res: unknown) {
        const responseData: TPlay = res as TPlay;

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                    PlayerManager.Instance.setMapID(k['stage_id']);
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];
        quietLog('gameADCount=', GameManager.Instance.gameADCount);

        UIManager.Instance.DestroyUIView(UIName.UIFail);
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onGameFailed(err: unknown) {
        util.Log(err);
    }

    async _onPlaySuccess2(res: unknown) {
        const responseData: TPlay = res as TPlay;

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];
        quietLog('gameADCount=', GameManager.Instance.gameADCount);
        UIManager.Instance.DestroyUIView(UIName.UIFail);
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onPlayFailed2(err: unknown) {
        util.Log(err);
    }

    _onSignPlaySuccess(res: unknown) {
        const responseData: {
            map: NetPlay[];
            stage: number;
            max_stage: number;
            current_stage: number;
            end_time: number;
        } = res as { map: NetPlay[]; stage: number; max_stage: number; current_stage: number; end_time: number };

        for (const k of responseData['map']) {
            if (k['map'] !== '[]' && k['map'] !== '') {
                GameManager.Instance.netChange = k['change'];
                GameManager.Instance.netOdd = k['odd'];
                GameManager.Instance.netGold = k['gold'];
                GameManager.Instance.netDiff = k['diff'];
                GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));

                GameManager.Instance.dayStageID = k['stage_id'];
            }
        }

        PlayerManager.Instance.sign_game = responseData['current_stage'];
        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.type = StageType.Day;

        UIManager.Instance.DestroyUIView(UIName.UIFail);

        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onSignPlayFailed(err: unknown) {
        util.Log('_onSignPlayFailed', err);
    }
}
