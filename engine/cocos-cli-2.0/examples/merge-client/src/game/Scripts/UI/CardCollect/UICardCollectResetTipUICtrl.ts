import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import DataManager from '../../Manager/DataManager';
import type { CardCollectRestartSuccessData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import type { CardCollectResetMode } from './UICardCollectResetUICtrl';
import type { CardCollectResetSuccessData } from './UICardCollectResetSuccessUICtrl';

export interface CardCollectResetTipData {
    mode: CardCollectResetMode;
}

export default class UICardCollectResetTipUICtrl extends UIComponent {
    private mode: CardCollectResetMode = 'upgrade';
    private isClosing: boolean = false;
    private isRestarting: boolean = false;
    private model?: CardCollectDataModel;
    private season: number = 0;
    private restartSucceeded: boolean = false;
    private pendingCloseAction?: () => void;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.getChildByUrl('root').active = false;
        this.AddButtonListener('root/closeBtn', this.onClickClose, this);
        this.AddButtonListener('root/layout/exchangeBtn', this.onClickExchange, this);
        this.AddButtonListener('root/layout/continueBtn', this.onClickContinue, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionRestartSuccess, this.onRestartSuccess, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionRestartFailed, this.onRestartFailed, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.CardCollect.toString(),
            this.onActivityEnd,
            this,
        );
    }

    public initData(data: CardCollectResetTipData): void {
        if (this.isClosing || this.isRestarting) return;
        if (data.mode !== 'upgrade' && data.mode !== 'reset') {
            throw new Error('Card Collect reset tip mode is unavailable');
        }
        this.mode = data.mode;
        const model = DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
        this.model = model;
        this.season = model?.season ?? 0;
        const stars = model?.getDuplicateStarPointTotal() ?? 0;
        const action = data.mode === 'upgrade' ? '升级' : '重集';
        UIUtil.setRichTextString(
            this.getChildByUrl('root/tip'),
            `你还有${stars}颗卡牌星星未在星星小铺兑换，是否前往使用？\n<color=#E15F11>${action}后，普通卡牌将被清空</color>`,
        );
        UIUtil.setLabelString(this.getChildByUrl('root/layout/continueBtn/title'), `继续${action}`);
        this.playEnterAction(undefined, this.getChildByUrl('root'));
    }

    private onClickClose(): void {
        if (this.isClosing || this.isRestarting) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onClickExchange(): void {
        if (this.isClosing || this.isRestarting) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI((): void => {
            this.emitUI(UIControllerName.UIController_UICardCollectShop);
        });
    }

    private onClickContinue(): void {
        if (this.isClosing || this.isRestarting) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.isRestarting = true;
        this.updateButtons();
        const model = DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
        if (!model?.netCardCollectionRestart()) this.onRestartFailed();
    }

    private updateButtons(): void {
        for (const path of ['root/closeBtn', 'root/layout/exchangeBtn', 'root/layout/continueBtn']) {
            this.getChildByUrl(path).getComponent(cc.Button).interactable = !this.isRestarting && !this.isClosing;
        }
    }

    private onRestartSuccess(data: CardCollectRestartSuccessData): void {
        if (!this.isRestarting || this.isClosing) return;
        this.restartSucceeded = true;
        const reward = data.reward;
        this.closeUI((): void => {
            if (!reward) {
                this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
                return;
            }
            const successData: CardCollectResetSuccessData = { mode: this.mode, id: reward.id, num: reward.num };
            this.emitUI(UIControllerName.UIController_UICardCollectResetSuccess, successData);
        });
    }

    private onRestartFailed(): void {
        if (!this.isRestarting || this.isClosing) return;
        this.isRestarting = false;
        this.updateButtons();
    }

    private onKeyCodeBack(): void {
        if (this.isRestarting) return;
        if (UIUtil.canHandleKeyCodeBack(UIName.UICardCollectResetTip)) this.closeUI();
    }

    private onActivityEnd(): void {
        this.pendingCloseAction = undefined;
        this.restartSucceeded = false;
        this.closeUI();
    }

    private isSeasonCurrent(): boolean {
        return (
            !!this.model &&
            this.model === DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData) &&
            this.model.season === this.season &&
            this.model.isOpen()
        );
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) return;
        this.pendingCloseAction = onClosed;
        this.isClosing = true;
        this.updateButtons();
        this.playCloseScaleAction((): void => {
            const action = this.pendingCloseAction;
            this.pendingCloseAction = undefined;
            this.restartSucceeded = false;
            UIManager.Instance.DestroyUIView(UIName.UICardCollectResetTip);
            if (this.isSeasonCurrent()) action?.();
        }, this.getChildByUrl('root'));
    }

    protected onDestroy(): void {
        if (this.restartSucceeded && this.isSeasonCurrent()) this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
        this.restartSucceeded = false;
        this.pendingCloseAction = undefined;
        this.isClosing = true;
        cc.Tween.stopAllByTarget(this.getChildByUrl('root'));
        super.onDestroy();
    }
}
