import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { LayerZIndex, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import SDKAdapter from '../../SDKAdapter';

export default class UINetReconnectUICtrl extends UIComponent {
    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.AddButtonListener('bg3/cancelBtn', this.onCancelBtnClick, this);
        this.AddButtonListener('bg3/confimBtn', this.onConfirmBtnClick, this);

        this.node.zIndex = LayerZIndex.NetReconnect;
        this.node.active = false;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    public setVisible(visible: boolean): void {
        const entering = visible && !this.node.active;
        this.node.active = visible;
        if (entering) {
            SoundManager.Instance.PlaySound(SoundID.openUI);
            this.playEnterAction();
        }
    }

    closeUI(callback?: () => void) {
        this.playCloseScaleAction(() => {
            callback?.();
        });
    }

    onCancelBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI(() => {
            SDKAdapter.getInstance().HLDDZ_backTo();
        });
    }

    onConfirmBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI(() => {
            this.emitUI(UIEventName.NetReconnect_Continue);
        });
    }
}
