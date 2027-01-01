import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIControllerName, UIName } from '../../Constant';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';

export default class UIDataExceptionUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UICommon);

        this.getChildByUrl('bg/tip1').getComponent(cc.Label).string = '数据异常，';
        this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = '请联系客服!';
        this.getChildByUrl('bg/tip3').active = false;
        this.getChildByUrl('bg/useBtn/New Node').getComponent(cc.Label).string = '返回主界面';
        this.getChildByUrl('bg/skipBtn').active = false;
        this.AddButtonListener('bg/useBtn', this.onReturnMainClick, this);
    }

    showNetworkError() {
        this.getChildByUrl('bg/tip1').getComponent(cc.Label).string = '网络异常，';
        this.getChildByUrl('bg/tip2').getComponent(cc.Label).string = '请重新进入关卡!';
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    private onReturnMainClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        GameControl.Instance.reset();
        GameManager.getInstance().isWin = false;
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        UIManager.Instance.DestroyUIView(UIName.UIWin);
        UIManager.Instance.DestroyUIView(UIName.UIStageWin);
        this.closeSelf(UIControllerName.UIController_uiMain);
    }
}
