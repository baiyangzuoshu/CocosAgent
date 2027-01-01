import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIName } from '../../Constant';

/**
 * costdiamond 扣钻请求遮罩：
 * - 由 UIController 监听 UIController_UINetMaskShow/Hide 事件负责加载与销毁；
 * - 本组件兜底：显示满 10 秒后自动销毁，防止回调异常导致遮罩常驻。
 */
export default class UINetMaskCtrl extends UIComponent {
    onLoad() {
        super.onLoad();
        // star 自动旋转
        const star = this.getChildByUrl('star');
        if (star) {
            cc.tween(star)
                .repeatForever(cc.tween().by(1, { angle: -180 }).by(1, { angle: -180 }))
                .start();
        }
        // 10 秒兜底自动销毁
        this.scheduleOnce(() => {
            UIManager.Instance.DestroyUIView(UIName.UINetMask);
        }, 10);
    }
}
