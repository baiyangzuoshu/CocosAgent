import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIEventName, UIName } from '../../Constant';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIStageRestartUICtrl extends UIPop {
    private readonly globalData = JsonManager.getInstance().getGlobalData();

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIStageRestart);
        this.setCasualStageTip();

        this.AddButtonListener('bg/sureBtn', this.onSureBtnClick, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseBtnClick, this);
    }

    private setCasualStageTip(): void {
        const unlockStage = Number(this.globalData[0]?.['unlock_other_mode_free_stage']);
        const currentStageID = PlayerManager.getInstance().getMapID();
        const showLess50 = Number.isFinite(unlockStage) && currentStageID <= unlockStage;
        const less50 = this.getChildByUrl('bg/less50');
        const cake = this.getChildByUrl('bg/cake_1');

        if (less50) less50.active = showLess50;
        if (cake) cake.active = !showLess50;
    }

    private onSureBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIGame_restart);
        this.closeSelf();
    }

    private onCloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }
}
