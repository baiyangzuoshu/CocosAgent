import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ModelLevel, UIControllerName, UIEventName } from '../Constant';
import GameManager from '../Manager/GameManager';
import JsonManager from '../Manager/JsonManager';
import PlayerManager from '../Manager/PlayerManager';
import SDKAdapter from '../SDKAdapter';

export default class GameRefresh extends UIComponent {
    private TbGlobal = JsonManager.getInstance().getGlobalData(); //全局表
    onLoad(): void {
        super.onLoad();

        this.addUIEventListener(UIEventName.UIGame_AmazingTip, this.UIGame_AmazingTip, this);
    }

    UIGame_AmazingTip() {
        if (
            1 <= GameManager.getInstance().last_lose &&
            PlayerManager.getInstance().getMapID() >= ModelLevel.OutRocket
        ) {
            if (GameManager.getInstance().outClockCount > 0 || GameManager.getInstance().outRocketCount > 0) {
                //进入关卡界面时，如果玩家没有使用任何局前道具，则弹窗
                return;
            }
            //
            if (SDKAdapter.getInstance().isAppGame()) {
                this.emitUI(UIControllerName.UIController_UIGameAmazingTip, 1);
            } else if (SDKAdapter.getInstance().isWebGame()) {
                const adNum = PlayerManager.getInstance().ad;
                const queryViewableAdCount = GameManager.getInstance().canAd;
                if (adNum <= this.TbGlobal[0]['ad_max'] && queryViewableAdCount !== 0) {
                    this.emitUI(UIControllerName.UIController_UIGameAmazingTip, 2);
                }
            } else {
                const adNum = PlayerManager.getInstance().ad;
                const queryViewableAdCount = GameManager.getInstance().canAd;
                if (adNum <= this.TbGlobal[0]['ad_max'] && queryViewableAdCount !== 0) {
                    this.emitUI(UIControllerName.UIController_UIGameAmazingTip, 2);
                }
            }
        }
    }
}
