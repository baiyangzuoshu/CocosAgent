import { quietLog } from "../../platform/log";
import HttpManager from '../../FrameWork/manager/HttpManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ArtPath,
    BundleName,
    FailType,
    GameMagic,
    GameState,
    GameType,
    GuideType,
    Items,
    ModelLevel,
    NetRequestCode,
    SeverIPs,
    SoundID,
    StageSkillItemID,
    UIControllerName,
    UIEventName,
} from '../Constant';
import { BlockManager } from '../Manager/BlockManager';
import GridPlay from '../Play/GridPlay';
import FlowerPlay from '../Play/FlowerPlay';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import type { MapData } from '../types';
import {
    type chaGuild,
    type ErrorResponse,
    type ShopBuyPowerRequest,
    type ShopItem,
    type StagUseResponse,
} from '../types';
import { GameBlock } from './GameBlock';

export default class GameCreate extends UIComponent {
    addTime = 0;
    public time = 200;
    private timeNode!: cc.Node;
    private noTimeLimit = false; //休闲模式：无倒计时，停止计时
    private skillCount = 0;

    private getGkInfoNode(): cc.Node {
        return this.node.getChildByName('top').getChildByName('gkInfo');
    }

    private getModeTopNode(): cc.Node {
        return this.getGkInfoNode().getChildByName(
            PlayerManager.getInstance().type === GameType.Stage ? 'stage' : 'game',
        );
    }

    private getModeLevelNode(): cc.Node {
        const modeTopNode = this.getModeTopNode();
        return PlayerManager.getInstance().type === GameType.Stage
            ? modeTopNode.getChildByName('gk').getChildByName('num')
            : modeTopNode.getChildByName('num');
    }

    private getGameTimeGroupNode(): cc.Node {
        return this.getGkInfoNode().getChildByName('game').getChildByName('kk').getChildByName('47');
    }

    private bindGuideCancelButton(guideNode: cc.Node, bgName: string, callback: () => void) {
        const bgNode = guideNode.getChildByName(bgName);
        const cancelButton = bgNode && bgNode.getChildByName('cancleBtn');
        if (!cancelButton) {
            util.Log(`缺少引导取消按钮: bottomBtn/guide/${bgName}/cancleBtn`);
            return;
        }
        cancelButton.on('click', callback, this);
    }

    onLoad(): void {
        super.onLoad();
        this.timeNode = this.getGameTimeGroupNode().getChildByName('time');

        this.addUIEventListener(UIEventName.GameRestart, this.gameRestart, this);
        this.addUIEventListener(UIEventName.UIGame_nextMap, this.nextMap, this);
        this.addUIEventListener(UIEventName.GoldRestart, this.goldRestart, this);
        this.addUIEventListener(UIEventName.UIGame_kongtou, this.playFX_kongtou, this);
        this.addUIEventListener(UIEventName.refreshBagTip, this.refreshBagTip, this);

        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        const guideBag = guideNode.getChildByName('bag');
        const timeBtn = guideBag.getChildByName('timeBtn');
        timeBtn.on('click', this.timeBtnClick, this);

        const rocketBtn = guideBag.getChildByName('rocketBtn');
        rocketBtn.on('click', this.rocketBtnClick, this);

        const cleanBtn = guideBag.getChildByName('cleanBtn');
        cleanBtn.on('click', this.cleanBtnClick, this);

        const colorBtn = guideBag.getChildByName('colorBtn');
        colorBtn.on('click', this.colorBtnClick, this);

        this.bindGuideCancelButton(guideNode, 'bg2', this.timeBtnClickcancle);
        this.bindGuideCancelButton(guideNode, 'bg3', this.rocketBtnClickcancle);
        this.bindGuideCancelButton(guideNode, 'bg4', this.cleanBtnClickcancle);
        this.bindGuideCancelButton(guideNode, 'bg5', this.colorBtnClickcancle);
    }

    timeBtnClickcancle() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bg2').active = false;
        guideNode.getChildByName('shouzhi2').active = true;
        guideNode.getChildByName('bag').getChildByName('timeBtn').active = true;
        guideNode.getChildByName('shouzhi2').scale = 1;
        cc.tween(guideNode.getChildByName('shouzhi2'))
            .repeatForever(cc.tween().to(0.7, { scale: 0.9 }).to(0.7, { scale: 1.0 }))
            .start();
    }

    rocketBtnClickcancle() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bg3').active = false;
        guideNode.getChildByName('shouzhi3').active = true;
        guideNode.getChildByName('bag').getChildByName('rocketBtn').active = true;

        guideNode.getChildByName('shouzhi3').scale = 1;
        cc.tween(guideNode.getChildByName('shouzhi3'))
            .repeatForever(cc.tween().to(0.7, { scale: 0.9 }).to(0.7, { scale: 1.0 }))
            .start();
    }

    cleanBtnClickcancle() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bg4').active = false;
        guideNode.getChildByName('shouzhi4').active = true;
        guideNode.getChildByName('bag').getChildByName('cleanBtn').active = true;

        guideNode.getChildByName('shouzhi4').scale = 1;
        cc.tween(guideNode.getChildByName('shouzhi4'))
            .repeatForever(cc.tween().to(0.7, { scale: 0.9 }).to(0.7, { scale: 1.0 }))
            .start();
    }

    colorBtnClickcancle() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bg5').active = false;
        guideNode.getChildByName('shouzhi5').active = true;
        guideNode.getChildByName('bag').getChildByName('colorBtn').active = true;

        guideNode.getChildByName('shouzhi5').scale = 1;
        cc.tween(guideNode.getChildByName('shouzhi5'))
            .repeatForever(cc.tween().to(0.7, { scale: 0.9 }).to(0.7, { scale: 1.0 }))
            .start();
    }

    refreshBagTip() {
        const bottomBtn = this.node.getChildByName('bottomBtn');
        this.node.getChildByName('bottomBtn').getChildByName('bag').active = GameManager.getInstance().useBagType === 0;
        this.getGkInfoNode().active = GameManager.getInstance().useBagType === 0;
        bottomBtn.getChildByName('tip_bgnew3').active = GameManager.getInstance().useBagType === GameMagic.Rocket;
        bottomBtn.getChildByName('tip_bgnew4').active = GameManager.getInstance().useBagType === GameMagic.Clean;
        bottomBtn.getChildByName('tip_bgnew5').active = GameManager.getInstance().useBagType === GameMagic.Color;
    }

    colorBtnClick() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bag').getChildByName('colorBtn').active = false;
        guideNode.getChildByName('shouzhi5').active = false;

        guideNode.getChildByName('mask').active = false;
        this.setGuideVisible(false);
        this.emitUI(UIEventName.UIGame_netUseSkill, GameMagic.Color);
        PlayerManager.getInstance().guideIDs.set(GuideType.BagColor, 1);
        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': GuideType.BagColor, 'value': 1 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    _onChaGuildSuccess(res: ShopItem) {
        util.Log('_onChaGuildSuccess', res);
        GameManager.getInstance().stageOp();
    }

    //失败
    _setPlayFailed(res: ErrorResponse) {
        util.Log('_setPlayFailed', res);
    }

    setGuideVisible(visible: boolean) {
        this.node.getChildByName('bottomBtn').getChildByName('bag').active = visible;
        this.getGkInfoNode().active = visible;

        this.node.getChildByName('bottomBtn').getChildByName('guide').active = !visible;
    }

    cleanBtnClick() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.getChildByName('bag').getChildByName('cleanBtn').active = false;
        guideNode.getChildByName('shouzhi4').active = false;
        guideNode.getChildByName('mask').active = false;
        this.setGuideVisible(false);

        this.emitUI(UIEventName.UIGame_netUseSkill, GameMagic.Clean);
        PlayerManager.getInstance().guideIDs.set(GuideType.BagClean, 1);

        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': GuideType.BagClean, 'value': 1 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    rocketBtnClick() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');

        guideNode.getChildByName('bag').getChildByName('rocketBtn').active = false;
        guideNode.getChildByName('shouzhi3').active = false;
        guideNode.getChildByName('mask').active = false;
        this.setGuideVisible(false);
        this.emitUI(UIEventName.UIGame_netUseSkill, GameMagic.Rocket);
        PlayerManager.getInstance().guideIDs.set(GuideType.BagRocket, 1);

        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': GuideType.BagRocket, 'value': 1 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    timeBtnClick() {
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        guideNode.active = false;

        this.emitUI(UIEventName.UIGame_netUseSkill, GameMagic.Time);
        PlayerManager.getInstance().guideIDs.set(GuideType.BagCool, 1);

        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': GuideType.BagCool, 'value': 1 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    async gameRestart() {
        GameManager.getInstance().state = GameState.Await;
        SoundManager.Instance.PlaySound(SoundID.cover);

        this.node.getChildByName('map').scale = 0.1;
        cc.tween(this.node.getChildByName('map'))
            .to(0.25, { scale: 1.2 * BlockManager.getInstance().mapScale })
            .to(0.25, { scale: BlockManager.getInstance().mapScale })
            .start();

        const FX_chongwan = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_chongwan,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_chongwanNode = cc.instantiate(FX_chongwan);
        this.node.addChild(FX_chongwanNode);

        this.initMap();
        this.emitUI(UIEventName.UIGame_kongtou);
        this.emitUI(UIEventName.clearSelectBlocks);

        await this.delay(2);
        FX_chongwanNode.removeFromParent();
    }

    public async onLoadMap(map: MapData) {
        util.Log('加载地图', map);
        GridPlay.install();
        const flowerPlay = this.node.getComponent(FlowerPlay) || this.node.addComponent(FlowerPlay);
        flowerPlay.onMapLoading();
        await BlockManager.getInstance().loadMap(map);
        await flowerPlay.initializeMap(map);
    }

    async nextMap() {
        GameControl.Instance.reset();
        SpriteAtlasManager.getInstance().preloadStageRes(PlayerManager.getInstance().getMapID() + 1);

        const nameLabel = this.getModeLevelNode();
        nameLabel.getComponent(cc.Label).string = `${PlayerManager.getInstance().getMapID()}`;
        this.getGameTimeGroupNode().getChildByName('shanhong').active = false;

        await this.initMap();

        if (GameManager.getInstance().guide_level > 0) {
            this.emitUI(UIControllerName.UIController_uiJIZHIUnlock, GameManager.getInstance().guide_level);
        } else {
            this.playFX_kongtou();
        }
        this.guideShow();
    }

    guideShow() {
        const curGK = PlayerManager.getInstance().getMapID();
        const isStageMode = PlayerManager.getInstance().type === GameType.Stage;
        const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
        for (let i = 2; i < 6; i++) {
            guideNode.getChildByName(`shouzhi${i}`).active = false;
        }
        for (let i = 2; i < 6; i++) {
            guideNode.getChildByName(`bg${i}`).active = false;
        }
        guideNode.getChildByName('bag').getChildByName('rocketBtn').active = false;
        guideNode.getChildByName('bag').getChildByName('cleanBtn').active = false;
        guideNode.getChildByName('bag').getChildByName('timeBtn').active = false;
        guideNode.getChildByName('bag').getChildByName('colorBtn').active = false;

        if (curGK === ModelLevel.SkillTime) {
            if (isStageMode) {
                return;
            }

            const timeBtnCount = PlayerManager.getInstance().getItemNum(Items.Freeze);
            if (timeBtnCount <= 0) {
                return;
            }
            if (PlayerManager.getInstance().guideIDs.get(GuideType.BagCool) === 1) {
                return;
            }

            guideNode.active = true;
            guideNode.getChildByName('mask').active = true;
            guideNode.getChildByName('bg2').active = true;

            return;
        } else if (curGK === ModelLevel.SkillRocket) {
            const timeBtnCount = PlayerManager.getInstance().getItemNum(
                isStageMode ? StageSkillItemID[GameMagic.Rocket] : Items.Rocket,
            );
            if (!isStageMode && timeBtnCount <= 0) {
                return;
            }
            if (PlayerManager.getInstance().guideIDs.get(GuideType.BagRocket) === 1) {
                return;
            }
            const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
            guideNode.active = true;
            guideNode.getChildByName('bg3').active = true;
            guideNode.getChildByName('mask').active = true;

            return;
        } else if (curGK === ModelLevel.SkillClean) {
            const timeBtnCount = PlayerManager.getInstance().getItemNum(
                isStageMode ? StageSkillItemID[GameMagic.Clean] : Items.Hammer,
            );
            if (!isStageMode && timeBtnCount <= 0) {
                return;
            }
            if (PlayerManager.getInstance().guideIDs.get(GuideType.BagClean) === 1) {
                return;
            }
            const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
            guideNode.active = true;
            guideNode.getChildByName('bg4').active = true;

            guideNode.getChildByName('mask').active = true;

            return;
        } else if (curGK === ModelLevel.SKillColor) {
            const timeBtnCount = PlayerManager.getInstance().getItemNum(
                isStageMode ? StageSkillItemID[GameMagic.Color] : Items.Vacuum,
            );
            if (!isStageMode && timeBtnCount <= 0) {
                return;
            }
            if (PlayerManager.getInstance().guideIDs.get(GuideType.BagColor) === 1) {
                return;
            }
            const guideNode = this.node.getChildByName('bottomBtn').getChildByName('guide');
            guideNode.active = true;
            guideNode.getChildByName('bg5').active = true;
            guideNode.getChildByName('mask').active = true;

            return;
        }

        if (
            curGK === ModelLevel.SKillColor ||
            curGK === ModelLevel.SkillTime ||
            curGK === ModelLevel.SkillRocket ||
            curGK === ModelLevel.SkillClean
        ) {
            this.emitUI(UIControllerName.UIController_UIGameUnlock);
        }
    }

    async initMap() {
        GameManager.getInstance().state = GameState.Await;
        this.node.getChildByName('top').getChildByName('snowflower').active = false;
        util.Log('本地服务', PlayerManager.getInstance().getMapID());
        this.node.getChildByName('naozhong').removeAllChildren();
        this.getGkInfoNode().getChildByName('ice').active = false;
        this.addTime = 0;
        if (SeverIPs.Local === HttpManager.address) {
            util.Log('本地服务', PlayerManager.getInstance().getMapID());
            const curMapID = PlayerManager.getInstance().getMapID();
            const tableMap = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `Table/Map/${curMapID}`,
                cc.JsonAsset,
            )) as cc.JsonAsset;
            const map: MapData = tableMap.json as MapData;
            await this.onLoadMap(map);
        } else {
            const map: MapData = GameManager.getInstance().gameMap;
            await this.onLoadMap(map);
            util.Log('服务器服务', PlayerManager.getInstance().getMapID());
        }

        const shanhongNode = this.getGameTimeGroupNode().getChildByName('shanhong');
        shanhongNode.active = false;
        //
        this.time = BlockManager.getInstance().mapData.time;

        // 休闲模式：无倒计时、隐藏时间 UI、隐藏 timeBtn，其余道具按钮显示 stage 图标并重排
        this.noTimeLimit = PlayerManager.getInstance().type === GameType.Stage;
        this.getGkInfoNode().getChildByName('game').active = !this.noTimeLimit;
        this.getGkInfoNode().getChildByName('stage').active = this.noTimeLimit;
        this.getGameTimeGroupNode().active = !this.noTimeLimit;
        const bagNode = this.node.getChildByName('bottomBtn').getChildByName('bag');
        bagNode.x = this.noTimeLimit ? 42 : -42;
        bagNode.getChildByName('timeBtn').active = !this.noTimeLimit;
        const skillNames = ['rocketBtn', 'cleanBtn', 'colorBtn'];
        skillNames.forEach(name => {
            const normal = bagNode.getChildByName(name).getChildByName('normal');
            normal.getChildByName('stage').active = this.noTimeLimit;
            normal.getChildByName('game').active = !this.noTimeLimit;
        });
        const guideBagNode = this.node.getChildByName('bottomBtn').getChildByName('guide').getChildByName('bag');
        const guideNode = guideBagNode.parent;
        skillNames.forEach(name => {
            const normal = guideBagNode.getChildByName(name).getChildByName('normal');
            normal.getChildByName('stage').active = this.noTimeLimit;
            normal.getChildByName('game').active = !this.noTimeLimit;
        });
        ['tip_bgnew3', 'tip_bgnew4', 'tip_bgnew5'].forEach(name => {
            const tipNode = this.node.getChildByName('bottomBtn').getChildByName(name);
            tipNode.getChildByName('stage').active = this.noTimeLimit;
            tipNode.getChildByName('game').active = !this.noTimeLimit;
        });
        ['bg3', 'bg4', 'bg5'].forEach(name => {
            const guideBackground = guideNode.getChildByName(name);
            const stageBackground = guideBackground && guideBackground.getChildByName('stage');
            const gameBackground = guideBackground && guideBackground.getChildByName('game');
            if (stageBackground && gameBackground) {
                stageBackground.active = this.noTimeLimit;
                gameBackground.active = !this.noTimeLimit;
            }
        });
        if (this.noTimeLimit) {
            guideBagNode.setPosition(bagNode.position);
            const guidePointerMap: Array<[string, string]> = [
                ['timeBtn', 'shouzhi2'],
                ['rocketBtn', 'shouzhi3'],
                ['cleanBtn', 'shouzhi4'],
                ['colorBtn', 'shouzhi5'],
            ];
            const guidePointerOffsets: cc.Vec3[] = [];
            guidePointerMap.forEach(([itemName, pointerName], index) => {
                const guideItem = guideBagNode.getChildByName(itemName);
                const pointer = guideNode.getChildByName(pointerName);
                const itemWorldPosition = guideBagNode.convertToWorldSpaceAR(guideItem.position);
                const pointerWorldPosition = guideNode.convertToWorldSpaceAR(pointer.position);
                guidePointerOffsets[index] = cc.v3(
                    pointerWorldPosition.x - itemWorldPosition.x,
                    pointerWorldPosition.y - itemWorldPosition.y,
                );
            });
            const bagLayout = bagNode.getComponent(cc.Layout);
            if (bagLayout) {
                bagLayout.spacingX = 30;
                bagLayout.updateLayout();
            }
            guidePointerMap.forEach(([itemName, pointerName], index) => {
                const bagItem = bagNode.getChildByName(itemName);
                const guideItem = guideBagNode.getChildByName(itemName);
                guideItem.setPosition(bagItem.x, bagItem.y);

                const itemWorldPosition = guideBagNode.convertToWorldSpaceAR(guideItem.position);
                const offset = guidePointerOffsets[index];
                const guidePointerRightOffset = itemName === 'cleanBtn' ? 30 : 60;
                const pointerWorldPosition = cc.v3(
                    itemWorldPosition.x + offset.x + guidePointerRightOffset,
                    itemWorldPosition.y + offset.y,
                );
                const pointer = guideNode.getChildByName(pointerName);
                pointer.setPosition(guideNode.convertToNodeSpaceAR(pointerWorldPosition));
            });
        }

        GameManager.getInstance().blockTotalCount = BlockManager.getInstance().countMovableBoxes();
        const arrData = GameManager.getInstance().gamePlayArr;
        if (arrData.length > 0) {
            this.node.getChildByName('top').getChildByName('tips').active = true;
        } else {
            this.node.getChildByName('top').getChildByName('tips').active = false;
        }
        //

        this.refreshTime();
        this.emitUI(UIEventName.startGuide);
        this.emitUI(UIEventName.RefreshGold);
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.emitUI(UIEventName.clearSelectBlocks);

        if (35 === PlayerManager.getInstance().getMapID()) {
            this.scheduleOnce(() => {
                if (GameManager.getInstance().state === GameState.Await) {
                    this.emitUI(UIEventName.start35Guide);
                }
            }, 5);
        }
    }

    async playFX_kongtou() {
        let isSkip = false;
        this.skillCount = 0;
        if (GameManager.getInstance().outClockCount > 0 && GameManager.getInstance().outRocketCount > 0) {
            isSkip = true;
            this.skillCount++;
            HttpManager.Instance.request<ShopBuyPowerRequest, StagUseResponse>(
                {
                    msgId: NetRequestCode.stageKongtou,
                    param: {
                        'id1': Items.Clock,
                        'count1': GameManager.getInstance().outClockCount,
                        'id2': Items.OutRocket,
                        'count2': GameManager.getInstance().outRocketCount,
                    },
                },
                this._onStageKongtouSuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        } else if (GameManager.getInstance().outClockCount > 0 && GameManager.getInstance().outRocketCount <= 0) {
            isSkip = true;
            this.skillCount++;
            HttpManager.Instance.request<ShopBuyPowerRequest, StagUseResponse>(
                {
                    msgId: NetRequestCode.stageKongtou,
                    param: {
                        'id1': Items.Clock,
                        'count1': GameManager.getInstance().outClockCount,
                        'id2': Items.OutRocket,
                        'count2': 0,
                    },
                },
                this._onStageKongtouSuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        } else if (GameManager.getInstance().outRocketCount > 0 && GameManager.getInstance().outClockCount <= 0) {
            isSkip = true;
            this.skillCount++;
            HttpManager.Instance.request<ShopBuyPowerRequest, StagUseResponse>(
                {
                    msgId: NetRequestCode.stageKongtou,
                    param: {
                        'id1': Items.OutRocket,
                        'count1': GameManager.getInstance().outRocketCount,
                        'id2': Items.Clock,
                        'count2': 0,
                    },
                },
                this._onStageKongtouSuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        }

        if (isSkip) return;

        this.emitUI(UIEventName.UIGame_AmazingTip);

        if (
            PlayerManager.getInstance().getLastWin() > 0 &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
        ) {
            this.playKongtou();
            return;
        }

        this.playGodAction();
    }

    playGodAction() {
        if (PlayerManager.getInstance().canGodModel()) {
            this.randomGodBlock();
        }
    }

    async playKongtou() {
        GameManager.getInstance().useSkillAwaitTime = 6;
        const path = ['', ArtPath.FX_kongtou_1, ArtPath.FX_kongtou_2, ArtPath.FX_kongtou_3];
        const ani = ['', 'kt1', 'kt2', 'kt3'];
        const lastWin = PlayerManager.getInstance().getLastWin();
        const index = lastWin > 3 ? 3 : lastWin;

        const FX_kongtouTip = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_kongtouTip,
            cc.Prefab,
        )) as cc.Prefab;
        const node2 = cc.instantiate(FX_kongtouTip);

        node2.setPosition(cc.v2(0, 300));
        const anim2 = node2.getChildByName('lastWin').getComponent(cc.Animation);
        anim2.play('ziti');
        node2.getChildByName('lastWin').getChildByName('tip').getComponent(cc.Label).string = `${lastWin}连胜奖励!`;
        node2.getComponent(cc.Animation).play('tongyongg');

        const FX_kongtou = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            path[index],
            cc.Prefab,
        )) as cc.Prefab;
        const node = cc.instantiate(FX_kongtou);
        node.parent = this.node;
        node2.parent = this.node;
        node.setPosition(cc.v2(0, 0));
        const anim = node.getComponent(cc.Animation);
        anim.play(ani[index]);
        anim.once(
            cc.Animation.EventType.FINISHED,
            () => {
                node.destroy();
                node2.destroy();
            },
            this,
        );

        await this.delay(0.8);

        if (1 === lastWin) {
            //连胜一次：随机摧毁一格方块；
            if (GameManager.getInstance().outClockCount > 0) {
                this.addTime = this.addTime + 5;
                this.playFX_ui_jiashi(0);
            }

            if (GameManager.getInstance().outRocketCount > 0) {
                this.randomRemoveBlock();
                await this.delay(0.05);
            }
            this.randomRemoveBlock();
        } else if (2 === lastWin) {
            //连胜二次：随机摧毁两格方块，+10秒关卡时间；
            if (GameManager.getInstance().outClockCount > 0) {
                this.playFX_ui_jiashi(2);
            } else {
                this.playFX_ui_jiashi(1);
            }
            if (GameManager.getInstance().outRocketCount > 0) {
                this.randomRemoveBlock();
                await this.delay(0.05);
            }

            await this.randomRemoveBlock();
        } else if (3 <= lastWin) {
            //连胜三次：随机摧毁两格方块，+15秒关卡时间；
            if (GameManager.getInstance().outClockCount > 0) {
                this.playFX_ui_jiashi(3);
            } else {
                this.playFX_ui_jiashi(2);
            }
            if (GameManager.getInstance().outRocketCount > 0) {
                this.randomRemoveBlock();
                await this.delay(0.05);
            }
            this.randomRemoveBlock();
            await this.delay(0.05);
            this.randomRemoveBlock();
        }

        this.playGodAction();

        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
    }

    async playFX_ui_jiashibao() {
        const FX_ui_jiashibao = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashibao,
            cc.Prefab,
        )) as cc.Prefab;
        const jiashibao = cc.instantiate(FX_ui_jiashibao) as cc.Node;
        this.node.addChild(jiashibao);
        jiashibao.setPosition(cc.v2(0, 0));
        jiashibao.getComponent(cc.Animation).play('jiashi');
    }

    async playFX_ui_jiashi(index: number) {
        const path = [
            ArtPath.FX_ui_jiashi_5,
            ArtPath.FX_ui_jiashi_10,
            ArtPath.FX_ui_jiashi_15,
            ArtPath.FX_ui_jiashi_20,
        ];
        const FX_ui_jiashi = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            path[index],
            cc.Prefab,
        )) as cc.Prefab;
        const node = cc.instantiate(FX_ui_jiashi);
        node.parent = this.node;
        node.setPosition(cc.v2(0, 0));
        const anim = node.getComponent(cc.Animation);
        anim.play('jiashiz');
        anim.once(
            cc.Animation.EventType.FINISHED,
            () => {
                node.removeFromParent();
            },
            this,
        );

        const FX_ui_jiashibao = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashibao,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_ui_jiashilizi = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashilizi,
            cc.Prefab,
        )) as cc.Prefab;
        const jiashibao = cc.instantiate(FX_ui_jiashibao) as cc.Node;
        jiashibao.parent = this.node;
        jiashibao.setPosition(cc.v3(0, 0, 0));
        jiashibao.getComponent(cc.Animation).play('jiashi');
        jiashibao.active = false;

        const jiashilizi = cc.instantiate(FX_ui_jiashilizi) as cc.Node;
        jiashilizi.parent = this.node;
        jiashilizi.setPosition(cc.v3(0, 0, 0));
        const nameNode = this.getGameTimeGroupNode().getChildByName('time');
        const worldPos = nameNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const nodePos = jiashibao.parent.convertToNodeSpaceAR(worldPos);
        cc.tween(jiashilizi)
            .to(0.5, { position: cc.v3(nodePos.x, nodePos.y, 0) })
            .call(() => {
                jiashibao.removeFromParent();
                jiashilizi.removeFromParent();
                const arr = [5, 10, 15, 20];
                this.addTime = this.addTime + arr[index];
                this.refreshTime();
            })
            .start();
    }

    public async addClockTime(add: number, worldInit: cc.Vec2) {
        if (this.noTimeLimit || PlayerManager.getInstance().type === GameType.Stage) return;

        const FX_ui_jiashibao = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashibao,
            cc.Prefab,
        )) as cc.Prefab;
        const FX_ui_jiashilizi = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_jiashilizi,
            cc.Prefab,
        )) as cc.Prefab;
        const jiashibao = cc.instantiate(FX_ui_jiashibao) as cc.Node;
        jiashibao.parent = this.node;
        jiashibao.setPosition(this.node.convertToNodeSpaceAR(worldInit));
        jiashibao.getComponent(cc.Animation).play('jiashi');
        jiashibao.active = false;

        const jiashilizi = cc.instantiate(FX_ui_jiashilizi) as cc.Node;
        jiashilizi.parent = this.node;
        jiashilizi.setPosition(this.node.convertToNodeSpaceAR(worldInit));
        const nameNode = this.getGameTimeGroupNode().getChildByName('time');
        const worldPos = nameNode.convertToWorldSpaceAR(cc.v2(0, 0));
        const nodePos = jiashibao.parent.convertToNodeSpaceAR(worldPos);
        cc.tween(jiashilizi)
            .to(0.5, { position: cc.v3(nodePos.x, nodePos.y, 0) })
            .call(() => {
                jiashibao.removeFromParent();
                jiashilizi.removeFromParent();

                this.time += add;
                const d = Math.floor(this.time / 60);
                const s = Math.floor(this.time % 60);
                this.timeNode.getComponent(cc.Label).string = `${d}:${s.toString().padStart(2, '0')}`;
            })
            .start();
    }

    goldRestart() {
        this.addTime = 0;
        this.time = this.time + 20;
        this.refreshTime();
        this.emitUI(UIEventName.clearSelectBlocks);
        SoundManager.Instance.PlaySound(SoundID.cover);
        GameManager.getInstance().state = GameState.Start;
        this.getGameTimeGroupNode().getChildByName('shanhong').active = false;
    }

    private _setStageShowFailed(data: ErrorResponse) {
        util.Log(
            'ShopBuyPowerRequest failed, code=',
            data.msgId,
            ' msg=',
            data.msg,
            GameManager.getInstance().outClockCount,
            GameManager.getInstance().outRocketCount,
        );
    }

    _onStageKongtouSuccess(data: ShopBuyPowerRequest) {
        util.Log('_onStageKongtouSuccess', data, this.skillCount);

        GameManager.getInstance().reportNew.Field1++;
        if (data['id'] && data['count']) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
        }
        this.skillCount--;
        let last_win = 0;
        if (PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag) {
            last_win = PlayerManager.getInstance().getLastWin();
        }

        if (last_win > 0 && this.skillCount <= 0) {
            this.playKongtou();
            return;
        }

        if (GameManager.getInstance().outClockCount > 0) {
            this.playFX_ui_jiashi(0);
        }

        for (let i = 0; i < GameManager.getInstance().outRocketCount; i++) {
            this.randomRemoveBlock();
        }
        GameManager.getInstance().outClockCount = 0;
        GameManager.getInstance().outRocketCount = 0;
    }

    refreshTime() {
        if (this.addTime > 0) {
            cc.tween(this.node)
                .repeat(
                    this.addTime,
                    cc
                        .tween()
                        .delay(0.1)
                        .call(() => {
                            this.time = this.time + 1;
                            const d = Math.floor(this.time / 60);
                            const s = Math.floor(this.time % 60);
                            this.timeNode.getComponent(cc.Label).string = `${d}:${s.toString().padStart(2, '0')}`;
                        }),
                )
                .start();
        } else {
            this.time = this.time + this.addTime;
            const d = Math.floor(this.time / 60);
            const s = Math.floor(this.time % 60);
            this.timeNode.getComponent(cc.Label).string = `${d}:${s.toString().padStart(2, '0')}`;
        }
    }

    async randomRemoveBlock() {
        await this.delay(0.5);
        const pick = BlockManager.getInstance().removeRandomBlock();
        if (!pick) {
            util.Log('randomRemoveBlock', 'no pick');
            return;
        }
        pick.getComponent(GameBlock).startSleep(5);
        const gdm = BlockManager.getInstance();
        let pickWorldPos = pick.convertToWorldSpaceAR(cc.v2(0, 0));
        quietLog('pickWorldPos', pickWorldPos);
        const FX_huojian2 = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_huojian2,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_huojian2) as cc.Node;
        gdm.map.addChild(node3);

        const rect = pick.getChildByName('rect');
        for (const box of rect.children) {
            pickWorldPos = box.convertToWorldSpaceAR(cc.v2(0, 0));
            break;
        }

        const nodePos = gdm.map.convertToNodeSpaceAR(pickWorldPos);
        node3.setPosition(nodePos);
        node3.getComponent(cc.Animation).play('huojian2');

        await this.delay(0.5);
        SoundManager.Instance.PlaySound(SoundID.rocketBomb);
        await this.delay(0.5);

        GameManager.getInstance().gameSkill.handleSkillRocket(pick, pickWorldPos);

        await this.delay(0.1);
        node3.removeFromParent();

        const FX_ui_baozha = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_baozha,
            cc.Prefab,
        )) as cc.Prefab;
        const node4 = cc.instantiate(FX_ui_baozha) as cc.Node;
        gdm.map.addChild(node4);
        node4.setScale(0.8);
        node4.setPosition(cc.v2(nodePos.x, nodePos.y));
        node4.getComponent(cc.Animation).play('baozha');
        node4.getComponent(cc.Animation).on(
            'finished',
            () => {
                node4.removeFromParent();
            },
            this,
        );

        await this.delay(0.5);

        const FX_baozhayin = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_baozhayin,
            cc.Prefab,
        )) as cc.Prefab;
        const node5 = cc.instantiate(FX_baozhayin) as cc.Node;
        gdm.map.addChild(node5);
        node5.setScale(0.8);
        node5.setPosition(cc.v2(nodePos.x, nodePos.y - 10));
        node5.getComponent(cc.Animation).play('baozhayin');
        node5.getComponent(cc.Animation).on(
            'finished',
            () => {
                node5.removeFromParent();
            },
            this,
        );
    }

    async randomGodBlock() {
        await this.delay(2.0);
        const pick = BlockManager.getInstance().changeGodBlock();
        if (!pick) {
            util.Log('randomGodBlock', 'no pick');
            return;
        }
        pick.getComponent(GameBlock).startSleep(4);

        GameManager.getInstance().reportNew.Resulte3 = 1;

        const gdm = BlockManager.getInstance();
        const FX_caiping = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_caiping,
            cc.Prefab,
        )) as cc.Prefab;
        const node1 = cc.instantiate(FX_caiping) as cc.Node;
        gdm.map.addChild(node1);
        node1.setPosition(cc.v2(-40, 200));
        node1.setScale(1.5);
        node1.getComponent(cc.Animation).play('caiping');
        await this.delay(0.8);

        SoundManager.Instance.PlaySound(SoundID.god);

        await this.delay(1.2);

        const FX_baociayanda = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_baociayanda,
            cc.Prefab,
        )) as cc.Prefab;
        const node4 = cc.instantiate(FX_baociayanda) as cc.Node;
        gdm.map.addChild(node4);
        node4.setPosition(cc.v2(-40, 100));
        node4.setScale(1.5);

        node1.destroy();

        await this.delay(0.6);

        const FX_tuoweicaiyan = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_tuoweicaiyan,
            cc.Prefab,
        )) as cc.Prefab;
        const node3 = cc.instantiate(FX_tuoweicaiyan) as cc.Node;
        gdm.map.addChild(node3);
        node3.setPosition(cc.v2(0, 0));
        node3.setScale(1.5);

        const pickWorldPos = pick.getChildByName('point').convertToWorldSpaceAR(cc.v2(0, 0));

        const nodePos = gdm.map.convertToNodeSpaceAR(pickWorldPos);
        cc.tween(node3)
            .to(0.5, { position: cc.v3(nodePos.x, nodePos.y) })
            .start();

        await this.delay(0.5);
        pick.getComponent(GameBlock).setGodTag(1);
        SoundManager.Instance.PlaySound(SoundID.godAdd);

        await this.delay(0.2);
        node4.removeFromParent();
        node3.removeFromParent();

        const FX_baocaiyan = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_baocaiyan,
            cc.Prefab,
        )) as cc.Prefab;
        const node5 = cc.instantiate(FX_baocaiyan) as cc.Node;
        gdm.map.addChild(node5);
        node5.setPosition(cc.v2(nodePos.x, nodePos.y - 10));

        await this.delay(1.0);
        node5.removeFromParent();
    }

    public shake() {
        cc.tween(this.node.getChildByName('map'))
            .to(0.05, { angle: 20 })
            .to(0.05, { angle: -20 })
            .to(0.05, { angle: 15 })
            .to(0.05, { angle: 0 })
            .delay(0.25)
            .call(() => {
                this.emitUI(UIEventName.UIGame_showFail);
            })
            .delay(0.25)
            .call(() => {
                SoundManager.Instance.PlaySound(SoundID.fail);
            })
            .start();
    }

    // ===== 新增成员变量（放到 class 里）=====
    private _secAccum = 0; // 累计到 1 秒触发一次
    private _lastClockSec = -1; // 可选：防止重复刷新（保险）

    updateClock() {
        this.time = this.time < 0 ? 0 : this.time;

        // 仅当整数秒发生变化才更新（保险；即便外面已按秒调用也没坏处）
        const curSec = Math.floor(this.time);
        if (curSec === this._lastClockSec) return;
        this._lastClockSec = curSec;

        const d = Math.floor(this.time / 60);
        const s = Math.floor(this.time % 60);
        this.timeNode.getComponent(cc.Label).string = `${d}:${s.toString().padStart(2, '0')}`;

        const gkInfo = this.getGkInfoNode();
        gkInfo.getChildByName('ice').active = false;

        const timeGroup = this.getGameTimeGroupNode();
        const shanhongNode = timeGroup.getChildByName('shanhong');
        const timeNode = timeGroup.getChildByName('time');

        // 这里用整数秒判断更稳定（避免 float 抖动）
        if (10 === curSec) {
            shanhongNode.opacity = 0;
            cc.tween(shanhongNode)
                .repeat(10, cc.tween().to(0.5, { opacity: 255 }).to(0.5, { opacity: 0 }))
                .start();
        }

        if (30 === curSec) {
            SoundManager.Instance.PlaySound(SoundID.time10s);
        }

        if (curSec <= 10 || curSec === 30 || curSec === 20) {
            shanhongNode.active = true;

            cc.tween(timeNode).to(0.2, { scale: 1.2 }).to(0.2, { scale: 1 }).start();

            cc.tween(shanhongNode).to(0.5, { opacity: 255 }).to(0.5, { opacity: 0 }).start();
        } else {
            shanhongNode.active = false;
        }
    }

    /** 每秒 tick 一次：dt 固定传 1（或多秒循环传 1），不再每帧调用 */
    updateBomb(dt: number) {
        const gdm = GameManager.getInstance();

        const tickBombs = (nodes: cc.Node[]) => {
            for (const n of nodes) {
                if (!n || !n.isValid) continue;
                const b = n.getComponent(GameBlock);
                if (!b) continue;
                if (b.info['woodID'] > 0) {
                    const wood = BlockManager.getInstance().getWoodByID(b.info['woodID']);
                    if (wood) {
                        continue;
                    }
                }
                if (b.info['breadID'] > 0) {
                    const bread = BlockManager.getInstance().getBreadByID(b.info['breadID']);
                    if (bread) {
                        continue;
                    }
                }

                const prev = b.info['bombTime'] ?? 0;
                if (prev > 0) {
                    const remain = prev - dt;

                    if (remain <= 0) {
                        b.playBomb();
                        GameManager.getInstance().state = GameState.Over;
                        this.shake();

                        GameManager.getInstance().restartCount++;
                        GameManager.getInstance().failType = FailType.BombUp;
                        gdm.state = GameState.Over;
                        return true; // 早退
                    } else {
                        // 写回连续时间
                        b.info['bombTime'] = remain;

                        // 因为我们现在每秒 tick 一次，直接按 ceil(remain) 刷一次即可
                        b.setBomb(Math.ceil(remain));
                    }
                }
            }
            return false;
        };

        if (tickBombs(BlockManager.getInstance().mapBlocks)) return;
        if (tickBombs(BlockManager.getInstance().doorBlocks)) return;
    }

    update(dt: number) {
        const gm = GameManager.getInstance();
        gm.useSkillAwaitTime -= dt;
        if (gm.state !== GameState.Start) return;
        gm.coolDownTime -= dt;

        if (!this.noTimeLimit && this.time <= 0) {
            this.time = 0;
            gm.restartCount++;
            gm.state = GameState.Over;
            gm.failType = FailType.TimeUp;
            this.emitUI(UIEventName.UIGame_showFail);
            return;
        }

        // 冷却期间：不扣 time / 不 tick 炸弹 / 不刷 clock（与原逻辑一致）
        if (gm.coolDownTime > 0) {
            this.node.getChildByName('top').getChildByName('snowflower').active = true;
            this.node
                .getChildByName('top')
                .getChildByName('snowflower')
                .getChildByName('jdt_on')
                .getComponent(cc.Sprite).fillRange = gm.coolDownTime / 10;
            this._secAccum = 0;
            return;
        } else {
            this.node.getChildByName('top').getChildByName('snowflower').active = false;
        }

        // ====== 从这里开始：按“秒”驱动 ======
        this._secAccum += dt;

        // 可能 dt 很大（掉帧/切后台回来），用 while 补齐秒 tick
        while (this._secAccum >= 1) {
            this._secAccum -= 1;

            if (!this.noTimeLimit) {
                // 每秒扣一次
                this.time -= 1;

                // 失败判定尽量在扣完后立刻处理
                if (this.time <= 0) {
                    this.time = 0;
                    gm.restartCount++;
                    gm.state = GameState.Over;
                    gm.failType = FailType.TimeUp;
                    SoundManager.Instance.PlaySound(SoundID.fail);
                    this.timeNode.getComponent(cc.Label).string = `00:00`;
                    this.emitUI(UIEventName.UIGame_showFail);
                    return;
                }
            }

            // 炸弹也每秒 tick 一次
            this.updateBomb(1);

            // 如果炸弹 tick 把游戏置为 Over，这里不要再刷新 UI
            if (gm.state !== GameState.Start) return;

            // 刷新时间 UI（每秒一次）
            if (!this.noTimeLimit) {
                this.updateClock();
            }
        }
    }
}
