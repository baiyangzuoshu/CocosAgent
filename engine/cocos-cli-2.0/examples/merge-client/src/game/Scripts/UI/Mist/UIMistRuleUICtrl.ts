import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { getMistPopupUIName } from './MistUIRoute';
import { UIEventName } from '../../Config/UIEventName';

export default class UIMistRuleUICtrl extends UIPop {
    private animation!: cc.Node;

    private animationChildrenNum = 0;
    onLoad() {
        super.onLoad();
        this.init(getMistPopupUIName(UIName.UIMistRule, this.node));
    }

    start() {
        this.AddButtonListener('closeNode', this.OnKeyCodeBackPop, this);
        this.animation = this.getChildByUrl('bg');
        this.schedule(this.animationFun, 0.35);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    animationFun() {
        if (this.animationChildrenNum >= this.animation.children.length) {
            this.unschedule(this.animationFun);
            return;
        }
        this.animationChildrenNum++;
        const thisNode = this.animation.getChildByName(`${this.animationChildrenNum}`);
        thisNode.active = true;
        cc.tween(thisNode).to(0.1, { scale: 0.9 }).to(0.1, { scale: 1.2 }).to(0.2, { scale: 1 }).start();
    }
    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
