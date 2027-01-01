import { UIComponent } from '../../../FrameWork/ui/UIComponent';

/** 多张图片共用 glow 父节点的旋转；控制器使用时动态挂载。 */
export default class UITreasureDriftGlowUICtrl extends UIComponent {
    private static readonly rotationDuration = 8;
    private style: 'blue' | 'gold' = 'blue';
    private glow?: cc.Node;
    private rotation?: cc.Tween<cc.Node>;

    public onLoad(): void {
        super.onLoad();
        this.glow = this.getChildByUrl('glow');
        this.setStyle(this.style);
    }

    public initData(style: 'blue' | 'gold' = 'blue'): void {
        this.setStyle(style);
    }

    public setStyle(style: 'blue' | 'gold'): void {
        this.style = style;
        if (!this.glow) return;
        this.getChildByUrl('glow/blue').active = style === 'blue';
        this.getChildByUrl('glow/gold').active = style === 'gold';
    }

    protected onEnable(): void {
        const glow = this.glow;
        if (this.rotation || !glow || !cc.isValid(glow, true)) return;
        this.rotation = cc
            .tween(glow)
            .by(UITreasureDriftGlowUICtrl.rotationDuration, { angle: -360 })
            .repeatForever()
            .start();
    }

    protected onDisable(): void {
        this.stopRotation();
    }

    private stopRotation(): void {
        this.rotation?.stop();
        this.rotation = undefined;
    }

    protected onDestroy(): void {
        this.stopRotation();
        super.onDestroy();
    }
}
