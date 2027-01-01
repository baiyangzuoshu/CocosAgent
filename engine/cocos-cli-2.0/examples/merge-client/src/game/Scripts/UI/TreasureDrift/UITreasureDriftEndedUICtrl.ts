import { UIManager } from '../../../FrameWork/manager/UIManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { LayerZIndex, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import { TreasureDriftEndReason } from '../../DataModel/TreasureDriftTypes';
import type { TreasureDriftEndedData } from '../../DataModel/TreasureDriftTypes';
import type TreasureDriftDataModel from '../../DataModel/TreasureDriftDataModel';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';

/** 按传入原因展示结果；确认时仅记录同一期真实活动的结束提示。 */
export default class UITreasureDriftEndedUICtrl extends UIComponent {
    private model?: TreasureDriftDataModel;
    private season = 0;
    private reason!: TreasureDriftEndReason;
    private previousSeason = false;
    private entered = false;
    private closing = false;
    private resultSoundPlayed = false;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI(1334);
        this.node.zIndex = LayerZIndex.Popup;
        this.AddButtonListener('root/receiveBtn', this.onCloseClick, this);
        this.AddButtonListener('root/closeBtn', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
    }

    public initData(data: TreasureDriftEndedData): void {
        this.model = DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData);
        this.season = data.season ?? this.model?.season ?? 0;
        this.reason = data.reason;
        this.previousSeason = data.previousSeason === true;
        const completed = data.reason === TreasureDriftEndReason.Completed;
        this.getChildByUrl('root/bg2').active = completed;
        this.getChildByUrl('root/bg3').active = !completed;
        this.getChildByUrl('root/completedLabel').active = completed;
        this.getChildByUrl('root/expiredLabel').active = !completed;
        this.playEnterAction((): void => {
            if (this.closing || !cc.isValid(this, true) || !cc.isValid(this.node, true)) return;
            this.entered = true;
            // 与礼物叠叠一致，成功提示避开前一段领奖飞行音的尾声。
            if (completed) this.scheduleOnce(this.playResultSound, 0.2);
            else this.playResultSound();
        }, this.getChildByUrl('root'));
    }

    private playResultSound(): void {
        if (
            this.resultSoundPlayed ||
            !this.entered ||
            this.closing ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !this.node.activeInHierarchy ||
            !UIUtil.isTopUIView(UIName.UITreasureDriftEnded)
        )
            return;
        const model = this.model;
        if (
            model &&
            (model.season !== this.season ||
                model !== DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData))
        )
            return;
        this.resultSoundPlayed = true;
        SoundManager.Instance.PlaySound(
            this.reason === TreasureDriftEndReason.Completed ? SoundID.matchLuckyShort : SoundID.giftStackFinishTimeout,
        );
    }

    private onKeyCodeBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UITreasureDriftEnded)) this.close();
    }

    private onCloseClick(): void {
        this.close(true);
    }

    private close(playClickSound: boolean = false): void {
        if (!this.entered || this.closing || !UIUtil.isTopUIView(UIName.UITreasureDriftEnded)) return;
        if (playClickSound) SoundManager.Instance.PlaySound(SoundID.point);
        this.closing = true;
        this.unschedule(this.playResultSound);
        const model = this.model;
        const previousSeason = this.previousSeason;
        const manager = UIManager.Instance;
        manager.batchPopups((): void => {
            let acknowledged = false;
            if (
                model &&
                model.season === this.season &&
                model === DataManager.getInstance()?.getModel<TreasureDriftDataModel>(ModelName.TreasureDriftData)
            ) {
                acknowledged = model.acknowledgeEnd(this.reason, previousSeason);
            }
            manager.DestroyUIView(UIName.UITreasureDriftEnded);
            if (acknowledged && previousSeason && !model?.isOpen()) {
                this.emitUI(UIEventName.UIActivity_checkShowEndFlowPopups);
            }
        });
    }

    protected onDestroy(): void {
        this.unschedule(this.playResultSound);
        const content = this.getChildByUrl('root');
        if (cc.isValid(content, true)) cc.Tween.stopAllByTarget(content);
        this.model = undefined;
        this.closing = true;
        super.onDestroy();
    }
}
