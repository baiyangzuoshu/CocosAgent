import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, Items, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

export default class UICommonSpecialSkinUICtrl extends UIPop {
    private callBack!: string;
    private argument!: string;
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    onLoad() {
        super.onLoad();

        this.init(UIName.UICommonSpecialSkin);

        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/layout/skipBtn', this.onskipBtnClick, this);
    }

    initData(data: { itemId: number; destId: number; texts: string; callBack?: string; argument?: string }) {
        const itemdocument = this.TbItem.get(data.itemId)?.document;
        const destDocument = this.TbItem.get(data.destId)?.document;
        let LastDocument;
        if (data.itemId === Items.shears) {
            LastDocument = this.TbItem.get(data.destId - 1)?.document;
        }
        if (data.itemId === Items.universal) {
            LastDocument = this.TbItem.get(data.destId + 1)?.document;
        }
        const itemAtlas = this.getItemAtlas(itemdocument);
        const destAtlas = this.getItemAtlas(destDocument);
        const lastAtlas = this.getItemAtlas(LastDocument);
        if (itemAtlas && destAtlas && lastAtlas) {
            this.getChildByUrl('bg/bg1/icon').getComponent(cc.Sprite).spriteFrame = itemAtlas.getSpriteFrame(
                `${data.itemId}`,
            );
            this.getChildByUrl('bg/bg2/icon').getComponent(cc.Sprite).spriteFrame = destAtlas.getSpriteFrame(
                `${data.destId}`,
            );
            if (data.itemId === Items.shears) {
                this.getChildByUrl('bg/LastNode/bg3/icon').getComponent(cc.Sprite).spriteFrame =
                    lastAtlas.getSpriteFrame(`${data.destId - 1}`);
                this.getChildByUrl('bg/LastNode/bg4/icon').getComponent(cc.Sprite).spriteFrame =
                    lastAtlas.getSpriteFrame(`${data.destId - 1}`);
                this.getChildByUrl('bg/LastNode/bg4').active = true;
            }
            if (data.itemId === Items.universal) {
                this.getChildByUrl('bg/LastNode/bg3/icon').getComponent(cc.Sprite).spriteFrame =
                    lastAtlas.getSpriteFrame(`${data.destId + 1}`);
            }
        }
        this.getChildByUrl('bg/Text').getComponent(cc.Label).string = data.texts;
        if (data.callBack) {
            this.callBack = data.callBack;
        }

        if (data.argument) {
            this.argument = data.argument;
        }
    }

    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
        if (this.callBack) {
            this.emitUI(this.callBack, this.argument);
        }
    }
}
