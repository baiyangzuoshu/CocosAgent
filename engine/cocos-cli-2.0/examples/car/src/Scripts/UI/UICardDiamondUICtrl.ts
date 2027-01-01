import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { DiamondSkipAD, SDKState, SoundID, UIName } from '../Constant';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SDKAdapter from '../SDKAdapter';

export default class UICardDiamondUICtrl extends UIComponent {
    private diamond = 0;
    private shopID = 0;
    private btnAwait = 0;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg3/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg3/skipBtn', this.onskip3BtnClick, this);
        this.AddButtonListener('bg3/closeBtn', this.onskip3BtnClick, this);

        this.getChildByUrl('bg3/tip2/4/num').getComponent(cc.Label).string =
            `${DiamondSkipAD - PlayerManager.Instance.HLDDZ_user.diamondCount}`;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    initData(consumeDiamond: number, id: number) {
        this.diamond = consumeDiamond;
        this.shopID = id;

        const diff = consumeDiamond - PlayerManager.Instance.HLDDZ_user.diamondCount;

        this.getChildByUrl('bg3/tip2/4/num').getComponent(cc.Label).string = `${diff}`;
        this.getChildByUrl('bg3/tip2/4/num2').getComponent(cc.Label).string = `${diff}`;
    }

    onskip3BtnClick() {
        if (this.btnAwait > 0) return;

        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UICardDiamond);
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        GameManager.Instance.sdkState = SDKState.Pay;
        GameManager.Instance.diamondCount = PlayerManager.Instance.HLDDZ_user.diamondCount;

        this.btnAwait = 5;
        SDKAdapter.getInstance().HLDDZ_buyDiamondByShopID(this.shopID, (data: number) => {
            GameManager.Instance.sdkState = SDKState.None;
            if (1 === data) {
                GameManager.Instance.startQuery(this.diamond);
            }

            UIManager.Instance.DestroyUIView(UIName.UICardDiamond);
        });
    }

    update(dt: number): void {
        this.btnAwait -= dt;
    }
}
