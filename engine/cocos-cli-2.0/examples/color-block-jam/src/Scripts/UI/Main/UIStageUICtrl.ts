import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { UIControllerName, UIName } from '../../Constant';
import GameControl from '../../Manager/GameControl';

export default class UIStageUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIStage);

        this.AddButtonListener('bg/useBtn', this.clickMain, this);
    }

    clickMain() {
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        this.closeSelf();

        this.emitUI(UIControllerName.UIController_uiMain);

        GameControl.Instance.reset();
    }
}
