import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import UIUtil from '../Util/UIUtil';

export default class UIRealPersonPkFailUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private callBack: string = '';

    private titleLabel!: cc.Label;
    private isClosing = false;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.bindNodes();
        this.bindEvents();

        this.updateUI();
        this.playEnterAction();
    }

    public async initData(data: { callBack?: string }) {
        this.callBack = data?.callBack ?? '';
    }

    private bindNodes(): void {
        this.titleLabel = this.getChildByUrl('root/textNode/title').getComponent(cc.Label) as cc.Label;
    }

    private bindEvents(): void {
        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/startBtn', this.onClickStart, this);
        this.AddButtonListener('root/laterBtn', this.onClickLater, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.model.activityId.toString(),
            this.onActivityEnd,
            this,
        );
    }

    private updateUI(): void {
        this.updateTitle();
    }

    private onActivityEnd(_activityId: number): void {
        this.closeUI();
    }

    private updateTitle(): void {
        if (!this.titleLabel || !cc.isValid(this.titleLabel)) {
            return;
        }

        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBPvpData(this.model.currentRound);
        if (cfg) {
            this.titleLabel.string = cfg.round;
        }
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIRealPersonPkFail)) {
            return;
        }
        this.onClickClose();
    }

    private onClickClose(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickStart(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI(() => {
            this.model.netRealStart();
        });
    }

    private onClickLater(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIRealPersonPkFail);
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
            onClosed?.();
        });
    }
}
