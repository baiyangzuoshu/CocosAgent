import UIPop from '../../../FrameWork/ui/UIPop';
import { HintType } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { type CommonHintData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export default class UICommonHintUICtrl extends UIPop {
    private hintData: CommonHintData = {
        type: HintType.Sprite,
        num: 0,
        isJump: true,
    };

    private _isViewReady = false;
    private _isDataReady = false;

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonHint);

        this._isViewReady = true;
        this.refreshUI();
    }

    public initData(data: CommonHintData): void {
        if (data) {
            this.hintData = data;
        }

        this._isDataReady = true;
        this.refreshUI();
    }

    public updateNumber(num: number): void {
        this.hintData.num = num;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this._isDataReady || !this._isViewReady) {
            return;
        }

        this.updateHint(this.hintData);
    }

    private updateHint(data: CommonHintData): void {
        this.hideAllHintType();

        const hintNode = this.getChildByUrl(`hint_${data.type}`);
        if (!hintNode) {
            return;
        }

        UIUtil.stopRedJumpAnimation(hintNode);

        const visible = data.num > 0;
        hintNode.active = visible;
        if (!visible) {
            return;
        }

        const numNode = hintNode.getChildByName('num');
        if (numNode) {
            UIUtil.setLabelString(numNode, data.num.toString());
        }

        if (data.isJump) {
            UIUtil.playRedJumpAnimation(hintNode, 1);
        }
    }

    private hideAllHintType(): void {
        for (const hintNode of this.node.children) {
            if (hintNode.name.indexOf('hint_') !== 0) {
                continue;
            }

            UIUtil.stopRedJumpAnimation(hintNode);
            hintNode.active = false;
        }
    }

    protected onDestroy(): void {
        this.hideAllHintType();
        super.onDestroy();
    }
}
