import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIName } from '../Config/UIName';

interface GeneratorUpgradeConfirmHost {
    showGeneratorUpgradeConfirmTarget(target: cc.Node): cc.Node | undefined;
}

/** Step 5 / Triggers 41 and 42 的弹窗确认阶段，不在此上报引导完成。 */
export default class GeneratorUpgradeConfirmGuide {
    private clone?: cc.Node;
    private source?: cc.Node;
    private confirming = false;

    constructor(private readonly host: GeneratorUpgradeConfirmHost) {}

    public show(): boolean {
        if (this.clone && cc.isValid(this.clone, true)) return true;
        const popup = UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade);
        const source = popup && cc.find('root/useBtn', popup);
        const button = source?.getComponent(cc.Button);
        if (!source?.activeInHierarchy || !button?.interactable) return false;
        const clone = this.host.showGeneratorUpgradeConfirmTarget(source);
        if (!clone) return false;
        this.clone = clone;
        this.source = source;
        clone.on('click', this.onConfirm, this);
        return true;
    }

    private onConfirm(): void {
        const popup = UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade);
        const source = popup && cc.find('root/useBtn', popup);
        if (this.confirming || source !== this.source || !source?.activeInHierarchy) return;
        const button = source.getComponent(cc.Button);
        if (!button?.interactable) return;
        this.confirming = true;
        source.emit('click', button);
    }

    public clear(): void {
        if (this.clone && cc.isValid(this.clone)) {
            this.clone.targetOff(this);
            this.clone.destroy();
        }
        this.clone = undefined;
        this.source = undefined;
        this.confirming = false;
    }
}
