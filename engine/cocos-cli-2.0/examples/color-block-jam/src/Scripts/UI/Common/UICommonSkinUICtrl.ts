import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { Items, SoundID, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import type { shopItemRequest } from '../../types';

export default class UICommonSkinUICtrl extends UIPop {
    private callBack!: string;
    private shop_id!: number;
    private shopData: Record<number, shopItemRequest> | undefined = PlayerManager.getInstance().getShopData(); //商城表
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UICommonSkin);
        this.AddButtonListener('bg/layout/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/layout/skipBtn', this.onskip3BtnClick, this);
    }

    initData(data: { type: number; shop_id: number; texts: string[]; callBack?: string }) {
        util.Log(data);
        if (data.type === 1) {
            this.node.getChildByName('bg').getChildByName('tip1').getComponent(cc.Label).string = data.texts[0];
        }
        if (data.type === 2) {
            if (data.texts[0]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip2')
                    .getChildByName('tip2')
                    .getComponent(cc.Label).string = data.texts[0];
            }
            if (data.texts[1]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip2')
                    .getChildByName('num')
                    .getComponent(cc.Label).string = data.texts[1];
            }
            if (data.texts[2]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip3')
                    .getChildByName('gift')
                    .getComponent(cc.Label).string = `获得“${data.texts[2]}”`;
            }
            if (data.texts[3]) {
                this.node
                    .getChildByName('bg')
                    .getChildByName('tip4')
                    .getChildByName('num')
                    .getComponent(cc.Label).string = `${data.texts[3]} `;
            }
        }
        if (data.callBack) {
            this.callBack = data.callBack;
        }
        if (data.shop_id) {
            this.shop_id = data.shop_id;
            const coin = this.shopData?.[this.shop_id]?.['price'];
            const ImgHide = coin?.[0]?.['id'] === Items.Coin;
            this.getChildByUrl('bg/tip2/gold').active = ImgHide;
            this.getChildByUrl('bg/tip2/gem').active = !ImgHide;
            this.getChildByUrl('bg/tip4/gold').active = ImgHide;
            this.getChildByUrl('bg/tip4/gem').active = !ImgHide;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    onskip3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
        if (this.callBack) {
            this.emitUI(this.callBack, this.shop_id);
        }
    }
}
