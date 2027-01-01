import { quietLog } from "../../../platform/log";
import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    UIEventName,
    GameState,
    UIControllerName,
    NetRequestCode,
    SoundID,
    ModelLevel,
    Items,
    PowerDiamondID,
    UIName,
    DiamondSkipAD,
    SDKState,
    PayIDs,
    TipText,
    GameMagic,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import SDKAdapter from '../../SDKAdapter';
import type {
    WinRequest,
    WinResponse,
    dailyshowResponse,
    ItemUseResponse,
    ErrorResponse,
    MapPlayRewardResponse,
    ItemBuyResponse,
} from '../../types';

export default class UIFailUICtrl extends UIPop {
    private btnAwaitTime = 0;
    private awaitInvertal = 0.3;
    private timeIsSelect = false;
    private rocketIsSelect = false;
    private timeCount = 0;
    private rocketCount = 0;
    private type = 1;
    private TbGlobal = JsonManager.getInstance().getGlobalData(); //全局表
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIFail);

        this.AddButtonListener('bg/useBtn', this.onBattleBtnClick, this);
        this.AddButtonListener('bg/skipBtn', this.onmainBtnClick, this);

        this.AddDelayButtonListener('bg2/useBtn', this.onuse2BtnClick, this);
        this.AddDelayButtonListener('bg2/skipBtn', this.onskip2BtnClick, this);
        this.AddButtonListener('bg2/closeBtn', this.onskip2BtnClick, this);
        this.AddButtonListener('bg/New Label/timeBtn', this.ontimeBtnClick, this);
        this.AddButtonListener('bg/New Label/rocketBtn', this.onrocketBtnClick, this);
        this.addUIEventListener(UIEventName.UIRestart_refreshUI, this.refreshUI, this);

        SDKAdapter.getInstance().HLDDZ_getPlayerProfile((data: number) => {
            util.Log('H_p', data);
        });
        //
        SDKAdapter.getInstance().HLDDZ_queryViewableAdCount((data: number) => {
            GameManager.getInstance().canAd = data;
            util.Log('HLDDZ_queryViewableAdCount data=', data);
        });

        this.refreshUI();

        GameManager.getInstance().state = GameState.Fail;
        GameManager.getInstance().restartCount = 0;
        /*
            【2-结束未过关】定义：弹出复活弹窗，且玩家放弃复活，就是关卡失败了（只是这里UI上，我们不是弹出失败弹窗，而是回到主界面了）
            【3-未结束主动退出】定义： 玩家主动选择返回主界面，或者主动点击重玩。此时没有出现复活弹窗但是关卡结束了。
        */
        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 2; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 2;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();

        GameManager.getInstance().godAdd = 0;

        quietLog(GameManager.getInstance().start_stage);
        if (GameManager.getInstance().start_stage > 0) {
            this.emitUI(UIControllerName.UIController_uiChallengeFailMain);
        }
        GameManager.getInstance().start_stage = 0;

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

    _onRestartSuccess(res: WinResponse) {
        util.Log(res);
        PlayerManager.getInstance().last_win = res['last_win'];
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
        console.error('_onRestartFailed', res);
    }

    initData(data?: { type: number }) {
        data = data || { type: 1 };
        this.type = data.type;
        this.getChildByUrl(`bg/skipBtn/1`).active = 1 === this.type;
        this.getChildByUrl(`bg/skipBtn/2`).active = 2 === this.type;
        this.getChildByUrl(`bg/useBtn/1`).active = 1 === this.type;
        this.getChildByUrl(`bg/useBtn/2`).active = 2 === this.type;
    }

    ontimeBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curGK = PlayerManager.getInstance().getMapID();
        if (curGK < ModelLevel.OutTime) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【加时道具】第18关解锁！' });
            return;
        }

        if (this.timeCount <= 0) {
            this.emitUI(UIControllerName.UIController_UIGameBagBuy, { itemType: Items.Clock });
            return;
        }

        this.timeIsSelect = !this.timeIsSelect;
        this.refreshUI();
    }
    onrocketBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const curGK = PlayerManager.getInstance().getMapID();
        if (curGK < ModelLevel.OutRocket) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【火箭道具】第22关解锁！' });
            return;
        }

        if (this.rocketCount <= 0) {
            this.emitUI(UIControllerName.UIController_UIGameBagBuy, { itemType: Items.OutRocket });
            return;
        }

        this.rocketIsSelect = !this.rocketIsSelect;
        this.refreshUI();
    }
    onBattleBtnClick() {
        if (this.timeIsSelect) {
            GameManager.getInstance().outClockCount = 1;
        }
        if (this.rocketIsSelect) {
            GameManager.getInstance().outRocketCount = 1;
        }

        PlayerManager.getInstance().last_win = 0;
        GameManager.getInstance().reportNew.Resulte1++;

        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        if (power <= 0 && curTime >= powerTime) {
            let index = 0;
            for (const id of PowerDiamondID) {
                const shopItem = PlayerManager.getInstance().getShopDataItem(id);
                if (!shopItem || shopItem['count'] >= shopItem['max']) {
                    index++;
                    continue;
                }
                this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index, fromData: 'inGame' });
                this.closeSelf();
                return;
            }
        }

        this.emitUI(UIEventName.UIGame_AmazingTip);
        PlayerManager.getInstance().auto_count = 0;
        this.emitUI(UIEventName.GameRestart);
        this.closeSelf();
    }

    _onStageOpSuccess(response: MapPlayRewardResponse) {
        util.Log('stageOp success=', response);
        PlayerManager.getInstance().last_win = response['last_win'];
        if (response && response['start_stage']) {
            const daily = PlayerManager.getInstance().getDailyshow();
            daily['start_stage'] = response['start_stage'];
        }
        GameManager.getInstance().reportNew.Resulte1++;

        this.emitUI(UIEventName.UIGame_AmazingTip);

        PlayerManager.getInstance().auto_count = 0;
        this.emitUI(UIEventName.GameRestart);
        this.closeSelf();
    }

    _onStageOpFail(response: ErrorResponse) {
        util.Log('stageOp failed=', response);
        this.emitUI(UIControllerName.UIController_UITipPower);
    }

    onCloseBtnClick() {
        this.emitUI(UIControllerName.UIController_uiRestart);
        this.closeSelf();
    }

    protected start(): void {
        this.emitUI(UIEventName.UIGame_refreshBagVisible, { isActive: false });
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    isUseSpeical() {
        if (util.isAppPCGame()) {
            return false;
        }

        return true;
    }

    onRefreshBtnClick() {
        GameManager.getInstance().state = GameState.Start;
        this.emitUI(UIEventName.UIGame_onRefreshClick);
        UIManager.Instance.DestroyUIView(UIName.UIRestart);
    }

    refreshUI() {
        this.getChildByUrl('bg2/tip2/num').getComponent(cc.Label).string =
            `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`;
        this.timeCount = PlayerManager.getInstance().getItemNum(Items.Clock);
        this.rocketCount = PlayerManager.getInstance().getItemNum(Items.OutRocket);
        const curGK = PlayerManager.getInstance().getMapID();

        this.getChildByUrl('bg/New Label/timeBtn/normal').active = curGK >= ModelLevel.OutTime;
        this.getChildByUrl('bg/New Label/timeBtn/lock').active = curGK < ModelLevel.OutTime;
        this.getChildByUrl('bg/New Label/rocketBtn/normal').active = curGK >= ModelLevel.OutRocket;
        this.getChildByUrl('bg/New Label/rocketBtn/lock').active = curGK < ModelLevel.OutRocket;

        this.getChildByUrl('bg/New Label/rocketBtn/normal/bg/num').getComponent(cc.Label).string =
            this.rocketCount.toString();
        this.getChildByUrl('bg/New Label/rocketBtn/normal/add').active = false; //this.rocketCount <= 0 && !this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/select').active = this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/43').active = !this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/ty').active = this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/gray').active = !this.rocketIsSelect;

        this.getChildByUrl('bg/New Label/timeBtn/normal/bg/num').getComponent(cc.Label).string =
            this.timeCount.toString();
        this.getChildByUrl('bg/New Label/timeBtn/normal/add').active = false; //this.timeCount <= 0 && !this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/43').active = !this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/select').active = this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/gray').active = !this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/ty').active = this.timeIsSelect;
    }

    onskip2BtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg').active = true;
        this.getChildByUrl('bg2').active = false;
    }

    onuse2BtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (PlayerManager.getInstance().HLDDZ_user.diamondCount < DiamondSkipAD) {
            if (PlayerManager.getInstance().canBuyDiamond === 0) {
                this.emitUI(UIControllerName.UIController_UIDiamondTip);
                return; //不可充值
            }
            this.emitUI(UIControllerName.UIController_UIDiamondBuy);
            GameManager.getInstance().state = GameState.Start;
            UIManager.Instance.DestroyUIView(UIName.UIRestart);
            return;
        }

        this.getChildByUrl('bg').active = true;
        this.getChildByUrl('bg2').active = false;
        this.btnAwaitTime = 20.0;
        GameManager.getInstance().sdkState = SDKState.Diamond;
        const billNo = PlayerManager.getInstance().HLDDZ_user.userid + Date.now();
        SDKAdapter.getInstance().HLDDZ_payDiamond(PayIDs['Bag'], billNo, (data: number) => {
            GameManager.getInstance().sdkState = SDKState.None;
            util.Log(data);
            if (1 === data) {
                GameManager.getInstance().report.diamond += DiamondSkipAD;
                GameManager.getInstance().diamondCount = PlayerManager.getInstance().HLDDZ_user.diamondCount;

                this.skillUse();
            } else if (data < 0) {
                if (-1 === data || -100016 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond1 });
                } else {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appDiamond2 });
                }
            }
            this.btnAwaitTime = 2.0;
        });
    }

    onskipBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);
        this.getChildByUrl('bg2/tip2/num').getComponent(cc.Label).string =
            `${PlayerManager.getInstance().HLDDZ_user.diamondCount}`;
        this.getChildByUrl('bg').active = false;
        this.getChildByUrl('bg2').active = true;
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        const adNum = PlayerManager.getInstance().ad;
        if (adNum > this.TbGlobal[0]['ad_max']) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }

        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        this.btnAwaitTime = 20;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            if (1 === data) {
                PlayerManager.getInstance().setAdAdd();
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;
                this.skillUse();

                DataManager.getInstance().queryViewableAdCount();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }

            this.btnAwaitTime = 2.0;
        });
    }

    skillUse() {
        //
        GameManager.getInstance().state = GameState.Start;
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.UIGame_onBagClick, GameMagic.Rocket);
        UIManager.Instance.DestroyUIView(UIName.UIRestart);
    }

    _onItemBuySuccess(data: ItemBuyResponse) {
        util.Log(data);
        const id = data['items'][0]['id'];
        const num = data['items'][0]['num'];

        PlayerManager.getInstance().magic[id] = num;
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        //
        GameManager.getInstance().state = GameState.Start;
        this.emitUI(UIEventName.UIGame_netRefresh);
        this.emitUI(UIEventName.UIGame_onRefreshClick);
        UIManager.Instance.DestroyUIView(UIName.UIRestart);
    }

    _onItemBuyFailed(response: ErrorResponse) {
        console.error('ItemBuyFailed', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    onmainBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (1 === this.type) {
            this.netFail();
        } else {
            this.closeSelf();
        }
    }

    netFail() {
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
        PlayerManager.getInstance().last_win = res['last_win'];
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        //
        this.exit();
    }

    async exit() {
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        PlayerManager.getInstance().last_win = 0;
        this.emitUI(UIControllerName.UIController_uiMain);

        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
    }

    _onWinFailed(response: ErrorResponse) {
        console.error('WinFailed', response);
        this.btnAwaitTime = 0;
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    onuseGrayBtnClick() {
        util.Log('onuseGrayBtnClick');
        this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
    }

    update(dt: number) {
        super.update(dt);
        this.btnAwaitTime -= dt;
    }
}
