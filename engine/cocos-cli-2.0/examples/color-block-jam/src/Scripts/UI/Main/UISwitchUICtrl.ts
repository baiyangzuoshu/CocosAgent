import UIPop from '../../../FrameWork/ui/UIPop';
import { ModelEvent, ModelName, UIName } from '../../Constant';
import type GameData from '../../DataModel/GameData';
import DataManager from '../../Manager/DataManager';

/**
 * 模式切换确认弹窗：
 * - 由 UIMainUICtrl 点击 stageBtn/battleBtn 时通过 UIController_UISwitch 事件打开；
 * - 确认后切换 PlayerManager.type 为对应 GameType，并派发 UIMain_switchGameType 刷新主界面。
 */
export default class UISwitchUICtrl extends UIPop {
    private targetType = 0; //目标 GameType

    onLoad() {
        super.onLoad();
        this.init(UIName.UISwitch);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/cancleBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/useBtn', this.onUseClick, this);
        this.addUIEventListener(ModelEvent.StageModeSuccess, this.onCloseClick, this);
    }

    initData(type: number) {
        this.targetType = type;
    }

    private onCloseClick() {
        this.closeSelf();
    }

    private onUseClick() {
        const gameData = DataManager.getInstance().getModel<GameData>(ModelName.GameData);
        if (!gameData) return;
        gameData.netStageMode(this.targetType);
    }
}
