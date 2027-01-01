import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';

export type AirFinishTextType = 1 | 2;

type UIAirFinishData = {
    textType?: AirFinishTextType;
    showText2?: boolean;
};

export default class UIAirFinishUICtrl extends UIPop {
    private textType: AirFinishTextType = 1;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.refreshText();
        this.init(UIName.UIAirFinish);
        this.AddButtonListener('bg/layout/useBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/btn_close', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onCloseClick, this);
    }

    initData(data?: UIAirFinishData) {
        this.textType = data?.showText2 || data?.textType === 2 ? 2 : 1;
        this.refreshText();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private refreshText() {
        const text1 = this.getChildByUrl('bg/text1');
        const text2 = this.getChildByUrl('bg/text2');

        if (text1 && cc.isValid(text1)) {
            text1.active = this.textType === 1;
        }
        if (text2 && cc.isValid(text2)) {
            text2.active = this.textType === 2;
        }
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
