import { quietLog } from "../../platform/log";
import { EventManager } from '../../FrameWork/manager/EventManager';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SeverIPs, SoundID, StageType, UIControllerName, UIEventName, UIName } from '../Constant';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { TPlay } from '../types';
import UIEndUICtrl from './UIEndUICtrl';

export default class UITipUICtrl extends UIComponent {
    private type = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);
        this.AddButtonListener('bg/battleBtn', this.onBattleBtnClick, this);
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }
    init(t: number, txt: string) {
        this.type = t;
        this.getChildByUrl('bg/tip/21').active = false;
        if (1 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = '账号发生错误，请重试';
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '取消';
            this.getChildByUrl('bg/battleBtn/New Node').getComponent(cc.Label).string = '重试';
        } else if (2 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = txt;
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '取消';
            this.getChildByUrl('bg/battleBtn/New Node').getComponent(cc.Label).string = '重试';
        } else if (3 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).fontSize = 25;
            if (util.isAppPCGame()) {
                this.getChildByUrl('bg/tip').getComponent(cc.Label).string =
                    '今日使用能量次数过多，暂时无法使用。\n第二天0点可恢复，正常使用能量。\n(备注:月卡次数仅用于免除能量消耗，无法增加使用能量次数)';
            } else {
                if (PlayerManager.Instance.vip.vip_level > 0) {
                    this.getChildByUrl('bg/tip').getComponent(cc.Label).string =
                        '今日广告次数已用完，第二天0点可恢复次数，正常看广告。\n（备注：月卡次数仅用于跳过广告，无法增加看广告次数）';
                } else {
                    this.getChildByUrl('bg/tip').getComponent(cc.Label).string =
                        '今日广告次数已用完，第二天0点可恢复次数，正常看广告。';
                }
            }
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '确定';
            this.getChildByUrl('bg/battleBtn').active = false;
            this.getChildByUrl('bg/closeBtn').setPosition(cc.v3(cc.v3(0, -280)));
        } else if (4 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = '网络发生错误，请重试';
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '取消';
            this.getChildByUrl('bg/battleBtn/New Node').getComponent(cc.Label).string = '重试';
        } else if (5 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = '网络发生错误，请重试';
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '取消';
            this.getChildByUrl('bg/battleBtn/New Node').getComponent(cc.Label).string = '重试';
        } else if (6 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = '网络发生错误，请重试';
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '取消';
            this.getChildByUrl('bg/battleBtn/New Node').getComponent(cc.Label).string = '重试';
        } else if (7 === t) {
            this.getChildByUrl('bg/tip').getComponent(cc.Label).string = txt;
            this.getChildByUrl('bg/closeBtn/New Node').getComponent(cc.Label).string = '返回主界面';
            this.getChildByUrl('bg/battleBtn').active = false;
            this.getChildByUrl('bg/closeBtn').setPosition(cc.v3(0, -280));
        }
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (7 === this.type) {
            GameControl.Instance.reset();
            UIManager.Instance.DestroyUIView(UIName.UIGame);
            UIManager.Instance.DestroyUIView(UIName.UITip);
            this.emitUI(UIControllerName.UIController_uiMain);
            return;
        }

        UIManager.Instance.DestroyUIView(UIName.UITip);
        if (4 === this.type) {
            EventManager.Instance.clear();

            SoundManager.Instance.StopMusic();
            SDKAdapter.getInstance().HLDDZ_backTo();
        }
    }

    async onBattleBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (0 === this.type) {
            if (PlayerManager.Instance.max_stage >= GameManager.Instance.maxMapID) {
                const view = await UIManager.Instance.IE_ShowUIView(UIName.UIEnd);
                if (!view) return;
                view.addComponent(UIEndUICtrl);
                return;
            }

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
                    this._onPlaySuccess.bind(this),
                    this._onPlayFailed.bind(this),
                );
            }
        } else if (1 === this.type) {
            SDKAdapter.getInstance().HLDDZ_requestAuth((data: number) => {
                util.Log('HLDDZ_requestAuth state=', data);
                if (0 === data) {
                    console.error('HLDDZ_requestAuth state=', data);
                    this.emitUI(UIControllerName.UIController_UITip, { type: 1 });
                } else {
                    this.emitUI(UIEventName.UIRoot_getPlayerInfo);
                }

                UIManager.Instance.DestroyUIView(UIName.UITip);
            });
        } else if (2 === this.type) {
            this.emitUI(UIEventName.UIGame_showWin);

            UIManager.Instance.DestroyUIView(UIName.UITip);
        } else if (4 === this.type) {
            this.emitUI(UIEventName.UIRoot_doLogin);
            UIManager.Instance.DestroyUIView(UIName.UITip);
        } else if (5 === this.type) {
            this.emitUI(UIEventName.Play_fail);
            UIManager.Instance.DestroyUIView(UIName.UITip);
        } else if (6 === this.type) {
            this.emitUI(UIEventName.Card_fail);
            UIManager.Instance.DestroyUIView(UIName.UITip);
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
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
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

        GameManager.Instance.type = StageType.Normal;

        UIManager.Instance.removeAllUI();
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onGameFailed(err: unknown) {
        util.Log('_onGameFailed', err);
    }

    async _onPlaySuccess(res: unknown) {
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
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];
        GameManager.Instance.type = StageType.Normal;

        UIManager.Instance.removeAllUI();
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        util.Log('_onPlayFailed', err);

        this.emitUI(UIControllerName.UIController_UITip, { type: 5 });
    }

    // update (dt) {}
}
