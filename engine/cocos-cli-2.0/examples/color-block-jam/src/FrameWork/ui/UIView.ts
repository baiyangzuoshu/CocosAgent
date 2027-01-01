import { UIComponent } from './UIComponent';
import { UIManager } from '../manager/UIManager';
import { util } from '../Utils/util';
//界面基类
export default class UIView extends UIComponent {
    private isShown = false;
    protected realHeight = 0;
    onLoad(): void {
        super.onLoad();
    }

    protected onEnable(): void {
        this.showSelf();
    }

    protected onDisable(): void {
        this.hideSelf();
    }

    protected onDestroy(): void {
        this.hideSelf();
        super.onDestroy();
    }

    protected onShow(): void {
        // Extension hook for subclasses.
    }

    protected onHide(): void {
        // Extension hook for subclasses.
    }

    public closeSelf(uiName: string): void {
        if (!uiName) {
            console.error('[UIView] closeSelf uiName is empty');
            return;
        }

        if (!UIManager.Instance) {
            if (cc.isValid(this.node)) {
                this.node.destroy();
            }
            return;
        }

        const view = UIManager.Instance.GetUIView(uiName);
        if (!view || !view.isValid) {
            console.error('[UIView] closeSelf cannot find view:', uiName);
            return;
        }

        UIManager.Instance.DestroyUIView(uiName);
    }

    private showSelf(): void {
        if (this.isShown) {
            return;
        }
        this.isShown = true;
        this.onShow();
    }

    private hideSelf(): void {
        if (!this.isShown) {
            return;
        }
        this.isShown = false;
        this.onHide();
    }

    adaptUI(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        this.realHeight = util.clamp(realSize.height, designHeight, designHeight * 2);
        console.warn('curDesign', curDesign.width, curDesign.height);
        console.warn('frameSize', frameSize.width, frameSize.height);
        console.warn('realSize', realSize.width, realSize.height);
        console.warn('this.realHeight', this.realHeight, designHeight);
        if (realSize.height < designHeight) {
            this.realHeight = util.clamp(realSize.height, 1334, 1334 * 2);
        }

        const area = cc.v2(60, 60);
        const diffY = this.realHeight / 2 - designHeight / 2 - area.y;
        console.warn('diffY', diffY);

        if (this.getChildByUrl('top')) this.getChildByUrl('top').setPosition(0, diffY);
        if (this.getChildByUrl('topLeft')) this.getChildByUrl('topLeft').setPosition(0, diffY);
        if (this.getChildByUrl('topRight')) this.getChildByUrl('topRight').setPosition(0, diffY);
        if (this.getChildByUrl('bottom')) this.getChildByUrl('bottom').setPosition(0, -diffY);
    }
}
