import { quietLog } from "../../platform/log";
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    NetRequestCode,
    ItemType,
    SDKState,
    SeverIPs,
    ShareType,
    SoundID,
    StageType,
    UIControllerName,
    UIEventName,
    UIName,
    type Titem,
} from '../Constant';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import { ConfigCar_Shop, type IConfigCar_Shop } from '../etc/config/ConfigCar_Shop';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';
import type { VipData } from '../types';
import { type TPlay } from '../types';
import UIBackUICtrl from './UIBackUICtrl';
import UICardInfoUICtrl from './UICardInfoUICtrl';
import UICardPayUICtrl from './UICardPayUICtrl';
import UICollectionUICtrl from './UICollectionUICtrl';
import UIEndUICtrl from './UIEndUICtrl';
import UIRankNewUICtrl from './UIRankNewUICtrl';
import UIRewardInfoUICtrl from './UIRewardInfoUICtrl';
import UISetUICtrl from './UISetUICtrl';
import UIShopUICtrl from './UIShopUICtrl';
import UISignUICtrl from './UISignUICtrl';

export default class UIMainUICtrl extends UIComponent {
    private set_FX_anniuguang!: cc.Node;
    private share_FX_anniuguang!: cc.Node;
    private rank_FX_anniuguang!: cc.Node;
    private col_FX_anniuguang!: cc.Node;
    private ownNode!: cc.Node;
    private shareNode!: cc.Node;
    private curIndex = 1;
    private btnAwaitTime = 0;
    private awaitInvertal = 0.5;

    onLoad() {
        super.onLoad();

        this.adaptUI();

        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.getChildByUrl('leftBottom/cardBtn/pc29').active = false;
        }

        MapManager.Instance.loadCarPrefab();
        SpriteAtlasManager.Instance.loadCarPrefab();

        this.refreshOwnUI();

        // 获取当天日期（1-31）
        const dayOfMonth = new Date().getDate();
        // 判断是否为偶数，偶数使用1，奇数使用3
        this.curIndex = dayOfMonth % 2 === 0 ? 1 : 3;

        this.getChildByUrl(`leftBottom/shareBtn/bag/icon/${this.curIndex}`).active = true;
        this.getChildByUrl('middleBottom/6/tip').active =
            PlayerManager.Instance.max_stage < GameManager.Instance.maxMapID;
        this.getChildByUrl('middleBottom/6/tipEnd').active =
            PlayerManager.Instance.max_stage >= GameManager.Instance.maxMapID;

        const gkEditBox = this.getChildByUrl('gkEditBox').getComponent(cc.EditBox);
        if (gkEditBox) {
            gkEditBox.string = `${PlayerManager.Instance.getMapID()}`;
            gkEditBox.node.active = SeverIPs.official !== HttpRequest.address; //SDKAdapter.getInstance().isWebGame();
        }

        this.getChildByUrl('New Label').active = SDKAdapter.getInstance().isWebGame();
        this.refreshGK();

        this.getChildByUrl('middleBottom/dayBtn').active = PlayerManager.Instance.sign_model === 1;
        this.getChildByUrl('middleBottom/dayBtn/hot').active = !(PlayerManager.Instance.share_sign > 0);
        this.getChildByUrl('middleBottom/dayBtn/8').active = !(PlayerManager.Instance.share_sign > 0);
        this.getChildByUrl('leftBottom/cardBtn').active = false;

        this.AddButtonListener('middleBottom/battleBtn', this.onBtnClick, this);
        this.AddButtonListener('middleBottom/dayBtn', this.onDayBtnClick, this);
        this.AddButtonListener('musicBtn', this.onmusicBtnClick, this);
        this.AddButtonListener('leftTop/exitButton', this.onexitButtonClick, this);
        this.AddButtonListener('rightTop/exitButton', this.onexitButtonClick, this);
        this.AddButtonListener('leftBottom/shareBtn', this.onShareButtonClick, this);
        this.AddButtonListener('leftBottom/setBtn', this.onsetBtnClick, this);
        this.AddButtonListener('leftBottom/cardBtn', this.oncardBtnClick, this);
        this.AddButtonListener('rightBottom/collectionBtn', this.onCollectionBtnClick, this);
        this.AddButtonListener('rightBottom/ownBtn', this.onOwnBtnClick, this);
        this.AddButtonListener('rightBottom/rankBtn', this.onRankBtnClick, this);

        this.addUIEventListener(UIEventName.UIMain_refreshOwnUI, this.refreshOwnUI, this);
        this.addUIEventListener(UIEventName.Play_fail, this.agreePlay, this);

        this.getChildByUrl('leftTop/exitButton/num').getComponent(cc.Label).string = util.getCurrentTimeString();
        this.getChildByUrl('rightTop/exitButton/num').getComponent(cc.Label).string = util.getCurrentTimeString();

        this.ownNode = this.getChildByUrl('rightBottom/ownBtn');
        cc.tween(this.ownNode)
            .repeatForever(cc.tween().to(1.0, { scale: 1.0 }).to(1.0, { scale: 1.3 }))
            .start();

        this.shareNode = this.getChildByUrl('leftBottom/shareBtn/bag');
        cc.tween(this.shareNode)
            .repeatForever(cc.tween().to(1.0, { scale: 0.7 }).to(1.0, { scale: 1.0 }))
            .start();

        const dayNode = this.getChildByUrl('middleBottom/dayBtn/8');
        cc.tween(dayNode)
            .repeatForever(cc.tween().to(1.0, { scale: 1.0 }).to(1.0, { scale: 1.3 }))
            .start();

        const arr = [0, 1, 0.6, 1.3];
        for (let i = 1; i < 4; i++) {
            const path = `leftBottom/cardBtn/star${i}`;
            const dayNode = this.getChildByUrl(path);
            const time = 0.5 + 1 * 0.1;
            const s = 0.4 * 1;
            cc.tween(dayNode)
                .repeatForever(cc.tween().to(time, { scale: s }).to(time, { scale: arr[i] }))
                .start();
        }

        this.set_FX_anniuguang = this.getChildByUrl('leftBottom/setBtn/FX_anniuguang');
        this.set_FX_anniuguang.active = false;
        this.share_FX_anniuguang = this.getChildByUrl('leftBottom/shareBtn/FX_anniuguang');
        this.share_FX_anniuguang.active = false;
        this.rank_FX_anniuguang = this.getChildByUrl('rightBottom/rankBtn/FX_anniuguang');
        this.rank_FX_anniuguang.active = false;
        this.col_FX_anniuguang = this.getChildByUrl('rightBottom/collectionBtn/FX_anniuguang');
        this.col_FX_anniuguang.active = false;

        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.getChildByUrl('leftBottom/shareBtn').active = false;
            this.getChildByUrl('leftBottom/setBtn').setPosition(cc.v2(-600, -320));
        }

        this.refreshShare();
        //通用奖励
        if (PlayerManager.Instance.rewardTag > 0) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.RewardCommon, token: LoginRequest.token, param: { 'id': 0 } },
                this._onRewardCommonSuccess.bind(this),
                this._onMapPlayRewardFailed.bind(this),
            );
        }
        LoginRequest.requestStart(
            { msgId: NetRequestCode.VipInfo, token: LoginRequest.token, param: {} },
            this._onVipSuccess.bind(this),
            this._onVipFailed.bind(this),
        );

        if (SDKAdapter.getInstance().isWebGame()) {
            return;
        }
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Rank, token: LoginRequest.token, param: {} },
            this._onRankSuccess.bind(this),
            this._onRankFailed.bind(this),
        );
    }

    _onRewardCommonSuccess(res: unknown) {
        util.Log('_onRewardScoreSuccess', res);
        const responseData: { show?: { id: number; num: number }[]; items?: { id: number; num: number }[] } = res as {
            show?: { id: number; num: number }[];
            items?: { id: number; num: number }[];
        };
        PlayerManager.Instance.rewardTag = 0;
        const items = responseData['items'] || [];
        for (const item of items) {
            if (item['id'] === ItemType.Gold) {
                PlayerManager.Instance.curGold = item['num'];
            }
            PlayerManager.Instance.setItem(item['id'], item['num']);
        }

        const show = responseData['show'] || [];
        this.emitUI(UIControllerName.UIController_UIRewardCommon, { 'rewards': show });
    }

    _onMapPlayRewardFailed(err: unknown) {
        console.error(err);
    }

    protected adaptPC() {
        this.getChildByUrl('bg').scale = 1;
        this.getChildByUrl('leftBottom').scale = 1.0;
        this.getChildByUrl('rightBottom').scale = 1.0;
        this.getChildByUrl('middleBottom').scale = 1.0;
        this.getChildByUrl('rightTop').scale = 1.0;

        this.getChildByUrl('leftBottom/shareBtn').active = false;
        this.getChildByUrl('leftTop').active = false;
        this.getChildByUrl('rightTop/exitButton').active = true;

        this.getChildByUrl('leftBottom/setBtn').setPosition(cc.v3(-760, -350));
        this.getChildByUrl('leftBottom/cardBtn').setPosition(cc.v3(-760, -150));

        this.getChildByUrl('rightBottom/collectionBtn').setPosition(cc.v3(760, 30));
        this.getChildByUrl('rightBottom/ownBtn').setPosition(cc.v3(760, -300));
        this.getChildByUrl('rightBottom/rankBtn').setPosition(cc.v3(760, -135.95));

        this.getChildByUrl('rightTop/exitButton').setPosition(cc.v3(749.653, 420));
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

    _onVipFailed() {
        util.Log('_onVipFailed');
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);

        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);

        if (PlayerManager.Instance.vip.remain_time > HttpRequest.time) {
            const diff = PlayerManager.Instance.vip.remain_time - HttpRequest.time;
            const day = Math.floor(diff / (3600 * 24));
            const hours = Math.floor((diff - 3600 * 24 * day) / 3600);

            quietLog('月卡剩余时间:', day, hours);
        }

        this.getChildByUrl('leftBottom/cardBtn').active = PlayerManager.Instance.canShowCard();
        this.getChildByUrl('leftBottom/cardBtn/hot').active = PlayerManager.Instance.vip.red === 0;
        //
        LoginRequest.requestStart(
            { msgId: NetRequestCode.RestoreEnergy, token: LoginRequest.token, param: {} },
            this._onRestoreEnergySuccess.bind(this),
            this._onRestoreEnergyFailed.bind(this),
        );
    }

    _onRankFailed() {
        util.Log('_onRankFailed');
    }

    _onRankSuccess(res: unknown) {
        const responseData: { own: Titem; all: Titem[] } = res as { own: Titem; all: Titem[] };

        LoadRemoteManager.getInstance().loadImage(util.processUrl(responseData['own']['avatar']));
        for (const v of responseData['all']) {
            LoadRemoteManager.getInstance().loadImage(util.processUrl(v['avatar']));
        }
    }

    async refreshOwnUI() {
        const carNode = this.getChildByUrl('rightBottom/ownBtn/car');
        const jzNode = this.getChildByUrl('rightBottom/ownBtn/jz');
        util.Log('PlayerManager.Instance.showPicture=', PlayerManager.Instance.showPicture);
        if (PlayerManager.Instance.showPicture <= 0) return;

        const jsonData = (await ConfigCar_Shop.getConfigByID(
            `${PlayerManager.Instance.showPicture}`,
        )) as IConfigCar_Shop;
        if (!cc.isValid(this, true) || !cc.isValid(carNode, true) || !cc.isValid(jzNode, true)) return;
        if (1 === jsonData['type']) {
            carNode.active = true;
            jzNode.active = false;

            carNode.getComponent(cc.Sprite).spriteFrame = MapManager.Instance.getShopCarsAtlas(
                jsonData['pic'],
            ) as cc.SpriteFrame;
        } else {
            carNode.active = false;
            jzNode.active = true;

            jzNode.getComponent(cc.Sprite).spriteFrame = MapManager.Instance.getShopHousesAtlas(
                jsonData['pic'],
            ) as cc.SpriteFrame;
        }
    }

    refreshShare() {
        this.shareNode.active = PlayerManager.Instance.share_game === 0;
        this.refreshShareChannelText();
    }

    private refreshShareChannelText() {
        const sdkAdapter = SDKAdapter.getInstance();
        this.getChildByUrl('leftBottom/shareBtn/37').active = sdkAdapter.isWeChatLogin();
        this.getChildByUrl('leftBottom/shareBtn/38').active = sdkAdapter.isQQLogin();
    }

    private async refreshGK() {
        const gkNode = this.getChildByUrl('middleBottom/6/tip/name');
        const gkNumNode = this.getChildByUrl('middleBottom/6/tip/gk');
        const mapID = PlayerManager.Instance.getMapID();
        let configMapID = mapID;
        if (configMapID > 10000) {
            configMapID = 9001 + ((configMapID - 10001) % 1000);
            this.getChildByUrl('middleBottom/6/tip/10000').active = true;
            this.getChildByUrl('middleBottom/6/tip/1000').active = false;
        } else {
            this.getChildByUrl('middleBottom/6/tip/10000').active = false;
            this.getChildByUrl('middleBottom/6/tip/1000').active = true;
        }

        const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(`${configMapID}`)) as IConfigCar_Map;
        if (!cc.isValid(this, true) || !cc.isValid(gkNode, true) || !cc.isValid(gkNumNode, true)) return;

        gkNode.getComponent(cc.Label).string = jsonData['name'] as string;
        gkNumNode.getComponent(cc.Label).string = `${mapID}`;
    }

    onShareButtonClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        if (PlayerManager.Instance.share_game !== 0) {
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: '今日分享奖励已达上限，请明天再来。' });
            return;
        }

        this.share_FX_anniuguang.active = true;
        this.share_FX_anniuguang.getComponent(cc.Animation).play('anniuguang');

        cc.tween(this.share_FX_anniuguang)
            .delay(0.25)
            .call(async () => {
                this.share_FX_anniuguang.active = false;
                GameManager.Instance.sdkState = SDKState.Share;
                GameManager.Instance.report.shareOpen++;
                SDKAdapter.getInstance().HLDDZ_shareMessage(
                    ShareType.First,
                    SDKAdapter.getInstance().isMiniGame(),
                    (data: number) => {
                        if (SDKAdapter.getInstance().isMiniGame()) {
                            if (1 === data) {
                                //
                                SDKAdapter.getInstance().HLDDZ_onEnterFromShareLink(() => {
                                    GameManager.Instance.sdkState = SDKState.None;
                                    SoundManager.Instance.ResumeMusic();
                                    LoginRequest.requestStart(
                                        {
                                            msgId: NetRequestCode.Share,
                                            token: LoginRequest.token,
                                            param: { 'cate': this.curIndex },
                                        },
                                        this._onShareSuccess.bind(this),
                                        this._onShareFailed.bind(this),
                                    );
                                });
                                //
                                SDKAdapter.getInstance().HLDDZ_showShareRewardsGuide();
                            } else if (0 === data) {
                                GameManager.Instance.sdkState = SDKState.None;
                                SoundManager.Instance.ResumeMusic();
                                this.emitUI(UIControllerName.UIController_UIShareTip);
                            }
                        } else {
                            GameManager.Instance.sdkState = SDKState.None;
                            SoundManager.Instance.ResumeMusic();
                            if (1 === data) {
                                LoginRequest.requestStart(
                                    {
                                        msgId: NetRequestCode.Share,
                                        token: LoginRequest.token,
                                        param: { 'cate': this.curIndex },
                                    },
                                    this._onShareSuccess.bind(this),
                                    this._onShareFailed.bind(this),
                                );
                            } else if (0 === data) {
                                this.emitUI(UIControllerName.UIController_UIShareTip);
                            }
                        }
                    },
                );
            })
            .start();
    }

    async _onShareSuccess(response: unknown) {
        const res: { item: number; share_game: number } = response as { item: number; share_game: number };
        util.Log(res);

        PlayerManager.Instance.magic[res['item']] += 1;
        PlayerManager.Instance.share_game = res['share_game'];

        this.refreshShare();

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRewardInfo);
        if (!view) return;
        const ts = view.addComponent(UIRewardInfoUICtrl);
        ts.initData(res['item'], StageType.Normal);
    }

    _onShareFailed() {
        console.error('_onShareFailed');
    }

    async oncardBtnClick() {
        this.getChildByUrl('leftBottom/cardBtn/hot').active = false;
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.Instance.vip.vip_level > 0) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardInfo);
            if (!view) return;
            view.addComponent(UICardInfoUICtrl);
        } else {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UICardPay);
            if (!view) return;
            view.addComponent(UICardPayUICtrl);
        }
    }

    async onsetBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.set_FX_anniuguang.active = true;
        this.set_FX_anniuguang.getComponent(cc.Animation).play('anniuguang');

        cc.tween(this.set_FX_anniuguang)
            .delay(0.25)
            .call(async () => {
                this.set_FX_anniuguang.active = false;
            })
            .start();

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISet);
        if (!view) return;
        view.addComponent(UISetUICtrl);
    }

    async onexitButtonClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBack);
        if (!view) return;
        view.addComponent(UIBackUICtrl);
    }

    onmusicBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.StopMusic();
    }

    onDayBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        LoginRequest.requestStart(
            { msgId: NetRequestCode.SignInfo, token: LoginRequest.token, param: {} },
            this._onSignSuccess.bind(this),
            this._onSignFailed.bind(this),
        );
    }

    async _onSignSuccess(res: unknown) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISign);
        if (!view) return;
        const ts = view.addComponent(UISignUICtrl);
        ts.initData(res);
    }

    _onSignFailed(err: unknown) {
        util.Log('_onSignFailed', err);
    }

    async onBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        const gkEditBox = this.getChildByUrl('gkEditBox').getComponent(cc.EditBox);
        const mapID = gkEditBox ? Number(gkEditBox.string) : PlayerManager.Instance.getMapID();
        PlayerManager.Instance.setMapID(mapID);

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

        UIManager.Instance.DestroyUIView(UIName.UIMain);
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

        const current_stage = responseData['current_stage'];
        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];

        if (current_stage > PlayerManager.Instance.getMapID() && !SDKAdapter.getInstance().isWebGame()) {
            console.warn('关卡异常', current_stage, PlayerManager.Instance.getMapID());

            LoginRequest.requestStart(
                { msgId: NetRequestCode.Update, token: LoginRequest.token, param: {} },
                this._onUpdateSuccess.bind(this),
                this._onUpdateFailed.bind(this),
            );
            return;
        }

        GameManager.Instance.type = StageType.Normal;

        UIManager.Instance.DestroyUIView(UIName.UIMain);
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(err: unknown) {
        util.Log('_onPlayFailed', err);

        this.emitUI(UIControllerName.UIController_UITip, { type: 5 });
    }

    agreePlay() {
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Update, token: LoginRequest.token, param: {} },
            this._onUpdateSuccess.bind(this),
            this._onUpdateFailed.bind(this),
        );
    }

    _onUpdateSuccess(res: unknown) {
        const responseData: { current_stage: number } = res as { current_stage: number };
        PlayerManager.Instance.setMapID(responseData['current_stage'] + 1);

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

    _onUpdateFailed(err: unknown) {
        util.Log('_onUpdateFailed', err);
    }

    async onCollectionBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.col_FX_anniuguang.active = true;
        this.col_FX_anniuguang.getComponent(cc.Animation).play('anniuguang');

        cc.tween(this.col_FX_anniuguang)
            .delay(0.25)
            .call(async () => {
                this.col_FX_anniuguang.active = false;
                const view = await UIManager.Instance.IE_ShowUIView(UIName.UICollection);
                if (!view) return;
                view.addComponent(UICollectionUICtrl);
            })
            .start();
    }

    async onOwnBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShop);
        if (!view) return;
        view.addComponent(UIShopUICtrl);
    }

    async onRankBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.rank_FX_anniuguang.active = true;
        this.rank_FX_anniuguang.getComponent(cc.Animation).play('anniuguang');

        cc.tween(this.rank_FX_anniuguang)
            .delay(0.25)
            .call(async () => {
                this.rank_FX_anniuguang.active = false;
                const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRank);
                if (!view) return;
                view.addComponent(UIRankNewUICtrl);
            })
            .start();
    }

    update(dt: number) {
        super.update(dt);
        this.btnAwaitTime -= dt;

        this.getChildByUrl('leftTop/exitButton/num').getComponent(cc.Label).string = util.getCurrentTimeString();
        this.getChildByUrl('rightTop/exitButton/num').getComponent(cc.Label).string = util.getCurrentTimeString();
    }
}
