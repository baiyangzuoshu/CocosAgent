import { ResManager } from '../../FrameWork/manager/ResManager';
import { EventManager } from '../../FrameWork/manager/EventManager';
import { BundleName } from '../Config/Constant';
import { UIControllerName } from '../Config/UIEventName';

const DefaultGuidePortrait = 'kuang_cxrw_tx';

/** 引导控制器持有头像引用，避免旧步骤的异步加载覆盖当前头像。 */
export class GuidePortrait {
    private version = 0;
    private sprite?: cc.Sprite;
    private defaultFrame?: cc.SpriteFrame;
    private frame?: cc.SpriteFrame;
    private image = '';
    private disposed = false;

    constructor() {
        if (ResManager.Instance?.isExiting) {
            this.disposed = true;
            return;
        }
        EventManager.getInstance().on(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
    }

    public async refresh(node: cc.Node, image?: string): Promise<void> {
        if (this.disposed || ResManager.Instance?.isExiting) return;
        const sprite = node && cc.isValid(node, true) ? node.getComponent(cc.Sprite) : undefined;
        const name = image?.trim() || DefaultGuidePortrait;
        if (sprite && sprite === this.sprite && this.image === name && this.frame && cc.isValid(this.frame, true)) {
            sprite.spriteFrame = this.frame;
            return;
        }

        this.clear();
        const version = this.version;
        if (!sprite) {
            return;
        }
        if (this.sprite !== sprite) {
            this.sprite = sprite;
            this.defaultFrame = sprite.spriteFrame;
        }

        const names = name === DefaultGuidePortrait ? [name] : [name, DefaultGuidePortrait];
        for (const portraitName of names) {
            if (!this.isCurrent(version)) {
                return;
            }
            try {
                const frame = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    `build/guide/${portraitName}`,
                    cc.SpriteFrame,
                )) as cc.SpriteFrame;
                if (!this.isCurrent(version)) {
                    return;
                }
                if (frame && cc.isValid(frame)) {
                    frame.addRef();
                    this.frame = frame;
                    this.image = name;
                    sprite.spriteFrame = frame;
                    return;
                }
            } catch (error) {
                if (this.isCurrent(version) && portraitName === DefaultGuidePortrait) {
                    console.error('[GuidePortrait] 默认头像加载失败:', error);
                }
            }
        }
    }

    public clear(restoreDefault = true): void {
        this.version++;
        if (this.sprite && cc.isValid(this.sprite, true) && cc.isValid(this.sprite.node, true)) {
            this.sprite.spriteFrame =
                restoreDefault && this.defaultFrame ? this.defaultFrame : (null as unknown as cc.SpriteFrame);
        }
        if (this.frame && cc.isValid(this.frame)) {
            this.frame.decRef();
        }
        this.frame = undefined;
        this.image = '';
    }

    public dispose(): void {
        if (this.disposed) return;
        this.disposed = true;
        EventManager.getInstance().off(UIControllerName.UIController_prepareSDKExit, this.prepareSDKExit, this);
        this.clear(false);
        this.sprite = undefined;
        this.defaultFrame = undefined;
    }

    private prepareSDKExit(): void {
        this.clear(false);
        this.sprite = undefined;
        this.defaultFrame = undefined;
    }

    private isCurrent(version: number): boolean {
        return (
            version === this.version &&
            !ResManager.Instance?.isExiting &&
            !!this.sprite &&
            cc.isValid(this.sprite, true) &&
            cc.isValid(this.sprite.node, true)
        );
    }
}
