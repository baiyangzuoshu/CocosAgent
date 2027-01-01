import UIPop from '../../../FrameWork/ui/UIPop';
import { UIName } from '../../Config/UIName';

export default class UICommonNewUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonNew);
    }

    public playJumpAnimation(delay: number): void {
        const newNode = this.getChildByUrl('new');
        if (!newNode) {
            return;
        }

        cc.tween(newNode)
            .call(() => {
                newNode.scale = 1;
            })
            .delay(delay)
            .to(0.2, { scaleX: 0.8, scaleY: 1.2 })
            .to(0.2, { scaleX: 1.1, scaleY: 0.7 })
            .to(0.2, { scaleX: 1, scaleY: 1 })
            .start();
    }

    protected onDestroy(): void {
        super.onDestroy();
    }
}
