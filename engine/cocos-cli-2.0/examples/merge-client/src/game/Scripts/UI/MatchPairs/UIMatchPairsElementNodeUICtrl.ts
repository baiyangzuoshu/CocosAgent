import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { ServiceName } from '../../Config/Constant';
import type { IJsonService } from '../../Service/JsonService';
import { PlistConfig } from '../../Config/PlistConfig';

export default class UIMatchPairsElementNodeUICtrl extends UIComponent {
    private id: number = 0;
    private isLight: boolean = false;
    private isViewReady = false;
    private isDataReady = false;

    onLoad(): void {
        super.onLoad();
        this.isViewReady = true;
        this.refreshUI();
    }

    public initData(data: { id: number; isLight?: boolean }): void {
        this.id = data.id;
        this.isLight = data.isLight ?? false;
        this.isDataReady = true;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this.isViewReady || !this.isDataReady || !cc.isValid(this.node, true)) {
            return;
        }

        const tbLotteryData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryData(this.id);
        if (!tbLotteryData) {
            return;
        }

        this.updateIcon(tbLotteryData.res);
        this.updateLight(this.isLight);
    }

    private updateIcon(res: string): void {
        const iconNd = this.getChildByUrl('icon');
        if (!iconNd) {
            return;
        }

        const iconSp = iconNd.getComponent(cc.Sprite);
        if (!iconSp) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            res,
            PlistConfig.matchPairs.name,
        );
        if (spriteFrame) {
            iconSp.spriteFrame = spriteFrame;
        }
    }

    public showIcon(id: number): void {
        this.id = id;
        this.isDataReady = true;
        this.refreshUI();
    }

    public showLight() {
        this.updateLight(true);
    }

    public hideLight() {
        this.updateLight(false);
    }

    public updateLight(isLight: boolean): void {
        this.isLight = isLight;
        if (!this.isViewReady || !cc.isValid(this.node, true)) {
            return;
        }
        const lightNd = this.getChildByUrl('light');
        if (!lightNd) {
            return;
        }

        lightNd.active = this.isLight;
    }

    // 播放放大动画
    public playScaleUpAnimation(animationEnd?: () => void, time?: number, scale?: number): void {
        time = time || 0.2;
        scale = scale || 1.3;

        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .to(time, { scale })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    // 播放缩小动画
    public playScaleDownAnimation(time?: number, animationEnd?: () => void) {
        time = time || 0.15;
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .to(time, { scale: 1 })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    // 播放打开动画
    public playOpenAnimation(time?: number, animationEnd?: () => void) {
        time = time || 0.15;

        cc.Tween.stopAllByTarget(this.node);
        this.node.scale = 0.1;
        cc.tween(this.node)
            .to(time, { scale: 1 }, { easing: 'backOut' })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    // 播放幸运色动画
    public playLuckyColorScaleUpAnimation(animationEnd?: () => void): void {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .call(() => {
                this.showLight();
            })
            .to(0.2, { scale: 1.3 })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    public playLuckyColorScaleDownAnimation(animationEnd?: () => void, time?: number): void {
        time = time || 0.15;
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .to(time, { scale: 1 })
            .call(() => {
                this.hideLight();
                animationEnd?.();
            })
            .start();
    }

    // 播放对碰动画
    public playPairMoveToMid(midPos: cc.Vec2, animationEnd?: () => void) {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .call(() => {
                this.showLight();
            })
            .to(0.1, { scale: 0.8 })
            .to(0.1, { scale: 1.3 })
            .to(0.1, { scale: 1.2 })
            .to(0.15, { position: cc.v3(midPos.x, midPos.y, 0) })
            .to(0.15, { scale: 1 })
            .to(0.15, { scale: 1.2 })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    public playPairMoveToFinal(finalPos: cc.Vec2, scale: number, animationEnd?: () => void) {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .to(0.2, { scale, position: cc.v3(finalPos.x, finalPos.y, 0) })
            .call(() => {
                this.hideLight();
                animationEnd?.();
            })
            .start();
    }

    // 播放三消动画
    public playThreeMatchMoveToMid(midPos: cc.Vec2, animationEnd?: () => void) {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .call(() => {
                this.showLight();
            })
            .to(0.1, { scale: 0.8 })
            .to(0.1, { scale: 1.3 })
            .to(0.1, { scale: 1.2 })
            .to(0.15, { position: cc.v3(midPos.x, midPos.y, 0) })
            .to(0.15, { scale: 1 })
            .to(0.15, { scale: 1.2 })
            .call(() => {
                animationEnd?.();
            })
            .start();
    }

    public playThreeMatchMoveToFinal(finalPos: cc.Vec2, scale: number, animationEnd?: () => void) {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .to(0.2, { scale, position: cc.v3(finalPos.x, finalPos.y, 0) })
            .call(() => {
                this.hideLight();
                animationEnd?.();
            })
            .start();
    }

    // 播放全家福动画
    public playFamilyAnimation(finalPos: cc.Vec2, scale: number, animationEnd?: () => void) {
        cc.Tween.stopAllByTarget(this.node);
        cc.tween(this.node)
            .call(() => {
                this.showLight();
            })
            .to(0.15, { scale: 0.8 })
            .to(0.15, { scale: 1.3 })
            .to(0.15, { scale: 1.2 })
            .delay(0.3)
            .to(0.2, { scale, position: cc.v3(finalPos.x, finalPos.y, 0) })
            .call(() => {
                this.hideLight();
                animationEnd?.();
            })
            .start();
    }
}
