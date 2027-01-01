import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIName } from '../../Config/UIName';
import PlayerManager from '../../Manager/PlayerManager';

/** 倍速切换短提示：根据当前倍速展示对应提示节点，并在动画结束后自动关闭。 */
export default class UISpeedTipUICtrl extends UIComponent {
    /** 玩家基础数据，读取当前倍速 time。 */
    private playerManager = PlayerManager.getInstance();
    /** 兜底销毁倒计时，防止动画回调异常时提示残留。 */
    private time = 5;
    private closing = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction(() => {
            this.scheduleOnce(() => this.playCloseScaleAction(() => this.destroyTip()), 1.8);
        });
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }

    start() {
        // 预制体内按倍速值命名节点：1、2、4，当前倍速对应节点置为可见。
        const time = this.playerManager.time;
        this.getChildByUrl(`${time}`).active = true;
    }

    /** 兜底关闭逻辑：超过倒计时仍未销毁时主动关闭 UI。 */
    update(dt: number) {
        if (this.closing) return;
        this.time -= dt;
        if (this.time < 0) {
            this.destroyTip();
        }
    }

    private destroyTip(): void {
        if (this.closing) return;
        this.closing = true;
        this.unscheduleAllCallbacks();

        const manager = UIManager.Instance;
        if (manager && cc.isValid(manager, true) && manager.GetUIView(UIName.UISpeedTip) === this.node) {
            manager.DestroyUIView(UIName.UISpeedTip);
            return;
        }

        // repeto=true 可能使旧提示实例不再登记在 UIManager 的路径映射中。
        // 只销毁旧实例自身，避免误关新实例。
        if (cc.isValid(this.node, true)) this.node.destroy();
    }
}
