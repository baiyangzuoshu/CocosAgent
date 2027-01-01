import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    NetRequestCode,
    SDKState,
    ShareType,
    ShopType,
    SoundID,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import { type IConfigCar_Shop } from '../etc/config/ConfigCar_Shop';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';

export default class UISignRewardInfoUICtrl extends UIComponent {
    private showID = 0;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('closeBtn', this.onBtnClick, this);
        this.AddButtonListener('useBtn', this.onUseBtnClick, this);
        this.AddButtonListener('shareBtn', this.onshareBtnClick, this);
        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.getChildByUrl('shareBtn').active = false;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    onshareBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.Instance.sdkState = SDKState.Share;
        GameManager.Instance.report.shareOpen++;
        SDKAdapter.getInstance().HLDDZ_shareMessage(ShareType.Wealth, false, (data: number) => {
            GameManager.Instance.sdkState = SDKState.None;
            SoundManager.Instance.ResumeMusic();
            if (0 === data) {
                this.emitUI(UIControllerName.UIController_UIShareTip);
            }

            util.Log(data);
        });
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UISignRewardInfo);
    }

    onUseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        LoginRequest.requestStart(
            { msgId: NetRequestCode.Show, token: LoginRequest.token, param: { 'id': this.showID } },
            this._onShowSuccess.bind(this),
            this._onShowFailed.bind(this),
        );
    }

    _onShowSuccess(response: unknown) {
        const res: { id: number } = response as { id: number };
        PlayerManager.Instance.showPicture = res['id'];

        this.emitUI(UIEventName.UIShop_refreshUI);
        this.emitUI(UIEventName.UIMain_refreshOwnUI);

        UIManager.Instance.DestroyUIView(UIName.UISignRewardInfo);
    }

    _onShowFailed() {
        util.Log(1);
    }

    initData(data: IConfigCar_Shop) {
        this.showID = Number(data['id']);

        const name = this.getChildByUrl('bg/name');
        name.getComponent(cc.Label).string = data['name'] as string;

        const price = this.getChildByUrl('price');
        price.getComponent(cc.Label).string = `${data['price']}`;

        this.getChildByUrl('tip').getComponent(cc.Label).string = data['recommendation'];

        const room = this.getChildByUrl('room');
        const car = this.getChildByUrl('car');
        car.active = data['type'] === ShopType.Car;
        room.active = data['type'] === ShopType.Room;

        const carSprite = car.getComponent(cc.Sprite);
        const roomSprite = room.getComponent(cc.Sprite);

        if (data['type'] === ShopType.Car) {
            carSprite.spriteFrame = MapManager.Instance.getShopCarsAtlas(data['pic'] as string) as cc.SpriteFrame;
        } else {
            roomSprite.spriteFrame = MapManager.Instance.getShopHousesAtlas(data['pic'] as string) as cc.SpriteFrame;
        }
    }

    // update (dt) {}
}
