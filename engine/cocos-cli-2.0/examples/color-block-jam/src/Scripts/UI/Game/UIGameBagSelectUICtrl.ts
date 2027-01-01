import { quietLog } from "../../../platform/log";
import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    UIEventName,
    Items,
    ModelLevel,
    NetRequestCode,
    SoundID,
    UIControllerName,
    UIName,
    PowerDiamondID,
    GameState,
    SeverIPs,
} from '../../Constant';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import {
    ReportLog,
    ReportLogNew,
    type ErrorResponse,
    type shopItemRequest,
    type WinRequest,
    type WinResponse,
    type dailyshowResponse,
    type ItemUseResponse,
    type PlayResponse,
    type chaGuild,
    type MapPlayRewardResponse,
    type PlayTestRequest,
} from '../../types';

export default class UIGameBagSelectUICtrl extends UIPop {
    private timeIsSelect = false;
    private rocketIsSelect = false;
    private timeCount = 0;
    private rocketCount = 0;
    private type = 0;
    private itemInfo!: cc.Node;

    private stageGuildNum = 0;
    private awaitTime = 0;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameBagSelect);
        this.AddButtonListener('bg/closeBtn', this.oncloseBtnClick, this);
        this.AddButtonListener('bg2/closeBtn', this.oncloseBtnClick, this);
        this.AddButtonListener('bg/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg2/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/New Label/timeBtn', this.ontimeBtnClick, this);
        this.AddButtonListener('bg/New Label/rocketBtn', this.onrocketBtnClick, this);
        this.AddButtonListener('bg2/guide18/timeBtn', this.ontimeBtnClick, this);
        this.AddButtonListener('bg2/guide22/rocketBtn', this.onrocketBtnClick, this);
        this.AddButtonListener('bg2/guideStart/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg2/New Label/timeBtn', this.ontimeBtnClick, this);
        this.AddButtonListener('bg2/New Label/rocketBtn', this.onrocketBtnClick, this);

        this.AddButtonListener('bg/rewardInfo/63', this.onClickTips2, this);

        this.AddButtonListener('bg/New Label/63', this.onClickTips1, this);
        this.AddButtonListener('bg2/New Label/63', this.onClickTips3, this);

        this.addUIEventListener(UIEventName.UIGameBagSelectUICtrl_refreshUI, this.refreshUI, this);

        this.timeCount = PlayerManager.getInstance().getItemNum(Items.Clock);
        this.rocketCount = PlayerManager.getInstance().getItemNum(Items.OutRocket);
        GameManager.getInstance().outRocketCount = 0;
        GameManager.getInstance().outClockCount = 0;
        const last_win = PlayerManager.getInstance().getLastWin() > 3 ? 3 : PlayerManager.getInstance().getLastWin();
        const lineSp = this.getChildByUrl('bg/rewardInfo/line1/line2').getComponent(cc.Sprite);
        lineSp.fillRange = last_win / 3;
        this.getChildByUrl(`bg/rewardInfo/boomtime${last_win}`).active = true;
        util.Log('last_win', lineSp.fillRange, last_win, PlayerManager.getInstance().getLastWin());
        util.Log('getGlobalData', JsonManager.getInstance().getGlobalData());
        if (last_win > 0) {
            const path = `last_win${last_win}`;
            const globalData = JsonManager.getInstance().getGlobalData();
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const lastData = (globalData[0] as any)[path];
            for (const d of lastData) {
                if (d['id'] === Items.Clock) {
                    //this.getChildByUrl("bg/New Label/clockNum").getComponent(cc.Label).string = d["num"].toString();
                }
                if (d['id'] === Items.OutRocket) {
                    //this.getChildByUrl("bg/New Label/rocketNum").getComponent(cc.Label).string = d["num"].toString();
                }
            }
            util.Log('lastData', lastData);
        }

        this.getChildByUrl('bg/name').getComponent(cc.Label).string = `第${PlayerManager.getInstance().getMapID()}关`;
        this.getChildByUrl('bg2/name').getComponent(cc.Label).string = `第${PlayerManager.getInstance().getMapID()}关`;

        this.getChildByUrl('bg').active = PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag;
        this.getChildByUrl('bg2').active = PlayerManager.getInstance().getMapID() < ModelLevel.OutBag;
        this.refreshUI();
        if (PlayerManager.getInstance().getMapID() < ModelLevel.OutTime) {
            this.node.active = false;
            this.netPlay();
        }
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

        this.registerInfoTouchEvent();
    }

    registerInfoTouchEvent(): void {
        this.itemInfo = this.getChildByUrl('info');
        this.itemInfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    nodeTouchStartEvent(): boolean {
        if (!this.itemInfo) return true;

        this.itemInfo.active = false;
        return true;
    }

    private async onClickTips2() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UILianshengRule);
    }

    onClickTips3() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const worldPos = this.getChildByUrl('bg2/New Label/63').convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.itemInfo.convertToNodeSpaceAR(worldPos);
        this.itemInfo.active = true;
        this.itemInfo.getChildByName('bg').setPosition(cc.v3(nodePos.x - 125, nodePos.y + 75));
    }

    private onClickTips1() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const worldPos = this.getChildByUrl('bg/New Label/63').convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.itemInfo.convertToNodeSpaceAR(worldPos);
        this.itemInfo.active = true;
        this.itemInfo.getChildByName('bg').setPosition(cc.v3(nodePos.x - 125, nodePos.y + 75));
    }

    onClickTipsFale() {
        this.getChildByUrl('bg/rewardInfo/63/bg').active = false;
        this.getChildByUrl('bg/New Label/63/bg').active = false;
        this.unschedule(this.onClickTipsFale);
    }

    //设置商城
    private _setShopShowFailed(res: ErrorResponse) {
        util.Log('_setPowerFailed', res);
    }
    private _setShopShow(data: Record<number, shopItemRequest>) {
        PlayerManager.getInstance().setShopData(data);
    }

    refreshUI() {
        this.timeCount = PlayerManager.getInstance().getItemNum(Items.Clock);
        this.rocketCount = PlayerManager.getInstance().getItemNum(Items.OutRocket);
        const curGK = PlayerManager.getInstance().getMapID();
        let last_win = PlayerManager.getInstance().getLastWin() > 3 ? 3 : PlayerManager.getInstance().getLastWin();
        last_win = ModelLevel.OutBag > curGK ? 0 : last_win;
        const lineSp = this.getChildByUrl('bg/rewardInfo/line1/line2').getComponent(cc.Sprite);
        const linenum = this.getChildByUrl('bg/rewardInfo/line1/num').getComponent(cc.Label);
        lineSp.fillRange = last_win / 3;
        linenum.string = `${last_win}/3`;
        this.getChildByUrl('bg/New Label/timeBtn/normal').active = curGK >= ModelLevel.OutTime;
        this.getChildByUrl('bg/New Label/timeBtn/lock').active = curGK < ModelLevel.OutTime;
        this.getChildByUrl('bg/New Label/rocketBtn/normal').active = curGK >= ModelLevel.OutRocket;
        this.getChildByUrl('bg/New Label/rocketBtn/lock').active = curGK < ModelLevel.OutRocket;

        this.getChildByUrl('bg/New Label/rocketBtn/normal/bg/num').getComponent(cc.Label).string =
            this.rocketCount.toString();
        this.getChildByUrl('bg/New Label/rocketBtn/normal/add').active = !this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/select').active = this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/43').active = !this.rocketIsSelect;
        this.getChildByUrl('bg/New Label/rocketBtn/normal/ty').active = this.rocketIsSelect;

        this.getChildByUrl('bg/New Label/timeBtn/normal/bg/num').getComponent(cc.Label).string =
            this.timeCount.toString();

        this.getChildByUrl('bg/New Label/timeBtn/normal/add').active = !this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/select').active = this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/43').active = !this.timeIsSelect;
        this.getChildByUrl('bg/New Label/timeBtn/normal/ty').active = this.timeIsSelect;

        this.refreshUIBG2();
    }

    refreshUIBG2() {
        this.timeCount = PlayerManager.getInstance().getItemNum(Items.Clock);
        this.rocketCount = PlayerManager.getInstance().getItemNum(Items.OutRocket);
        const curGK = PlayerManager.getInstance().getMapID();
        this.getChildByUrl('bg2/New Label/timeBtn/normal').active = curGK >= ModelLevel.OutTime;
        this.getChildByUrl('bg2/New Label/timeBtn/lock').active = curGK < ModelLevel.OutTime;
        this.getChildByUrl('bg2/New Label/rocketBtn/normal').active = curGK >= ModelLevel.OutRocket;
        this.getChildByUrl('bg2/New Label/rocketBtn/lock').active = curGK < ModelLevel.OutRocket;

        this.getChildByUrl('bg2/New Label/rocketBtn/normal/bg/num').getComponent(cc.Label).string =
            this.rocketCount.toString();
        this.getChildByUrl('bg2/guide22/rocketBtn/normal/bg/num').getComponent(cc.Label).string =
            this.rocketCount.toString();
        this.getChildByUrl('bg2/New Label/rocketBtn/normal/add').active = !this.rocketIsSelect;
        this.getChildByUrl('bg2/New Label/rocketBtn/normal/select').active = this.rocketIsSelect;
        this.getChildByUrl('bg2/New Label/rocketBtn/normal/43').active = !this.rocketIsSelect;
        this.getChildByUrl('bg2/New Label/rocketBtn/normal/ty').active = this.rocketIsSelect;

        this.getChildByUrl('bg2/New Label/timeBtn/normal/bg/num').getComponent(cc.Label).string =
            this.timeCount.toString();
        this.getChildByUrl('bg2/guide18/timeBtn/normal/bg/num').getComponent(cc.Label).string =
            this.timeCount.toString();
        this.getChildByUrl('bg2/New Label/timeBtn/normal/add').active = !this.timeIsSelect;
        this.getChildByUrl('bg2/New Label/timeBtn/normal/43').active = !this.timeIsSelect;
        this.getChildByUrl('bg2/New Label/timeBtn/normal/select').active = this.timeIsSelect;
        this.getChildByUrl('bg2/New Label/timeBtn/normal/ty').active = this.timeIsSelect;

        const stageGuild = PlayerManager.getInstance().stageGuide;
        if (stageGuild < ModelLevel.OutTime && curGK >= ModelLevel.OutTime) {
            this.getChildByUrl('bg2/guide18').active = true;
        } else if (stageGuild < ModelLevel.OutRocket && curGK >= ModelLevel.OutRocket) {
            this.getChildByUrl('bg2/guide22').active = true;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        util.Log('this.type=', this.type);

        if (1 === this.type) {
            this.netFail();
        }
        if (2 === this.type) {
            quietLog('上报oncloseBtnClick');
            const mapID = PlayerManager.getInstance().getMapID();
            GameManager.getInstance().report.mapID = mapID;
            GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
            GameManager.getInstance().report.gkCount = 1;
            GameManager.getInstance().reportNew.pass = 3;
            GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
            GameManager.getInstance().gameResultReport();
            this.netFail();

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
        } else {
            this.closeSelf();
        }
    }

    _onRestartSuccess(res: WinResponse) {
        util.Log(res);
        PlayerManager.getInstance().last_win = res['last_win'];
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        GameManager.getInstance().godAdd = 0;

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

    netFail() {
        this.exit();
    }

    exit() {
        GameControl.Instance.reset();

        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    _onWinSuccess(res: WinResponse) {
        util.Log(res);
        //
        this.exit();
    }

    _onWinFailed(res: ErrorResponse) {
        console.error('WinFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        this.exit();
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
        const stageGuild = PlayerManager.getInstance().stageGuide;
        if (stageGuild < ModelLevel.OutTime && curGK >= ModelLevel.OutTime) {
            this.getChildByUrl('bg2/guide18').active = false;
            this.getChildByUrl('bg2/guideStart').active = true;
        }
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

        const stageGuild = PlayerManager.getInstance().stageGuide;
        if (stageGuild < ModelLevel.OutRocket && curGK >= ModelLevel.OutRocket) {
            this.getChildByUrl('bg2/guide22').active = false;
            this.getChildByUrl('bg2/guideStart').active = true;
        }
    }

    initData(data: { type: number }) {
        this.type = data.type;
        if (2 === this.type) {
            this.getChildByUrl('bg/name').getComponent(cc.Label).string = '重新开始';
            this.getChildByUrl('bg2/name').getComponent(cc.Label).string = '重新开始';
        }
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.awaitTime > 0) {
            quietLog('this.awaitTime=', this.awaitTime);
            return;
        }

        this.awaitTime = 2;
        const stageGuild = PlayerManager.getInstance().stageGuide;
        const curGK = PlayerManager.getInstance().getMapID();

        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        util.Log('onSureClick ', power, powerTime, curTime);
        if (power <= 0 && curTime >= powerTime) {
            let index = 0;
            for (const id of PowerDiamondID) {
                const shopItem = PlayerManager.getInstance().getShopDataItem(id);
                if (!shopItem || shopItem['count'] >= shopItem['max']) {
                    index++;
                    continue;
                }

                if (GameManager.getInstance().state === GameState.Win) {
                    this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index });
                } else {
                    this.closeSelf();
                    this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index, fromData: 'inGame' });
                }

                return;
            }
        }

        if (stageGuild < ModelLevel.OutRocket && curGK >= ModelLevel.OutRocket) {
            this.stageGuildNum = ModelLevel.OutRocket;
        }
        if (stageGuild < ModelLevel.OutTime && curGK >= ModelLevel.OutTime) {
            this.stageGuildNum = ModelLevel.OutTime;
        }
        if (this.stageGuildNum > 0) {
            HttpManager.Instance.request<PlayResponse, chaGuild>(
                {
                    msgId: NetRequestCode.Guild,
                    param: { 'guild': 8, 'value': this.stageGuildNum },
                },
                this._onChaGuildSuccess.bind(this),
                this._onGameFailed.bind(this),
            );
        }

        if (0 === this.type) {
            this.netPlay();
        } else if (1 === this.type) {
            this.netGamePlay();
        } else if (2 === this.type) {
            this.netOp();
        }
    }

    _onChaGuildSuccess() {
        PlayerManager.getInstance().stageGuide = this.stageGuildNum;
    }

    netOp() {
        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
        //
        if (this.timeIsSelect) {
            GameManager.getInstance().outClockCount = 1;
        }
        if (this.rocketIsSelect) {
            GameManager.getInstance().outRocketCount = 1;
        }
        GameManager.getInstance().reportNew.Resulte1++;
        this.emitUI(UIEventName.UIGame_AmazingTip);

        quietLog('上报');
        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 3;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        GameManager.getInstance().restartCount = 0;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();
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

        this.emitUI(UIEventName.clearSelectBlocks);
        this.emitUI(UIEventName.GameRestart);
        this.closeSelf();
    }

    _onStageOpSuccess(response: MapPlayRewardResponse) {
        util.Log('stageOp success=', response);
        PlayerManager.getInstance().last_win = response['last_win'];
        GameManager.getInstance().reportNew.Resulte1++;

        if (response && response['start_stage']) {
            const daily = PlayerManager.getInstance().getDailyshow();
            daily['start_stage'] = response['start_stage'];
        }
        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
        //
        if (this.timeIsSelect) {
            GameManager.getInstance().outClockCount = 1;
        }
        if (this.rocketIsSelect) {
            GameManager.getInstance().outRocketCount = 1;
        }
        this.emitUI(UIEventName.UIGame_AmazingTip);
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        GameManager.getInstance().restartCount = 0;
        this.emitUI(UIEventName.clearSelectBlocks);
        this.emitUI(UIEventName.GameRestart);
        this.closeSelf();
    }

    _onStageOpFail(response: ErrorResponse) {
        util.Log('stageOp failed=', response);
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    netGamePlay() {
        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };
        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        if (power <= 0 && curTime >= powerTime) {
            this.emitUI(UIControllerName.UIController_UITipPower);
            return;
        }

        if (SeverIPs.official === HttpManager.address) {
            HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                {
                    msgId: PlayerManager.getInstance().getPlayRequestCode(true),
                    param: params,
                },
                this._onGameSuccess.bind(this),
                this._onGameFailed.bind(this),
            );
        } else {
            HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                {
                    msgId: PlayerManager.getInstance().getPlayRequestCode(false),
                    param: params,
                },
                this._onGameSuccess.bind(this),
                this._onGameFailed.bind(this),
            );
        }
    }
    _onGameSuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        GameManager.getInstance().isFirst = true;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();
        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
        //
        if (this.timeIsSelect) {
            GameManager.getInstance().outClockCount = 1;
        }
        if (this.rocketIsSelect) {
            GameManager.getInstance().outRocketCount = 1;
        }
        this.emitUI(UIEventName.UIGame_nextMap);
        this.closeSelf();
    }

    _onGameFailed(err: unknown) {
        console.error('PlayFailed', err);
        this.node.active = true;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '进入关卡失败，请重新尝试！' });
    }

    netPlay() {
        const params: PlayTestRequest = { 'id': PlayerManager.getInstance().getMapID() };
        if (SeverIPs.official === HttpManager.address) {
            HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                {
                    msgId: PlayerManager.getInstance().getPlayRequestCode(true),
                    param: params,
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        } else {
            HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
                {
                    msgId: PlayerManager.getInstance().getPlayRequestCode(false),
                    param: params,
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        }
    }

    async _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
        //
        if (this.timeIsSelect) {
            GameManager.getInstance().outClockCount = 1;
        }
        if (this.rocketIsSelect) {
            GameManager.getInstance().outRocketCount = 1;
        }
        //
        await SpriteAtlasManager.getInstance().preloadStageRes(PlayerManager.getInstance().getMapID());

        UIManager.Instance.DestroyUIView(UIName.UIMain);
        this.emitUI(UIControllerName.UIController_uiGame);
        await this.delay(2);
        this.closeSelf();
    }

    _onPlayFailed(response: ErrorResponse) {
        console.error('PlayFailed', response);
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    update(dt: number): void {
        this.awaitTime -= dt;
    }
}
