import { quietLog } from "../../platform/log";
import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    GameMagic,
    GameState,
    GameType,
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
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import {
    type ErrorResponse,
    type PlayResponse,
    type PlayTestRequest,
    type ShopBuyPowerRequest,
    type StageBuyResponse,
} from '../types';
import { GameBlock } from './GameBlock';

export default class WorkFlow extends UIComponent {
    private curUseSkill = GameMagic.Rocket;

    onLoad(): void {
        this.addUIEventListener(UIEventName.UIGame_onBagClick, this.onBagClick, this);
        this.addUIEventListener(UIEventName.UIGame_netUseSkill, this.netUseSkill, this);
        this.addUIEventListener(UIEventName.UIGame_clearBagState, this.clearBagState, this);
    }
    //
    onBackBtnClick() {
        GameControl.Instance.reset();
        UIManager.Instance.removeAllUI();

        this.emitUI(UIControllerName.UIController_uiMain);
    }
    public onSetBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_uiSet, { type: 1 });
    }
    onRestartBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.getInstance().state === GameState.Await) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '游戏未开始，无法重新开始！' });
            return;
        }

        if (PlayerManager.getInstance().type === GameType.Stage) {
            if (!PlayerManager.getInstance().hasCasualCake()) {
                this.emitUI(UIControllerName.UIController_UICake);
                return;
            }
            this.emitUI(UIControllerName.UIController_uiStageRestart);
            return;
        }

        const daily = PlayerManager.getInstance().getDailyshow();
        let index = 1;
        if (PlayerManager.getInstance().canGodModel()) {
            index = 5;
            if (daily && daily['start_stage'] > 0) {
                index = 6;
                if (
                    PlayerManager.getInstance().getLastWin() > 0 &&
                    PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
                ) {
                    index = 8;
                }
            } else if (
                PlayerManager.getInstance().getLastWin() > 0 &&
                PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
            ) {
                index = 7;
            }
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() <= 0) {
            index = 3;
        } else if (daily && daily['start_stage'] > 0 && PlayerManager.getInstance().getLastWin() > 0) {
            index = 4;
        } else if (
            PlayerManager.getInstance().getLastWin() > 0 &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutBag
        ) {
            index = 2;
        }

        for (let i = 1; i <= 8; i++) {
            this.node.getChildByName('bg2').getChildByName(`${i}`).active = i === index;
        }

        this.node.getChildByName('bg2').getChildByName('2').getChildByName('1').active =
            PlayerManager.getInstance().getLastWin() === 1;
        this.node.getChildByName('bg2').getChildByName('2').getChildByName('2').active =
            PlayerManager.getInstance().getLastWin() === 2;
        this.node.getChildByName('bg2').getChildByName('2').getChildByName('3').active =
            PlayerManager.getInstance().getLastWin() >= 3;

        this.node.getChildByName('bg2').getChildByName('4').getChildByName('43').getChildByName('1').active =
            PlayerManager.getInstance().getLastWin() === 1;
        this.node.getChildByName('bg2').getChildByName('4').getChildByName('43').getChildByName('2').active =
            PlayerManager.getInstance().getLastWin() === 2;
        this.node.getChildByName('bg2').getChildByName('4').getChildByName('43').getChildByName('3').active =
            PlayerManager.getInstance().getLastWin() >= 3;

        this.node.getChildByName('bg2').getChildByName('7').getChildByName('43').getChildByName('1').active =
            PlayerManager.getInstance().getLastWin() === 1;
        this.node.getChildByName('bg2').getChildByName('7').getChildByName('43').getChildByName('2').active =
            PlayerManager.getInstance().getLastWin() === 2;
        this.node.getChildByName('bg2').getChildByName('7').getChildByName('43').getChildByName('3').active =
            PlayerManager.getInstance().getLastWin() >= 3;

        this.node.getChildByName('bg2').getChildByName('8').getChildByName('43').getChildByName('1').active =
            PlayerManager.getInstance().getLastWin() === 1;
        this.node.getChildByName('bg2').getChildByName('8').getChildByName('43').getChildByName('2').active =
            PlayerManager.getInstance().getLastWin() === 2;
        this.node.getChildByName('bg2').getChildByName('8').getChildByName('43').getChildByName('3').active =
            PlayerManager.getInstance().getLastWin() >= 3;

        this.node.getChildByName('bg2').active = true;
        GameManager.getInstance().state = GameState.Pause;
    }
    onCleanBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        quietLog('Stage ', PlayerManager.getInstance().type);
        if (PlayerManager.getInstance().type === GameType.Stage) {
            if (PlayerManager.getInstance().getMapID() < ModelLevel.SkillClean) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【假日锤子道具】第12关解锁！' });
                return;
            }
            GameManager.getInstance().stageOp();
            if (GameManager.getInstance().useBagType > 0) {
                return;
            }
            if (GameManager.getInstance().useSkillAwaitTime > 0) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
                return;
            }
            if (PlayerManager.getInstance().getItemNum(StageSkillItemID[GameMagic.Clean]) > 0) {
                this.netUseSkill(GameMagic.Clean);
                return;
            }
            this.emitUI(UIControllerName.UIController_UIStageSkill, GameMagic.StageClean);
            return;
        }
        GameManager.getInstance().stageOp();
        if (GameManager.getInstance().useBagType > 0) {
            util.Log('useBagType', GameManager.getInstance().useBagType);
            return;
        }
        if (GameManager.getInstance().useSkillAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
            return;
        }
        const curLevel = PlayerManager.getInstance().getMapID();
        if (curLevel < ModelLevel.SkillClean) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【锤子道具】第12关解锁！' });
            return;
        }
        const cleanCount = PlayerManager.getInstance().getItemNum(Items.Hammer);
        if (cleanCount > 0) {
            this.netUseSkill(GameMagic.Clean);
            return;
        }
        this.emitUI(UIControllerName.UIController_uiBag, { type: GameMagic.Clean });
    }

    onColorBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.getInstance().type === GameType.Stage) {
            if (PlayerManager.getInstance().getMapID() < ModelLevel.SKillColor) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【假日吸尘器道具】第16关解锁！' });
                return;
            }
            GameManager.getInstance().stageOp();
            if (GameManager.getInstance().useBagType > 0) {
                return;
            }
            if (GameManager.getInstance().useSkillAwaitTime > 0) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
                return;
            }
            if (PlayerManager.getInstance().getItemNum(StageSkillItemID[GameMagic.Color]) > 0) {
                this.netUseSkill(GameMagic.Color);
                return;
            }
            this.emitUI(UIControllerName.UIController_UIStageSkill, GameMagic.StageColor);
            return;
        }
        GameManager.getInstance().stageOp();
        if (GameManager.getInstance().useBagType > 0) {
            util.Log('useBagType', GameManager.getInstance().useBagType);
            return;
        }
        if (GameManager.getInstance().useSkillAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
            return;
        }
        const curLevel = PlayerManager.getInstance().getMapID();
        if (curLevel < ModelLevel.SKillColor) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【吸尘器道具】第16关解锁！' });
            return;
        }
        const colorCount = PlayerManager.getInstance().getItemNum(Items.Vacuum);
        if (colorCount > 0) {
            this.netUseSkill(GameMagic.Color);
            return;
        }
        this.emitUI(UIControllerName.UIController_uiBag, { type: GameMagic.Color });
    }

    onRocketBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (PlayerManager.getInstance().type === GameType.Stage) {
            if (PlayerManager.getInstance().getMapID() < ModelLevel.SkillRocket) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【假日火箭道具】第10关解锁！' });
                return;
            }
            GameManager.getInstance().stageOp();
            if (GameManager.getInstance().useBagType > 0) {
                return;
            }
            if (GameManager.getInstance().useSkillAwaitTime > 0) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
                return;
            }
            if (PlayerManager.getInstance().getItemNum(StageSkillItemID[GameMagic.Rocket]) > 0) {
                this.netUseSkill(GameMagic.Rocket);
                return;
            }
            this.emitUI(UIControllerName.UIController_UIStageSkill, GameMagic.StageRocket);
            return;
        }
        GameManager.getInstance().stageOp();
        if (GameManager.getInstance().useBagType > 0) {
            util.Log('useBagType', GameManager.getInstance().useBagType);
            return;
        }
        if (GameManager.getInstance().useSkillAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
            return;
        }
        const curLevel = PlayerManager.getInstance().getMapID();
        if (curLevel < ModelLevel.SkillRocket) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【火箭道具】第10关解锁！' });
            return;
        }
        const rocketCount = PlayerManager.getInstance().getItemNum(Items.Rocket);
        if (rocketCount > 0) {
            this.netUseSkill(GameMagic.Rocket);

            return;
        }
        this.emitUI(UIControllerName.UIController_uiBag, { type: GameMagic.Rocket });
    }

    onCoolBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (
            PlayerManager.getInstance().type === GameType.Stage &&
            PlayerManager.getInstance().getMapID() < ModelLevel.SkillTime
        ) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【假日冻结道具】第8关解锁！' });
            return;
        }
        GameManager.getInstance().stageOp();
        if (GameManager.getInstance().state === GameState.Over) {
            return;
        }
        if (GameManager.getInstance().useBagType > 0) {
            util.Log('useBagType', GameManager.getInstance().useBagType);
            return;
        }
        if (GameManager.getInstance().useSkillAwaitTime > 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '点击过快，道具冷却中！' });
            return;
        }
        const curLevel = PlayerManager.getInstance().getMapID();
        if (curLevel < ModelLevel.SkillTime) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '【冻结道具】第8关解锁！' });
            return;
        }
        const timeBtnCount = PlayerManager.getInstance().getItemNum(Items.Freeze);
        if (timeBtnCount > 0) {
            this.netUseSkill(GameMagic.Time);
            return;
        }
        this.emitUI(UIControllerName.UIController_uiBag, { type: GameMagic.Time });
    }
    netUseSkill(type: number) {
        if (GameMagic.Rocket === type) {
            this.curUseSkill = GameMagic.Rocket;
            this.onBagClick(this.curUseSkill);
        } else if (GameMagic.Time === type) {
            this.curUseSkill = GameMagic.Time;
            HttpManager.Instance.request<ShopBuyPowerRequest, StageBuyResponse>(
                { msgId: NetRequestCode.stageUse, param: { 'id': Items.Freeze, 'count': 1 } },
                this._onStageBuySuccess.bind(this),
                this._setStageShowFailed.bind(this),
            );
        } else if (GameMagic.Clean === type) {
            this.curUseSkill = GameMagic.Clean;
            this.onBagClick(this.curUseSkill);
        } else if (GameMagic.Color === type) {
            this.curUseSkill = GameMagic.Color;
            this.onBagClick(this.curUseSkill);
        }
    }
    private _setStageShowFailed(data: ErrorResponse) {
        util.Log('ShopBuyPowerRequest failed, code=', data.msgId, ' msg=', data.msg);
    }
    private _onStageBuySuccess(data: ShopBuyPowerRequest) {
        if (data['id'] && data['count'] !== undefined) {
            PlayerManager.getInstance().setShopDataIdCount(data['id'].toString(), data['count']);
            PlayerManager.getInstance().setItems(data['id'], data['count']);
        }
        this.emitUI(UIEventName.UIGame_refreshBagUI);
        this.onBagClick(this.curUseSkill);
    }
    onBagClick(type: number) {
        if (util.isAppPCGame()) {
            this.emitUI(UIEventName.clearSelectBlocks);
        }
        if (GameMagic.Rocket === type) {
            //当选择火箭时，点击中的图块，选中的格子会被消除，图块会因此分裂
            GameManager.getInstance().useBagType = GameMagic.Rocket;
            this.drawMiaozhui();
        } else if (GameMagic.Time === type) {
            GameManager.getInstance().useBagType = GameMagic.Time;
            GameManager.getInstance().useSkill(this.node, cc.v2(0, 0));
        } else if (GameMagic.Clean === type) {
            this.allSelectBlock();
            GameManager.getInstance().useBagType = GameMagic.Clean;
        } else if (GameMagic.Color === type) {
            //当选择消除图块时，和这个图块相同颜色的图块也一样被消除
            this.allSelectBlock();
            GameManager.getInstance().useBagType = GameMagic.Color;
        }
        this.emitUI(UIEventName.refreshBagTip);
    }

    clearBagState() {
        BlockManager.getInstance().sortAllBlocks();
        const miaozhuiParent = this.node.getChildByName('map').getChildByName('miaozhuiParent');
        miaozhuiParent.removeAllChildren();
        for (const block of BlockManager.getInstance().mapBlocks) {
            if (!block.name.startsWith('box')) {
                continue;
            }
            block.getComponent(GameBlock).setSelect(false);
        }
    }

    drawMiaozhui() {
        const miaozhui = this.node.getChildByName('map').getChildByName('miaozhui');
        const miaozhuiParent = this.node.getChildByName('map').getChildByName('miaozhuiParent');
        miaozhuiParent.removeAllChildren();
        for (const block of BlockManager.getInstance().mapBlocks) {
            if (!block.name.startsWith('box')) {
                continue;
            }
            const info = block.getComponent(GameBlock).info;
            if (Number(info['flowerLockID']) > 0 || Number(info['flowerLockColor']) > 0) continue;
            if (BlockManager.getInstance().isRectInWood(block)) {
                continue;
            }
            if (BlockManager.getInstance().isRectInBread(block)) {
                continue;
            }
            if (block.getComponent(GameBlock).info['color2'] > 0 && BlockManager.getInstance().isRectInPass(block)) {
                continue;
            }

            const rect = block.getChildByName('rect');
            for (const child of rect.children) {
                const worldPos = child.convertToWorldSpaceAR(cc.v2(0, 0));
                const nodePos = miaozhuiParent.convertToNodeSpaceAR(worldPos);
                const node = cc.instantiate(miaozhui) as cc.Node;
                node.parent = miaozhuiParent;
                node.active = true;
                node.setPosition(nodePos);
            }
        }
    }

    allSelectBlock() {
        //BlockManager.getInstance().sortAllBlocks(0.925);
        for (const block of BlockManager.getInstance().mapBlocks) {
            if (!block.name.startsWith('box')) {
                continue;
            }
            const info = block.getComponent(GameBlock).info;
            if (Number(info['flowerLockID']) > 0 || Number(info['flowerLockColor']) > 0) continue;
            if (block.getComponent(GameBlock).info['color2'] > 0 && BlockManager.getInstance().isRectInPass(block)) {
                continue;
            }
            block.getComponent(GameBlock).setSelect(true);
        }
    }
    //
    onNextClick() {
        PlayerManager.getInstance().setMapID(PlayerManager.getInstance().getMapID() + 1);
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
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onPlayFailed(err: unknown) {
        console.error('PlayFailed', err);
        this.node.active = true;
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '进入关卡失败，请重新尝试！' });
    }
}
