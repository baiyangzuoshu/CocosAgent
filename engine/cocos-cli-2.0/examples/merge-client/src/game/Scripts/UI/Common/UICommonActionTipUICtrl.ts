import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { LayerZIndex, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import UIUtil from '../Util/UIUtil';

export interface UICommonActionTipData {
    title?: string;
    text: string;
    confirmText?: string;
    confirmCallBack?: string;
    confirmCallBackData?: unknown;
    showCancelButton?: boolean;
    cancelText?: string;
    cancelCallBack?: string;
    cancelCallBackData?: unknown;
    dismissEvent?: string;
}

export default class UICommonActionTipUICtrl extends UIPop {
    private data: UICommonActionTipData = { text: '' };
    private confirmButtonOriginalX = 0;
    private confirmButtonOriginalY = 0;
    private cancelButtonOriginalX = 0;

    onLoad(): void {
        super.onLoad();
        this.node.zIndex = LayerZIndex.Max;
        this.init(UIName.UICommonActionTip);
        const confirmButton = this.getChildByUrl('root/confirmBtn');
        const cancelButton = this.getChildByUrl('root/cancelBtn');
        this.confirmButtonOriginalX = confirmButton.x;
        this.confirmButtonOriginalY = confirmButton.y;
        this.cancelButtonOriginalX = cancelButton.x;
        this.AddButtonListener('root/confirmBtn', this.onConfirm, this);
        this.AddButtonListener('root/cancelBtn', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
    }

    public initData(data: UICommonActionTipData): void {
        this.updateDismissEvent(data.dismissEvent ?? '');
        this.data = data;
        UIUtil.setLabelString(this.getChildByUrl('root/title/title'), data.title ?? '提示');
        UIUtil.setLabelString(this.getChildByUrl('root/tip'), data.text);
        UIUtil.setLabelString(this.getChildByUrl('root/confirmBtn/title'), data.confirmText ?? '确 定');
        UIUtil.setLabelString(this.getChildByUrl('root/cancelBtn/title'), data.cancelText ?? '取消');
        const showCancelButton = data.showCancelButton !== false;
        this.getChildByUrl('root/cancelBtn').active = showCancelButton;
        const confirmX = showCancelButton
            ? this.confirmButtonOriginalX
            : (this.confirmButtonOriginalX + this.cancelButtonOriginalX) / 2;
        this.getChildByUrl('root/confirmBtn').setPosition(confirmX, this.confirmButtonOriginalY);
    }

    private updateDismissEvent(eventName: string): void {
        const oldEventName = this.data.dismissEvent ?? '';
        if (oldEventName) {
            this.removeUIEventListener(oldEventName, this.onDismiss, this);
        }

        if (eventName) {
            this.addUIEventListener(eventName, this.onDismiss, this);
        }
    }

    private onConfirm(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf(this.data.confirmCallBack ?? '', this.data.confirmCallBackData);
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICommonActionTip)) {
            return;
        }
        if (this.getChildByUrl('root/cancelBtn').active) {
            this.OnKeyCodeBackPop();
        } else {
            this.onConfirm();
        }
    }

    OnKeyCodeBackPop(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf(this.data.cancelCallBack ?? '', this.data.cancelCallBackData);
    }

    private onDismiss(): void {
        this.closeSelf();
    }

    protected getPopActionNode(): cc.Node {
        return this.getChildByUrl('root');
    }
}
