import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ArtPath } from '../../Config/ArtPath';
import { HapticStyle, SoundID } from '../../Config/Constant';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';

export default class UICoinRaceBoxNodeUICtrl extends UIComponent {
    private boxId: number = 0;
    private isOpened: boolean = false;
    private isOpening: boolean = false;

    private _isDataReady = false;
    private _isViewReady = false;

    private mainAsset!: MainAsset;
    private spriteFrames!: { [key: string]: cc.SpriteFrame };

    onLoad(): void {
        super.onLoad();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        this._isViewReady = true;
        this.refreshUI();
    }

    public initData(data: { boxId: number; isOpened: boolean; spriteFrames: { [key: string]: cc.SpriteFrame } }): void {
        this.boxId = data.boxId;
        this.isOpened = data.isOpened;
        this.spriteFrames = data.spriteFrames;

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this._isDataReady || !this._isViewReady) {
            return;
        }

        this.updateBox();
    }

    public updateOpened(isOpened: boolean): void {
        if (this.isOpened === isOpened) {
            return;
        }

        this.isOpened = isOpened;
        this.refreshUI();
    }

    public async playOpenAnimation(effectDelay: number = 0.3, onFinished?: () => void): Promise<void> {
        if (this.isOpened) {
            onFinished?.();
            return;
        }

        if (this.isOpening) {
            return;
        }

        this.isOpening = true;
        DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
        SoundManager.Instance.PlaySound(SoundID.coinRaceBoxShort);
        await Promise.all([this.playBoxOpenAnimation(), this.playOpenEffect(effectDelay)]);

        if (this.node && cc.isValid(this.node)) {
            this.isOpening = false;
            onFinished?.();
        }
    }

    private playBoxOpenAnimation(): Promise<void> {
        return new Promise(resolve => {
            const boxNode = this.getChildByUrl('root/box');
            if (!boxNode || !cc.isValid(boxNode)) {
                this.updateOpened(true);
                resolve();
                return;
            }

            const baseY = boxNode.y;
            const baseScaleX = boxNode.scaleX;
            const baseScaleY = boxNode.scaleY;
            cc.Tween.stopAllByTarget(boxNode);
            cc.tween(boxNode)
                .to(0.1, {
                    scaleX: baseScaleX * 1.2,
                    scaleY: baseScaleY * 0.8,
                })
                .to(
                    0.1,
                    {
                        y: baseY + 50,
                        scaleX: baseScaleX * 0.8,
                        scaleY: baseScaleY * 1.2,
                    },
                    { easing: 'quadOut' },
                )
                .to(
                    0.1,
                    {
                        y: baseY,
                        scaleX: baseScaleX,
                        scaleY: baseScaleY,
                    },
                    { easing: 'quadIn' },
                )
                .to(0.1, {
                    scaleX: baseScaleX * 1.2,
                    scaleY: baseScaleY * 0.8,
                })
                .to(0.1, {
                    scaleX: baseScaleX * 0.8,
                    scaleY: baseScaleY * 1.2,
                })
                .to(0.1, {
                    scaleX: baseScaleX,
                    scaleY: baseScaleY,
                })
                .call(() => {
                    this.updateOpened(true);
                    resolve();
                })
                .start();
        });
    }

    private async playOpenEffect(delay: number = 0): Promise<void> {
        delay = Math.max(0, delay);
        if (delay > 0) {
            await this.delay(delay);
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_xingguangzhakai'].path);
        if (!effectPrefab || !this.node || !cc.isValid(this.node)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        if (!effectNode) {
            return;
        }

        effectNode.active = false;
        effectNode.parent = this.node;
        effectNode.setPosition(0, 0);
        effectNode.angle = Math.random() * 360;
        effectNode.active = true;
        effectNode.setSiblingIndex(this.node.childrenCount - 1);

        return new Promise(resolve => {
            let isFinished = false;
            const finish = () => {
                if (isFinished) {
                    return;
                }

                isFinished = true;
                if (cc.isValid(effectNode)) {
                    effectNode.destroy();
                }
                resolve();
            };

            const animation = effectNode.getComponent(cc.Animation);
            if (!animation) {
                this.scheduleOnce(finish, 0.6);
                return;
            }

            animation.stop();
            const clipName = ArtPath['FX_xingguangzhakai'].clip;
            const state =
                clipName && animation.getAnimationState(clipName) ? animation.play(clipName) : animation.play();
            if (!state) {
                finish();
                return;
            }

            animation.once('finished', finish, this);
            const duration = state.duration > 0 ? state.duration : 0.6;
            this.scheduleOnce(finish, duration + 0.05);
        });
    }

    private updateBox(): void {
        const boxSprite = this.getChildByUrl('root/box').getComponent(cc.Sprite);
        if (!boxSprite) {
            return;
        }

        const boxId = this.boxId < 10 ? `0${this.boxId}` : this.boxId.toString();
        const openedState = this.isOpened ? 'open' : 'close';
        const spriteName = `jbjs_icon_box${boxId}_${openedState}`;
        const spriteFrame = this.spriteFrames?.[spriteName];
        if (spriteFrame) {
            boxSprite.spriteFrame = spriteFrame;
        }
    }
}
