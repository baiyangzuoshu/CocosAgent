import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { util } from '../../../FrameWork/Utils/util';
import { Items, SoundID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import type GameDataModel from '../../DataModel/GameDataModel';
import UIUtil from '../Util/UIUtil';
import UIPop from '../../../FrameWork/ui/UIPop';

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UIFiveStarDetailUICtrl extends UIPop {
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    onLoad() {
        super.onLoad();
        this.init(UIName.UIFiveStarDetail);

        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.UIGame_fiveTime, this._fiveTime, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
    }

    start() {
        this.initCommonTimeFx();
    }

    private initCommonTimeFx(): void {
        const commonTimePaths = ['bg/common_icon_time'];
        for (const path of commonTimePaths) {
            const node = this.getChildByUrl(path);
            UIUtil.add_FX_zhizhendonghua(node, 1);
        }
    }

    /** 浣熊订单：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _fiveTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const fiveStarTimerId = this.gameModel.playerManager.getItemTimerId(Items.FiveStar);
        timestampIds.slice().forEach((element: string) => {
            if (element === fiveStarTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('bg/time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([fiveStarTimerId]);

                    this.onskipBtnClick();
                }
            }
        });
    }

    /** 关闭空投详情弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    /** 点击使用/领取按钮，满足当前档位积分时派发领取空投奖励事件。 */
    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
