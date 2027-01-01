import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsBuyTipUICtrl extends UIComponent {
    private text1!: cc.Label;
    private text2!: cc.Label;
    private text3!: cc.Label;

    private texts: string[] = [];
    private callBack: string = '';
    private isClosing = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.AddButtonListener('root/layout/useBtn', this.onClickUseBtn, this);
        this.AddButtonListener('root/layout/skipBtn', this.onClickSkipBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);

        this.text1 = this.getChildByUrl('root/desc/text1').getComponent(cc.Label);
        this.text2 = this.getChildByUrl('root/desc/text2').getComponent(cc.Label);
        this.text3 = this.getChildByUrl('root/desc/text3').getComponent(cc.Label);
        this.playEnterAction();
    }

    private onActivityEnd() {
        this.closeUI();
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(data?: { texts: string[]; callBack?: string }) {
        this.texts = data?.texts ?? [];
        this.callBack = data?.callBack || '';
        this.refreshView();
    }

    private refreshView() {
        this.text1.string = this.texts[0] || '';
        this.text2.string = this.texts[1] || '';
        this.text3.string = this.texts[2] || '';
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsBuyTip)) {
            return;
        }
        this.onClickSkipBtn();
    }

    private onClickSkipBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI();
    }

    private onClickUseBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
        });
    }

    private closeUI(onClosed?: () => void) {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIMatchPairsBuyTip);
            onClosed?.();
        });
    }
}
