import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type ActivityDataModel from '../../DataModel/ActivityDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import { type activityItemData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export default class UIGiftMistUICtrl extends UIPop {
    private isEnteringMist = false;
    private activityId: number = ActivityType.MistBoard;

    onLoad() {
        super.onLoad();
        const mist2 = UIManager.Instance.GetUIView(UIName.UIGiftMist2) === this.node;
        this.init(mist2 ? UIName.UIGiftMist2 : UIName.UIGiftMist);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/btn_ok', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/btn_skip', this.skipBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.initCommonTimeFx();
    }

    public initData(activityId: number): void {
        this.activityId = activityId;
        const activityModel = DataManager.getInstance().getModel(ModelName.ActivityData) as ActivityDataModel;
        const saleBubbleTime: activityItemData = activityModel.getActivityDataMap(
            this.activityId,
        ) as activityItemData;
        if (!saleBubbleTime) return;

        const diffTime = PlayerManager.getInstance().getDiffTime();
        const currentTime = Date.now() / 1000 + diffTime;
        const start_time = saleBubbleTime['start_time'];
        const end_time = saleBubbleTime['end_time'];

        if (start_time > currentTime) {
            const time = start_time - currentTime;
            this.getChildByUrl('bg/zk_ppdfj_04/time').getComponent(cc.Label).string = MathUtil.formatCountdown(time);

            this.getChildByUrl('bg/skip').active = false;
            this.getChildByUrl('bg/btn_skip').active = false;
            this.getChildByUrl('bg/btn_ok').active = true;
            this.getChildByUrl('bg/zk_ppdfj_04').active = true;
        } else if (currentTime < end_time) {
            this.getChildByUrl('bg/skip').active = true;
            this.getChildByUrl('bg/btn_skip').active = true;
            this.getChildByUrl('bg/btn_ok').active = false;
            this.getChildByUrl('bg/zk_ppdfj_04').active = false;
        }
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/zk_ppdfj_04/wjtl_bg_02'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1.2);
        }
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    skipBtnEvent() {
        if (this.isEnteringMist) {
            return;
        }
        this.isEnteringMist = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(
            this.activityId === ActivityType.MistBoard2
                ? UIControllerName.UIController_uiGameMist2
                : UIControllerName.UIController_uiGameMist,
        );
        this.closeSelf();
    }
}
