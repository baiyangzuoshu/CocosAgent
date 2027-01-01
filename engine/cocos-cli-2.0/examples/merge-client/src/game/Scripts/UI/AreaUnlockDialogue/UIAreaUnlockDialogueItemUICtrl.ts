import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { GuidePortrait } from '../../Guide/GuidePortrait';
import UIAreaUnlockDialogueBubbleUICtrl from './UIAreaUnlockDialogueBubbleUICtrl';

export interface AreaUnlockDialogueLine {
    side: 'left' | 'right';
    text: string;
    name?: string;
    portrait?: cc.SpriteFrame;
    image?: string;
}

/** 单条消息的角色显示、气泡挂载、行高和入场动画。 */
export default class UIAreaUnlockDialogueItemUICtrl extends UIComponent {
    private avatar!: cc.Node;
    private portrait!: cc.Sprite;
    private nameBg!: cc.Node;
    private nameLabel!: cc.Label;
    private leftBubbleSlot!: cc.Node;
    private rightBubbleSlot!: cc.Node;
    private slot!: cc.Node;
    private bubble: UIAreaUnlockDialogueBubbleUICtrl | null = null;
    private avatarScale!: cc.Vec2;
    private nameScale!: cc.Vec2;
    private defaultPortrait!: cc.SpriteFrame | null;
    private defaultName!: string;
    private runVersion = 0;
    private guidePortrait = new GuidePortrait();
    private portraitReady: Promise<void> | null = null;

    onLoad(): void {
        super.onLoad();
        this.avatar = this.getChildByUrl('avatar');
        this.portrait = this.getChildByUrl('avatar/portrait').getComponent(cc.Sprite);
        this.nameBg = this.getChildByUrl('nameBg');
        this.nameLabel = this.getChildByUrl('nameBg/name').getComponent(cc.Label);
        this.leftBubbleSlot = this.getChildByUrl('leftBubbleSlot');
        this.rightBubbleSlot = this.getChildByUrl('rightBubbleSlot');
        this.avatarScale = cc.v2(this.avatar.scaleX, this.avatar.scaleY);
        this.nameScale = cc.v2(this.nameBg.scaleX, this.nameBg.scaleY);
        this.defaultPortrait = this.portrait.spriteFrame;
        this.defaultName = this.nameLabel.string;
    }

    public initData(line: AreaUnlockDialogueLine, bubblePrefab: cc.Prefab): void {
        this.stop();
        if (this.bubble) {
            this.bubble.node.removeFromParent();
            this.bubble.node.destroy();
        }
        this.avatar.setScale(this.avatarScale);
        this.nameBg.setScale(this.nameScale);
        this.avatar.opacity = 255;
        this.nameBg.opacity = 255;
        this.updateRole(line);
        this.updateSlot(line.side);
        const bubbleNode = cc.instantiate(bubblePrefab);
        bubbleNode.parent = this.slot;
        this.bubble = bubbleNode.addComponent(UIAreaUnlockDialogueBubbleUICtrl);
        this.bubble.initData(line);
        this.updateHeight();
        if (this.avatar.active) {
            this.avatar.setScale(0);
            this.nameBg.setScale(0);
        }
    }

    private updateRole(line: AreaUnlockDialogueLine): void {
        this.guidePortrait.clear();
        const left = line.side === 'left';
        this.avatar.active = left;
        this.nameBg.active = left;
        const portrait = line.portrait || this.defaultPortrait;
        if (portrait) this.portrait.spriteFrame = portrait;
        this.nameLabel.string = line.name !== undefined ? line.name : this.defaultName;
        this.portraitReady = left && line.image ? this.guidePortrait.refresh(this.portrait.node, line.image) : null;
    }

    private updateSlot(side: AreaUnlockDialogueLine['side']): void {
        const left = side === 'left';
        this.leftBubbleSlot.active = left;
        this.rightBubbleSlot.active = !left;
        this.slot = left ? this.leftBubbleSlot : this.rightBubbleSlot;
    }

    private updateHeight(): void {
        const bubble = this.bubble?.node;
        if (!bubble) return;
        let top = this.slot.y + bubble.y + bubble.height * (1 - bubble.anchorY);
        let bottom = this.slot.y + bubble.y - bubble.height * bubble.anchorY;
        for (const child of [this.avatar, this.nameBg]) {
            if (!child.active) continue;
            top = Math.max(top, child.y + child.height * (1 - child.anchorY) * Math.abs(child.scaleY));
            bottom = Math.min(bottom, child.y - child.height * child.anchorY * Math.abs(child.scaleY));
        }
        this.node.height = top - bottom;
        this.node.anchorY = -bottom / this.node.height;
    }

    public play(onComplete: () => void): void {
        const version = this.runVersion;
        const enter = () => {
            if (!this.isCurrent(version)) return;
            let remaining = this.avatar.active ? 3 : 1;
            const complete = () => {
                if (this.isCurrent(version) && --remaining === 0) onComplete();
            };
            if (this.avatar.active) {
                this.enterRole(this.nameBg, this.nameScale, complete);
                this.enterRole(this.avatar, this.avatarScale, complete);
            }
            this.node.opacity = 255;
            cc.tween(this.node)
                .delay(0.2)
                .call(() => {
                    const bubble = this.bubble;
                    if (this.isCurrent(version) && bubble) bubble.play(complete);
                })
                .start();
        };
        if (this.portraitReady) this.portraitReady.then(enter);
        else enter();
    }

    private enterRole(node: cc.Node, scale: cc.Vec2, onComplete?: () => void): void {
        node.setScale(0);
        cc.tween(node)
            .to(0.12, { scaleX: scale.x * 1.2, scaleY: scale.y * 1.2 }, { easing: 'quadOut' })
            .to(0.08, { scaleX: scale.x, scaleY: scale.y }, { easing: 'quadInOut' })
            .to(0.08, { scaleX: scale.x * 1.1, scaleY: scale.y * 1.1 }, { easing: 'quadInOut' })
            .to(0.08, { scaleX: scale.x, scaleY: scale.y }, { easing: 'quadInOut' })
            .call(() => onComplete?.())
            .start();
    }

    private isCurrent(version: number): boolean {
        return version === this.runVersion && cc.isValid(this.node, true);
    }

    public stop(): void {
        this.runVersion += 1;
        this.stopAnimations(this.node);
    }

    private stopAnimations(node: cc.Node): void {
        if (!cc.isValid(node)) return;
        cc.Tween.stopAllByTarget(node);
        for (const child of node.children || []) this.stopAnimations(child);
    }

    protected onDestroy(): void {
        this.stop();
        this.guidePortrait.dispose();
        this.portraitReady = null;
        this.bubble = null;
        super.onDestroy();
    }
}
