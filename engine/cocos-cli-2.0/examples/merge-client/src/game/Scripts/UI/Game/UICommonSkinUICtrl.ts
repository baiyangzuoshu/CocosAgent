import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ChessType, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import NetConfig from '../../Config/NetConfig';

export default class UICommonSkinUICtrl extends UIPop {
    private callBack!: string;
    private argument!: string;
    private targetBubbleGitemid = 0;
    private targetBubbleDeadline = 0;
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    onLoad() {
        super.onLoad();
        this.addUIEventListener(UIEventName.UIGame_timeOutShow, this.onBubbleTimeOut, this);
        this.init(UIName.UICommonSkin);
        // this.node.scale = 0.1
        // cc.tween(this.node)
        //     .to(0.2, { scale: 1.2 })
        //     .to(0.1, { scale: 1.0 })
        //     .call(() => {})
        //     .start()
        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/layout/skipBtn', this.onskipBtnClick, this);
    }

    initData(data: { itemId?: number; texts?: string; callBack?: string; argument?: string }) {
        if (data.itemId) {
            const document = this.TbItem.get(data.itemId)?.document;
            const atlas = this.getItemAtlas(document);
            if (atlas) {
                this.getChildByUrl('bg/icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                    `${data.itemId}`,
                );
            }
            const isSale = this.gameModel.isSale;
            const netBubble = NetConfig.getInstance().getBubbleById(data.itemId)?.['discount']?.[0]?.['Num'];
            if (isSale && netBubble) {
                this.getChildByUrl('bg/icon/bubble/sale').active = true;
            } else {
                this.getChildByUrl('bg/icon/bubble/sale').active = false;
            }
        }

        // this.getChildByUrl("bg/tip").getComponent(cc.Label).string = data.texts[0];
        if (data.callBack) {
            this.callBack = data.callBack;
            const callBackName = this.getBaseCallbackName(data.callBack);
            const isBuy =
                callBackName === UIEventName.UIGame_buySkinHttp || callBackName === UIEventName.UITipDetail_buyShopItem;
            this.getChildByUrl('bg/icon/bubble').active =
                callBackName === UIEventName.UIGame_tearSkinHttp || callBackName === UIEventName.UIGame_buySkinHttp;

            this.getChildByUrl('bg/icon/ice').active = callBackName === UIEventName.UIGame_iceSkinHttp;

            this.getChildByUrl('bg/sellText').active = callBackName === UIEventName.UIGame_sellSkinHttp;
            this.getChildByUrl('bg/speedText').active = callBackName === UIEventName.UIGame_buildCdSkinHttp;
            this.getChildByUrl('bg/tearText').active = callBackName === UIEventName.UIGame_tearSkinHttp;
            this.getChildByUrl('bg/buyText').active = isBuy;
            if (callBackName === UIEventName.UIGame_goOrderReward && data.argument) {
                this.getChildByUrl('bg/orderText').active = true;
                const items = data.argument.split('-')?.[2];
                if (items) {
                    const arr = items.split(',');
                    arr.forEach((v: string, i: number) => {
                        const node = this.getChildByUrl(`bg/orderText/itemsGroup/item${i + 1}`);
                        if (node) {
                            node.active = true;
                            const document = this.TbItem.get(Number(v))?.document;
                            const atlas = this.getItemAtlas(document);
                            if (atlas) {
                                node.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                                    `${Number(v)}`,
                                );
                            }
                        }
                    });
                }
            }

            this.getChildByUrl('bg/iceText').active = callBackName === UIEventName.UIGame_iceSkinHttp;
            if (callBackName === UIEventName.UIGame_ExpandWareHttp && data.texts) {
                this.getChildByUrl('bg/houseText').active = true;
                this.getChildByUrl('bg/houseText').getComponent(cc.Label).string = this.getChildByUrl('bg/houseText')
                    .getComponent(cc.Label)
                    .string.replace('{X}', data.texts);
                this.getChildByUrl('bg/icon/house').active = true;
            }
            if (isBuy && data.texts) {
                this.getChildByUrl('bg/buyText').getComponent(cc.Label).string = this.getChildByUrl('bg/buyText')
                    .getComponent(cc.Label)
                    .string.replace('{X}', data.texts);
            }
            if (callBackName === UIEventName.UIGame_buildCdSkinHttp && data.texts) {
                this.getChildByUrl('bg/speedText').getComponent(cc.Label).string = this.getChildByUrl('bg/speedText')
                    .getComponent(cc.Label)
                    .string.replace('{X}', data.texts);
            }
        }
        if (data.argument) {
            this.argument = data.argument;
        }
        this.bindTargetBubble(data.callBack, data.argument);
    }

    private bindTargetBubble(callBack?: string, argument?: string) {
        const callBackName = callBack ? this.getBaseCallbackName(callBack) : '';
        if (callBackName !== UIEventName.UIGame_tearSkinHttp && callBackName !== UIEventName.UIGame_buySkinHttp) {
            return;
        }

        const gitemid = Number(argument || 0);
        if (gitemid <= 0) {
            return;
        }

        this.targetBubbleGitemid = gitemid;
        const bubble = this.findTargetBubble(gitemid);
        const currentTime = this.gameModel.playerManager.getCurrentServerTime();
        const endTime = Number(bubble?.end_time || 0);
        if (!bubble || endTime <= currentTime) {
            this.closeView();
            return;
        }

        const timerId = this.gameModel.playerManager.getGitemTimerId(gitemid);
        const deadline = Object.keys(this.gameModel.playerManager.idTimestamp).find(key =>
            this.gameModel.playerManager.idTimestamp[Number(key)]?.includes(timerId),
        );
        this.targetBubbleDeadline = Number(deadline || endTime);
    }

    private findTargetBubble(gitemid: number) {
        const board = this.gameModel.getBoard();
        for (let y = 0; y < board.length; y++) {
            const row = board[y];
            for (let x = 0; x < row.length; x++) {
                const cell = row[x];
                if (Number(cell?.gitemid || 0) === gitemid && Number(cell?.type || 0) === ChessType.bubble) {
                    return cell;
                }
            }
        }
        return undefined;
    }

    private onBubbleTimeOut(data?: { deadline: number; remaining: number }) {
        if (!data || this.targetBubbleGitemid <= 0 || Number(data.remaining) > 0) {
            return;
        }

        const deadline = Number(data.deadline || 0);
        const timerId = this.gameModel.playerManager.getGitemTimerId(this.targetBubbleGitemid);
        const timestampIds = this.gameModel.playerManager.idTimestamp[deadline];
        if (deadline !== this.targetBubbleDeadline && !timestampIds?.includes(timerId)) {
            return;
        }
        this.closeView();
    }

    private closeView() {
        this.closeSelf(UIName.UICommonSkin);
    }

    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    private getBaseCallbackName(callBack: string) {
        const parts = callBack.split(':');
        return parts[parts.length - 1];
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeView();
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const callbackName = this.callBack ? this.getBaseCallbackName(this.callBack) : '';
        if (callbackName === UIEventName.UIGame_tearSkinHttp || callbackName === UIEventName.UITipDetail_buyShopItem) {
            this.closeSelf(this.callBack, this.argument);
            return;
        }

        this.closeView();
        if (this.callBack) {
            this.emitUI(this.callBack, this.argument);
        }
    }
}
