import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIName, UIEventName } from '../../Constant';

export default class UICommonUICtrl extends UIComponent {
    private fromData = '';
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/skipBtn', this.onskip3BtnClick, this);
    }

    initData(data: { type: number; texts: string[]; fromData: string }) {
        this.fromData = data['fromData'] || data.fromData;
        if (data.type === 1) {
            util.Log(data.texts[1]);
            this.node.getChildByName('bg').getChildByName('tip1').getComponent(cc.Label).string = data.texts[0] || '';
            this.node.getChildByName('bg').getChildByName('tip2').getComponent(cc.Label).string = data.texts[1] || '';
            this.node.getChildByName('bg').getChildByName('tip3').getComponent(cc.Label).string = data.texts[2] || '';
        }
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    onskip3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UICommon);
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.fromData === 'deleteRole') {
            this.emitUI(UIEventName.UISet_deleteRole);
        }
        if (this.fromData === 'inGame') {
            this.emitUI(UIEventName.UIGame_restart);
        }
        UIManager.Instance.DestroyUIView(UIName.UICommon);
    }
}
