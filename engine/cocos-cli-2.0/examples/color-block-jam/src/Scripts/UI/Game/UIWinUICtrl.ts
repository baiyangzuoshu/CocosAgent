import { gameStorage } from '@cocos/runtime/web'
import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import ErrorMessage from '../../ErrorMessage';
import {
    AccountType,
    SoundID,
    UIEventName,
    GameState,
    ModelLevel,
    ModeSwitchRuleShownKey,
    UIControllerName,
    UIName,
    SeverIPs,
    NetRequestCode,
    BundleName,
    ArtPath,
    SDKState,
    TipText,
    ShareType,
    Items,
    PowerDiamondID,
} from '../../Constant';
import DataManager from '../../Manager/DataManager';
import { BlockManager } from '../../Manager/BlockManager';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import SDKAdapter from '../../SDKAdapter';
import {
    ReportLog,
    ReportLogNew,
    type PlayTestRequest,
    type PlayResponse,
    type MapPlayResultResponse,
    type ErrorResponse,
    type BoxRequest,
    type WinResponse,
    type WinRequest,
    type dailyshowResponse,
    type ItemUseResponse,
    type StageResponse,
    type StageRequest,
} from '../../types';

export default class UIWinUICtrl extends UIComponent {
    private settlementAttempts = 0;
    private settlementRequestStartedAt = 0;
    private settlementRequestId = '';
    private TbGlobal = JsonManager.getInstance().getGlobalData(); //全局表
    private typeAD = 0;
    private awaitBtnTime = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        const accountType = PlayerManager.getInstance().HLDDZ_user.accountType;
        this.getChildByUrl('bg/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('bg/shareBtn/wx').active = accountType === AccountType.WeChat;
        this.getChildByUrl('bg3/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('bg3/shareBtn/wx').active = accountType === AccountType.WeChat;
        this.AddButtonListener('bg3/mainBtn', this._onClickMainBtn, this);
        this.AddButtonListener('bg/mainBtn', this._onClickMainBtn, this);
        this.AddButtonListener('bg/main2Btn', this._onClickMainBtn, this);
        this.AddButtonListener('bg3/battleBtn', this._onClickBattleBtn, this);
        this.AddButtonListener('bg/battleBtn', this._onClickBattleBtn, this);
        this.AddButtonListener('bg3/shareBtn', this._onClickShareBtn, this);
        this.AddButtonListener('bg/shareBtn', this._onClickShareBtn, this);
        this.AddButtonListener('bg/passBtn', this._onClickMainBtn, this);
        this.AddButtonListener('bg3/passBtn', this._onClickMainBtn, this);
        this.AddButtonListener('bg/boxBtn', this._onClickBoxBtn, this);

        this.AddButtonListener('error/bg3/useBtn', this.netWin, this);

        this.addUIEventListener(UIEventName.UIWin_nextMap, this.nextMap, this);
        this.addUIEventListener(UIEventName.UIWin_god, this.nextGod, this);

        this.getChildByUrl('error').active = false;
        this.getChildByUrl('bg').active = false;

        GameManager.getInstance().state = GameState.Win;

        this.netWin();
        GameManager.getInstance().isWin = true;

        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.getChildByUrl('bg/shareBtn').active = false;
            this.getChildByUrl('bg3/shareBtn').active = false;
        }
    }

    protected adaptPC() {
        this.getChildByUrl('bg/boxBtn').active = false;
        this.getChildByUrl('bg/shareBtn').active = false;
        this.getChildByUrl('bg/main2Btn').active = true;
        this.getChildByUrl('bg/battleBtn').setPosition(cc.v2(160, -326));
        this.node.scale = 1.15;
    }

    nextGod() {
        if (ModelLevel.God + 1 === PlayerManager.getInstance().getMapID()) {
            this.emitUI(UIControllerName.UIController_UIGodRule);
        }
    }

    nextMap() {
        if (PlayerManager.getInstance().getMapID() >= ModelLevel.OutTime) {
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 1 });
            UIManager.Instance.DestroyUIView(UIName.UIWin);
            return;
        }
        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };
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

    async playFX_tongyong_gang11() {
        const FX_tongyong_gang = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_gang,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_tongyong_gang);
        fx.parent = this.getChildByUrl('bg/11');
        fx.setPosition(0, -50, 0);
        fx.getComponent(cc.Animation).play('tongyongg');

        const FX_tongyong_xingxing = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_xingxing,
            cc.Prefab,
        )) as cc.Prefab;
        const fx2 = cc.instantiate(FX_tongyong_xingxing);
        fx2.parent = this.getChildByUrl('bg/11');
        fx2.setPosition(0, -50, 0);
    }

    async playFX_tongyong_gang() {
        const FX_tongyong_gang = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_gang,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_tongyong_gang);
        fx.parent = this.getChildByUrl('bg3/11');
        fx.setPosition(0, -50, 0);
        fx.getComponent(cc.Animation).play('tongyongg');

        const FX_tongyong_xingxing = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tongyong_xingxing,
            cc.Prefab,
        )) as cc.Prefab;
        const fx2 = cc.instantiate(FX_tongyong_xingxing);
        fx2.parent = this.getChildByUrl('bg3/11');
        fx2.setPosition(0, -50, 0);
    }

    async playFX_ui_caidai() {
        const FX_ui_caidai = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_caidai,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_ui_caidai);
        fx.parent = this.node;
        fx.setPosition(cc.v2(0, 0));
    }

    _onClickBoxBtn() {
        if (this.awaitBtnTime > 0) {
            return;
        }

        this.awaitBtnTime = 2.0;
        SoundManager.Instance.PlaySound(SoundID.point);
        const adNum = PlayerManager.getInstance().ad;
        const queryViewableAdCount = GameManager.getInstance().canAd;
        if (adNum > this.TbGlobal[0]['ad_max'] || queryViewableAdCount === 0) {
            this.emitUI(UIControllerName.UIController_uiCommon, { type: 0 });
            return;
        }
        this.typeAD = 0;
        this.openAD();
    }

    openAD() {
        GameManager.getInstance().sdkState = SDKState.Ad;
        GameManager.getInstance().report.adOpen++;
        SDKAdapter.getInstance().HLDDZ_showRewardedVideoAd((data: number) => {
            SoundManager.Instance.ResumeMusic();
            GameManager.getInstance().sdkState = SDKState.None;
            if (1 === data) {
                PlayerManager.getInstance().setAdAdd();
                GameManager.getInstance().reportNew.trueAdCount++;
                GameManager.getInstance().report.adCount++;
                GameManager.getInstance().gameADCount++;
                GameManager.getInstance().reportADCount++;

                DataManager.getInstance().queryViewableAdCount();
                this.typeAD = 0;
                this.netBox();
            } else if (data < 0) {
                if (-1 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd1 });
                } else if (-2 === data || -3 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: TipText.appAd2 });
                }
            }
        });
    }

    async _onClickShareBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.getInstance().sdkState = SDKState.Share;
        GameManager.getInstance().report.shareOpen++;
        const realShare = false; //SDKAdapter.getInstance().isMiniGame();
        SDKAdapter.getInstance().HLDDZ_shareMessage2({
            id: ShareType.Win,
            realShare,
            extraStr: `${PlayerManager.getInstance().getMapID() - 1}`,
            shareParams: `${PlayerManager.getInstance().getMapID() - 1}`,
            cb: (data: number) => {
                GameManager.getInstance().sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                util.Log(data);
                if (data === 0) {
                    util.Log(data);
                } else {
                    util.Log(data);
                }
            },
        });
    }
    private shouldShowStageGuide(): boolean {
        const player = PlayerManager.getInstance();
        return (
            player.isModeGuideEnabledFor(1) &&
            player.getCurrentPassStage() >= player.unlock_other_mode_stage &&
            gameStorage().getItem(`${ModeSwitchRuleShownKey}_${player.role_id}`) !== '1'
        );
    }

    private returnToMainWithStageGuide() {
        GameControl.Instance.reset();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        UIManager.Instance.DestroyUIView(UIName.UIWin);
        this.emitUI(UIControllerName.UIController_uiMain, { showModeGuide: true });
    }

    private _onClickMainBtn() {
        if (this.awaitBtnTime > 0) {
            return;
        }

        this.awaitBtnTime = 2.0;

        if (this.shouldShowStageGuide()) {
            this.returnToMainWithStageGuide();
            return;
        }

        GameControl.Instance.reset();
        SoundManager.Instance.PlaySound(SoundID.point);

        this.getChildByUrl('bg/mainBtn').getComponent(cc.Button).enabled = false;
        this.getChildByUrl('bg/battleBtn').getComponent(cc.Button).enabled = false;
        this.emitUI(UIControllerName.UIController_uiMain);

        UIManager.Instance.DestroyUIView(UIName.UIWin);
        UIManager.Instance.DestroyUIView(UIName.UIGame);
    }

    private _onClickBattleBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.awaitBtnTime > 0) {
            return;
        }

        this.awaitBtnTime = 2.0;
        if (this.shouldShowStageGuide()) {
            this.returnToMainWithStageGuide();
            return;
        }
        if (1 === this.typeAD) {
            this.openAD();
            return;
        }

        const daily = PlayerManager.getInstance().getDailyshow();
        if (daily && daily['start_stage'] > 0) {
            this.emitUI(UIControllerName.UIController_uiChallenge);
            return;
        }
        if (PlayerManager.getInstance().getMapID() >= ModelLevel.OutTime) {
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 1 });
            UIManager.Instance.DestroyUIView(UIName.UIWin);
            return;
        }

        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        util.Log('_onClickBattleBtn ', power, powerTime, curTime);
        if (power <= 0 && curTime >= powerTime) {
            let index = 0;
            for (const id of PowerDiamondID) {
                const shopItem = PlayerManager.getInstance().getShopDataItem(id);
                if (!shopItem || shopItem['count'] >= shopItem['max']) {
                    index++;
                    continue;
                }
                this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index });
                return;
            }
        }

        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };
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

    _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        GameManager.getInstance().isFirst = true;
        GameManager.getInstance().report = new ReportLog();
        GameManager.getInstance().reportNew = new ReportLogNew();
        GameManager.getInstance().reportNew.Resulte2 = PlayerManager.getInstance().getLastWin();

        this.emitUI(UIEventName.UIGame_nextMap);

        UIManager.Instance.DestroyUIView(UIName.UIWin);
    }

    _onPlayFailed(err: unknown) {
        console.error('PlayFailed', err);
        this.node.active = true;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    _onMapPlayResultSuccess(res: MapPlayResultResponse) {
        util.Log('MapPlayResultSuccess', res);
    }

    _onMapPlayResultFailed(res: ErrorResponse) {
        console.error('MapPlayResultFailed', res);
        this.node.active = true;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    netBox() {
        const params: BoxRequest = {
            'id': PlayerManager.getInstance().getMapID() - 1,
        };

        HttpManager.Instance.request<WinResponse, BoxRequest>(
            {
                msgId: PlayerManager.getInstance().getBoxRequestCode(),
                param: params,
            },
            this._onBoxSuccess.bind(this),
            this._onBoxFailed.bind(this),
        );
    }

    _onBoxSuccess(res: WinResponse) {
        util.Log('_onBoxSuccess', res);
        SoundManager.Instance.PlaySound(SoundID.getGoldBag);
        const boxs = res['boxs'] || [];
        PlayerManager.getInstance().setBoxs(PlayerManager.getInstance().parseBoxIDs(boxs));
        if (res['ad']) {
            PlayerManager.getInstance().ad = res['ad'];
        }

        this.getChildByUrl('bg').active = false;
        this.getChildByUrl('bg3').active = true;
    }

    _onBoxFailed(res: ErrorResponse) {
        console.error('_onBoxFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    netWin() {
        this.settlementAttempts++;
        this.settlementRequestStartedAt = Date.now();
        this.settlementRequestId = `${this.settlementRequestStartedAt}-${this.settlementAttempts}`;
        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        const params: WinRequest = {
            'win': 1,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        ErrorMessage.levelEnded({
            stage: PlayerManager.getInstance().getCurrentPassStage(),
            chapter: PlayerManager.getInstance().getMapID(),
            mode: PlayerManager.getInstance().type,
            remainingClearBlocks: BlockManager.getInstance().mapBlocks.length,
            passTime: GameManager.getInstance().time,
            pendingSubmission: false,
            requestId: this.settlementRequestId,
            retryCount: this.settlementAttempts - 1,
        });
        ErrorMessage.settlementRequestStart(this.settlementRequestId, {
            stage: PlayerManager.getInstance().getCurrentPassStage(),
            chapter: PlayerManager.getInstance().getMapID(),
            mode: PlayerManager.getInstance().type,
            remainingClearBlocks: BlockManager.getInstance().mapBlocks.length,
            passTime: GameManager.getInstance().time,
            pendingSubmission: false,
            requestId: this.settlementRequestId,
            retryCount: this.settlementAttempts - 1,
        });

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            res => {
                ErrorMessage.settlementRequestResult(this.settlementRequestId, {
                    stage: PlayerManager.getInstance().getCurrentPassStage(),
                    chapter: PlayerManager.getInstance().getMapID(),
                    mode: PlayerManager.getInstance().type,
                    requestId: this.settlementRequestId,
                    retryCount: this.settlementAttempts - 1,
                    outcome: 'success',
                    serverResult: res,
                    parseSucceeded: true,
                    elapsedMs: Date.now() - this.settlementRequestStartedAt,
                });
                ErrorMessage.settlementServerResult({
                    stage: PlayerManager.getInstance().getCurrentPassStage(),
                    chapter: PlayerManager.getInstance().getMapID(),
                    mode: PlayerManager.getInstance().type,
                    requestId: this.settlementRequestId,
                    retryCount: this.settlementAttempts - 1,
                    validationResult: res['cheat'] === 1 ? 'cheat_flagged' : 'passed',
                    duplicateSettlement: null,
                    serverResult: res,
                    rewards: res['items'],
                });
                this._onWinSuccess(res);
            },
            err => {
                const outcome = err['code'] !== 0
                    ? 'business_error'
                    : /timeout/i.test(err['msg'])
                      ? 'timeout'
                      : 'disconnect';
                ErrorMessage.settlementRequestResult(this.settlementRequestId, {
                    stage: PlayerManager.getInstance().getCurrentPassStage(),
                    chapter: PlayerManager.getInstance().getMapID(),
                    mode: PlayerManager.getInstance().type,
                    requestId: this.settlementRequestId,
                    retryCount: this.settlementAttempts - 1,
                    outcome,
                    errorCode: err['code'],
                    errorMessage: err['msg'],
                    serverResult: err,
                });
                this._onWinFailed(err);
            },
        );
    }

    private async _onWinSuccess(res: WinResponse) {
        util.Log('_onWinSuccess', res);
        const progressBefore = PlayerManager.getInstance().getCurrentPassStage();
        if (res['cheat'] === 1) {
            GameManager.getInstance().isWin = false;
            this.getChildByUrl('error').active = false;
            this.getChildByUrl('bg').active = false;
            this.emitUI(UIControllerName.UIController_uiCommon, {
                type: 1,
                texts: [],
                fromData: 'dataCheat',
            });
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.win);
        this.getChildByUrl('error').active = false;
        this.getChildByUrl('bg').active = true;
        this.playFX_ui_caidai();
        this.playFX_tongyong_gang11();
        this.playFX_tongyong_gang();
        PlayerManager.getInstance().setMapID(res['next_id']);
        PlayerManager.getInstance().setCurrentPassStage(res['stage_id']);
        ErrorMessage.settlementProgressSaved({
            stage: progressBefore,
            chapter: PlayerManager.getInstance().getMapID(),
            mode: PlayerManager.getInstance().type,
            requestId: this.settlementRequestId,
            retryCount: this.settlementAttempts - 1,
            progressBefore,
            progressAfter: res['stage_id'],
            progressSaved: true,
            rewards: res['items'],
            transactionIds: null,
            serverResult: res,
        });
        PlayerManager.getInstance().last_win = res['last_win']; //连胜纪录
        GameManager.getInstance().last_lose = 0;
        this.getChildByUrl('bg/winbg').active = false;
        if (PlayerManager.getInstance().getLastWin() > 1) {
            this.getChildByUrl('bg/winbg').active = true;
            this.getChildByUrl('bg/winbg/tip').getComponent(cc.Label).string =
                `${PlayerManager.getInstance().getLastWin()}连胜`;
            this.getChildByUrl('bg/winbg').getComponent(cc.Animation).play('last_win');
        }

        if (res && res['item'] !== null && res['item'] !== undefined) {
            PlayerManager.getInstance().item = res['item'];
        }

        if (PlayerManager.getInstance().auto_count < 10) {
            GameManager.getInstance().godAdd++;
        }
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;

        const num = PlayerManager.getInstance().auto_count > 10 ? 10 : PlayerManager.getInstance().auto_count;
        this.getChildByUrl('bg/bottom/god').active = PlayerManager.getInstance().auto_count > 0;
        this.getChildByUrl('bg/bottom/god/num').getComponent(cc.Label).string = num >= 10 ? '已激活' : `${num}/10`;
        this.getChildByUrl('bg/bottom/god/line2').getComponent(cc.Sprite).fillRange = num / 10;
        this.getChildByUrl('bg/bottom/god/active').active = num >= 10;
        this.getChildByUrl('bg/bottom/god/godicon').active = num < 10;
        this.getChildByUrl('bg/bottom/god').getComponent(cc.Animation).play('godWin');

        this.getChildByUrl('bg/battleBtn').active =
            PlayerManager.getInstance().getCurrentPassStage() < GameManager.getInstance().maxMapID;
        this.getChildByUrl('bg3/battleBtn').active =
            PlayerManager.getInstance().getCurrentPassStage() < GameManager.getInstance().maxMapID;
        this.getChildByUrl('bg/mainBtn').active =
            PlayerManager.getInstance().getCurrentPassStage() < GameManager.getInstance().maxMapID;
        this.getChildByUrl('bg/passBtn').active =
            PlayerManager.getInstance().getCurrentPassStage() >= GameManager.getInstance().maxMapID;
        this.getChildByUrl('bg3/passBtn').active =
            PlayerManager.getInstance().getCurrentPassStage() >= GameManager.getInstance().maxMapID;

        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            {
                msgId: NetRequestCode.dailyshow,
                param: { 'id': 0 },
            },
            this._ondailyshowSuccess.bind(this),
            this._onWinFailed.bind(this),
        );

        HttpManager.Instance.request<StageResponse, StageRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'pl': 1 },
            },
            this._onStageSuccess.bind(this),
            this._onStageFailed.bind(this),
        );
        //
        const PIns = PlayerManager.getInstance();

        if (ModelLevel.God + 1 === PIns.getMapID() && PIns.auto_open === 1) {
            this.emitUI(UIControllerName.UIController_uiJIZHIUnlock, 100);

            this.playFX_feijinbi();
        } else {
            if (2 === PIns.vipLevel && PIns.getMapID() > PIns.ad_level) {
                const adNum = PIns.ad;
                const queryViewableAdCount = GameManager.getInstance().canAd;
                if (adNum > this.TbGlobal[0]['ad_max'] || queryViewableAdCount === 0) {
                    this.playFX_feijinbi();
                    return;
                }

                this.getChildByUrl('bg/mainBtn').active = false;
                this.getChildByUrl('bg/boxBtn').active = false;
                this.getChildByUrl('bg/battleBtn').setPosition(cc.v2(1, -326));
                this.typeAD = 1;
            } else {
                this.playFX_feijinbi();
            }
        }
    }

    _onStageSuccess(res: StageResponse) {
        util.Log('StageSuccess', res);
        SpriteAtlasManager.getInstance().loadStageList(res['stage_list']);
    }

    _onStageFailed(res: ErrorResponse) {
        util.Log('StageFailed', res);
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

    async playFX_feijinbi() {
        const FX_feijinbi = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_feijinbi,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_feijinbi);
        fx.parent = this.getChildByUrl('bg');
        fx.setPosition(cc.v2(0, 0));
        fx.getComponent(cc.Animation).play('feijinbi');
        fx.getComponent(cc.Animation).on(
            'finished',
            () => {
                fx.removeFromParent();

                this.emitUI(UIEventName.RefreshGold);
            },
            this,
        );
    }

    private _onWinFailed(err: ErrorResponse) {
        console.error('_onWinFailed', err);
        this.getChildByUrl('error').active = true;
        this.getChildByUrl('bg').active = false;

        this.node.active = true;
    }

    update(dt: number) {
        this.awaitBtnTime -= dt;
    }
}
