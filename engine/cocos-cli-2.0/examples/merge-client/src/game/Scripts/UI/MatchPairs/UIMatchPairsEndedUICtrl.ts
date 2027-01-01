import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { Items, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type { CommonRewardFlyData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsEndedUICtrl extends UIComponent {
    private numLabel!: cc.Label;
    private num: number = 0;
    private callBack!: string;
    private powerNode!: cc.Node;
    private convertLabel!: cc.Label;
    private endLabel!: cc.Label;
    private isClosing = false;
    private isCloseFinished = false;

    private descBg!: cc.Node;

    private _isDataReady = false;
    private _isViewReady = false;
    private _isPlayEnterAction = false;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.numLabel = this.getChildByUrl('root/powerNode/num').getComponent(cc.Label) as cc.Label;
        this.powerNode = this.getChildByUrl('root/powerNode');
        this.convertLabel = this.getChildByUrl('root/convertLabel').getComponent(cc.Label) as cc.Label;
        this.endLabel = this.getChildByUrl('root/endLabel').getComponent(cc.Label) as cc.Label;
        this.descBg = this.getChildByUrl('root/descBg');

        this.AddButtonListener('root/receiveBtn', this.onClickReceiveBtn, this);
        this.AddButtonListener('root/closeBtn', this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_endConvertRewardFinished, this.finishClose, this);

        this._isViewReady = true;
        this.refreshUI();
    }

    initData(data: { num?: number; callBack?: string }) {
        this.num = data.num ?? 0;
        this.callBack = data.callBack ?? '';

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI() {
        if (!this._isDataReady || !this._isViewReady) {
            return;
        }

        if (!this._isPlayEnterAction) {
            this._isPlayEnterAction = true;
            this.playEnterAction();
        }

        this.updateUI();
    }

    private updateUI() {
        this.updateNum(this.num);

        if (this.num <= 0) {
            const pos = this.endLabel.node.position;
            this.endLabel.node.position = new cc.Vec3(pos.x, this.descBg.y, pos.z);
        }
        this.powerNode.active = this.num > 0;
        this.convertLabel.node.active = this.num > 0;
    }

    private updateNum(num: number) {
        this.numLabel.string = num.toString();
    }

    private onClickReceiveBtn(_btn: cc.Button) {
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsEnded)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(_btn?: cc.Button) {
        this.closeUI();
    }

    private closeUI() {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        const flyData = this.getRewardFlyData();
        this.playCloseScaleAction(() => {
            if (!cc.isValid(this, true) || !cc.isValid(this.node, true)) {
                return;
            }
            if (flyData.items.length === 0) {
                this.finishClose();
                return;
            }

            // 隐藏后保留当前弹窗的队列占位，等体力飞行结束再放行补领奖励。
            this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
                'flyData': flyData,
                'callBack': UIEventName.UIMatchPairs_endConvertRewardFinished,
            });
        });
    }

    private getRewardFlyData(): CommonRewardFlyData {
        if (!(this.num > 0)) {
            return { items: [] };
        }

        const icon = this.getChildByUrl('root/powerNode/icon');
        const source = icon && cc.isValid(icon, true) ? icon : this.node;
        const worldPos = source.convertToWorldSpaceAR(cc.v2(0, 0));
        const size = source.getContentSize();
        const widthPoint = source.convertToWorldSpaceAR(cc.v2(size.width, 0));
        const heightPoint = source.convertToWorldSpaceAR(cc.v2(0, size.height));
        return {
            items: [
                {
                    id: Items.Power,
                    num: this.num,
                    worldPos,
                    size:
                        source === icon
                            ? cc.size(widthPoint.sub(worldPos).mag(), heightPoint.sub(worldPos).mag())
                            : undefined,
                },
            ],
        };
    }

    private finishClose() {
        if (!this.isClosing || this.isCloseFinished || !cc.isValid(this, true) || !cc.isValid(this.node, true)) {
            return;
        }

        this.isCloseFinished = true;
        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsEnded);
        if (this.callBack) {
            this.emitUI(this.callBack);
        }
    }
}
