import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import SDKAdapter from '../../SDKAdapter';
import UIUtil from '../Util/UIUtil';

type NetKickedUIData = {
    text?: string;
};

export default class UINetKickedUICtrl extends UIComponent {
    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.AddButtonListener('bg3/confimBtn', this.onConfirmBtnClick, this);

        this.playEnterAction();
    }

    initData(data?: NetKickedUIData): void {
        this.node.zIndex = LayerZIndex.Max;
        if (data?.text) {
            this.setTipText(data.text);
        }
    }

    private setTipText(text: string): void {
        const tipNode = this.getChildByUrl('bg3/tip');
        if (!tipNode) {
            return;
        }

        UIUtil.setLabelString(tipNode, text);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    closeUI(callback?: () => void) {
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UINetKicked);
            callback?.();
        });
    }

    onConfirmBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI(() => {
            SDKAdapter.getInstance().HLDDZ_backTo();
        });
    }
}
