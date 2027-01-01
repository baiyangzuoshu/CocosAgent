import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import type GameDataModel from '../../DataModel/GameDataModel';

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UICarnivalUICtrl extends UIComponent {
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    callBack?: string;
    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
    }

    initData(data: { callBack?: string }) {
        const { callBack } = data;
        this.callBack = callBack;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 关闭空投详情弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
            this.emitUI(UIEventName.UIGame_refreshEnterInfo);
            UIManager.Instance.DestroyUIView(UIName.UICarnivalDetail);
        });
    }

    /** 点击使用/领取按钮，满足当前档位积分时派发领取空投奖励事件。 */
    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
            this.emitUI(UIEventName.UIGame_refreshEnterInfo);
            UIManager.Instance.DestroyUIView(UIName.UICarnivalDetail);
        });
    }
}
