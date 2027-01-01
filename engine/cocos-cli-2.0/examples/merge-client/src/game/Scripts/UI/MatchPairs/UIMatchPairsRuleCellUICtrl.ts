import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import type { TBLotteryRule } from '../../Config/JsonTypes';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsRuleCellUICtrl extends UIComponent {
    private ruleIcon!: cc.Sprite;
    private nameNode!: cc.Node;
    private descNode!: cc.Node;
    private numNode!: cc.Node;

    onLoad() {
        super.onLoad();

        this.ruleIcon = this.getChildByUrl('ruleIcon').getComponent(cc.Sprite);
        this.nameNode = this.getChildByUrl('name');
        this.descNode = this.getChildByUrl('desc');
        this.numNode = this.getChildByUrl('num');
    }

    initData(data: TBLotteryRule) {
        this.updateRuleIcon(data.id);
        this.updateName(data.name);
        this.updateDesc(data.desc);
        this.updateNum(data.rule);
    }

    private updateRuleIcon(id: number): void {
        if (!this.ruleIcon) {
            return;
        }

        const sourceNode = this.getChildByUrl(`texture/hdgz1_icon_iteam0${id}`);
        if (!sourceNode) {
            return;
        }

        const spriteFrame = sourceNode.getComponent(cc.Sprite)?.spriteFrame;
        if (spriteFrame) {
            this.ruleIcon.spriteFrame = spriteFrame;
        }
    }

    private updateName(name: string): void {
        if (this.nameNode) {
            UIUtil.setLabelString(this.nameNode, name);
        }
    }

    private updateDesc(desc: string): void {
        if (this.descNode) {
            UIUtil.setLabelString(this.descNode, desc);
        }
    }

    private updateNum(num: number): void {
        UIUtil.setLabelString(this.numNode, `+${num.toString()}`);
    }
}
