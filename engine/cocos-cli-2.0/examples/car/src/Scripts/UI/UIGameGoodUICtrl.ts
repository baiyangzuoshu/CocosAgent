import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { SoundID, UIEventName, UIName } from '../Constant';
import { ConfigCar_Collection, type IConfigCar_Collection } from '../etc/config/ConfigCar_Collection';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';

export default class UIGameGoodUICtrl extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.loadIcon();
        this.AddButtonListener(
            'bg/closeBtn',
            () => {
                SoundManager.Instance.PlaySound(SoundID.point);

                UIManager.Instance.DestroyUIView(UIName.UIGameGood);
            },
            this,
        );

        this.addUIEventListener(UIEventName.UIGameGood_loadIcon, this.loadIcon, this);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    async loadIcon() {
        const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(
            `${PlayerManager.Instance.getMapID()}`,
        )) as IConfigCar_Map;

        const mapIcon = (await ConfigCar_Collection.getConfigByID(`${jsonData.icon}`)) as IConfigCar_Collection;

        this.getChildByUrl('bg/tip').getComponent(cc.Label).string = mapIcon['recommendation'];
        this.getChildByUrl('bg/name').getComponent(cc.Label).string = mapIcon['name'];

        const iconSprite = this.getChildByUrl('bg/icon').getComponent(cc.Sprite);
        iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(`veg_${jsonData['icon']}`) as cc.SpriteFrame;
    }

    // update (dt) {}
}
