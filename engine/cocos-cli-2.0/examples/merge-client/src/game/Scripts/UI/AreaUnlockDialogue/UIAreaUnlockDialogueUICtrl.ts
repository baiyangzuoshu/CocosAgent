import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import MainAsset from '../../Main/MainAsset';
import UIAreaUnlockDialogueItemUICtrl, { type AreaUnlockDialogueLine } from './UIAreaUnlockDialogueItemUICtrl';

export type { AreaUnlockDialogueLine } from './UIAreaUnlockDialogueItemUICtrl';

export interface AreaUnlockDialogueData {
    areaID: number;
    lines?: AreaUnlockDialogueLine[];
    visibleMessages?: number;
}

export type AreaUnlockDialogueEndReason = 'completed' | 'skipped' | 'cancelled' | 'failed';

interface DialogueState {
    areaID: number;
    lines: AreaUnlockDialogueLine[];
    next: number;
    visibleMessages: number;
    phase: 'entering' | 'waitingInput' | 'closing' | 'closed';
}

export default class UIAreaUnlockDialogueUICtrl extends UIComponent {
    private state: DialogueState | null = null;
    private runVersion = 0;
    private scrollView!: cc.ScrollView;
    private layout!: cc.Layout;
    private content!: cc.Node;
    private skipBtn!: cc.Node;
    private continueBtn!: cc.Node;
    private touchStart = cc.v2();
    private mainAsset!: MainAsset;
    private itemPrefab: cc.Prefab | null = null;
    private bubblePrefab: cc.Prefab | null = null;
    private pendingLine: UIAreaUnlockDialogueItemUICtrl | null = null;

    onLoad(): void {
        super.onLoad();
        this.adaptUI();

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.scrollView = this.getChildByUrl('root/scrollView').getComponent(cc.ScrollView);
        this.content = this.scrollView.content;
        this.layout = this.content.getComponent(cc.Layout);
        this.skipBtn = this.getChildByUrl('root/skipBtn');
        this.continueBtn = this.getChildByUrl('root/continueBtn');
        // The content Widget would otherwise undo ScrollView's animated position every frame.
        const contentWidget = this.content.getComponent(cc.Widget);
        if (contentWidget) contentWidget.enabled = false;
        this.AddButtonListener('root/skipBtn', this.onSkip, this);
        this.AddButtonListener('root/continueBtn', this.onContinue, this);
        this.node.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
    }

    public async initData(data: AreaUnlockDialogueData): Promise<void> {
        this.unschedule(this.showNextLine);
        this.runVersion += 1;
        this.stopAnimations(this.node);
        this.pendingLine = null;
        this.scrollView.stopAutoScroll();
        for (const child of this.content.children.slice()) {
            child.removeFromParent();
            child.destroy();
        }
        this.node.opacity = 255;
        this.continueBtn.active = false;
        this.state = {
            areaID: data.areaID,
            lines: (data.lines || [])
                .filter(line => line && typeof line.text === 'string' && line.text.trim())
                .map(line => ({ ...line })),
            next: 0,
            visibleMessages: Math.max(1, Math.min(6, Math.floor(data.visibleMessages || 3))),
            phase: 'entering',
        };
        this.scrollView.enabled = false;
        this.layout.paddingBottom = 0;
        this.layout.updateLayout();
        this.content.setPosition(0, this.content.parent.height / 2);
        const mask = this.getChildByUrl('mask');
        mask.opacity = 0;
        const version = this.runVersion;
        try {
            const [itemPrefab, bubblePrefab] = await Promise.all([
                this.mainAsset.registerPrefab(UIName.UIAreaUnlockDialogueItem),
                this.mainAsset.registerPrefab(UIName.UIAreaUnlockDialogueBubble),
            ]);
            if (!this.isCurrent(version)) return;
            if (!itemPrefab || !bubblePrefab) throw new Error('Area unlock dialogue prefab unavailable');
            this.itemPrefab = itemPrefab;
            this.bubblePrefab = bubblePrefab;
        } catch (error) {
            if (this.isCurrent(version)) {
                console.error('UIAreaUnlockDialogue message load failed', error);
                this.fail();
            }
            return;
        }
        cc.tween(mask)
            .to(0.15, { opacity: 120 })
            .call(() => {
                if (this.isCurrent(version)) this.showNextLine();
            })
            .start();
    }

    private onTouchStart(event: cc.Event.EventTouch): void {
        this.touchStart = event.getLocation();
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        for (let target = event.target as cc.Node; target && target !== this.node; target = target.parent) {
            if (target === this.skipBtn || target === this.continueBtn) return;
        }
        if (event.getLocation().sub(this.touchStart).mag() > 15) return;
        const state = this.state;
        if (
            !state ||
            (state.phase !== 'entering' && state.phase !== 'waitingInput') ||
            state.next === 0 ||
            state.next >= state.lines.length
        )
            return;
        this.showNextLine();
    }

    private onSkip(): void {
        this.finish('skipped');
    }

    private onContinue(): void {
        if (this.state?.phase === 'waitingInput' && this.state.next === this.state.lines.length) {
            this.finish('completed');
        }
    }

    private showNextLine(): void {
        const state = this.state;
        if (!state || state.phase === 'closing' || state.phase === 'closed') return;
        this.unschedule(this.showNextLine);
        if (state.next >= state.lines.length) {
            this.finish('completed');
            return;
        }
        const itemPrefab = this.itemPrefab;
        const bubblePrefab = this.bubblePrefab;
        if (!itemPrefab || !bubblePrefab) {
            this.finish('failed');
            return;
        }
        state.phase = 'entering';
        this.playPendingLine(this.runVersion);
        this.scrollView.enabled = false;
        this.scrollView.stopAutoScroll();
        const line = state.lines[state.next++];
        const row = cc.instantiate(itemPrefab);
        row.name = `message_${state.next}`;
        row.active = true;
        row.opacity = 0;
        row.parent = this.content;
        const item = row.addComponent(UIAreaUnlockDialogueItemUICtrl);
        item.initData(line, bubblePrefab);
        this.pendingLine = item;
        const version = this.runVersion;
        this.moveHistory(() => {
            if (this.isCurrent(version)) this.playPendingLine(version);
        });
    }

    private moveHistory(onComplete: () => void): void {
        const state = this.state;
        if (!state) return;
        cc.Tween.stopAllByTarget(this.content);
        const rows = this.content.children;
        const visible = rows.slice(-state.visibleMessages);
        const recentHeight =
            visible.reduce((sum, row) => sum + row.height, 0) + Math.max(0, visible.length - 1) * this.layout.spacingY;
        this.layout.paddingBottom = Math.max(0, this.content.parent.height - recentHeight);
        this.layout.updateLayout();
        const start = this.content.position.clone();
        const end = start.clone();
        end.y = this.content.parent.height / 2 + Math.max(0, this.content.height - this.content.parent.height);
        if (Math.abs(start.y - end.y) < 1) {
            onComplete();
            return;
        }
        cc.tween(this.content).to(0.2, { position: end }, { easing: 'quadOut' }).call(onComplete).start();
    }

    private playPendingLine(version: number): void {
        const item = this.pendingLine;
        if (!item || !this.isCurrent(version)) return;
        this.pendingLine = null;
        item.play(() => {
            const state = this.state;
            if (
                !this.isCurrent(version) ||
                !state ||
                this.content.children[this.content.children.length - 1] !== item.node
            )
                return;
            state.phase = 'waitingInput';
            this.scrollView.enabled = true;
            if (state.next === state.lines.length) {
                this.continueBtn.active = true;
                this.playEnterAction(undefined, this.continueBtn);
            } else {
                this.scheduleOnce(this.showNextLine, 3);
            }
        });
    }

    private isCurrent(version: number): boolean {
        return version === this.runVersion && cc.isValid(this.node, true) && this.state?.phase === 'entering';
    }

    private finish(reason: AreaUnlockDialogueEndReason): void {
        if (!this.state || this.state.phase === 'closing' || this.state.phase === 'closed') return;
        this.state.phase = 'closing';
        this.unschedule(this.showNextLine);
        this.pendingLine = null;
        this.runVersion += 1;
        this.scrollView.stopAutoScroll();
        this.scrollView.enabled = false;
        this.stopAnimations(this.node);
        const areaID = this.state.areaID;
        const version = this.runVersion;
        cc.tween(this.node)
            .to(0.12, { opacity: 0 })
            .call(() => {
                if (version !== this.runVersion || !this.state || this.state.phase !== 'closing') return;
                this.state.phase = 'closed';
                this.node.active = false;
                UIManager.Instance.DestroyUIView(UIName.UIAreaUnlockDialogue);
                this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, { areaID, reason });
            })
            .start();
    }

    public fail(): void {
        this.finish('failed');
    }

    private stopAnimations(node: cc.Node): void {
        if (!cc.isValid(node)) return;
        const item = node.getComponent(UIAreaUnlockDialogueItemUICtrl);
        if (item) {
            item.stop();
            return;
        }
        cc.Tween.stopAllByTarget(node);
        for (const child of node.children || []) this.stopAnimations(child);
    }

    protected onDestroy(): void {
        this.unschedule(this.showNextLine);
        this.runVersion += 1;
        this.itemPrefab = null;
        this.bubblePrefab = null;
        this.pendingLine = null;
        this.stopAnimations(this.node);
        if (cc.isValid(this.scrollView)) this.scrollView.stopAutoScroll();
        this.node.off(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
        this.node.off(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this, true);
        if (this.state && this.state.phase !== 'closed') {
            this.state.phase = 'closed';
            this.emitUI(UIEventName.UIAreaUnlockDialogue_Completed, { areaID: this.state.areaID, reason: 'cancelled' });
        }
        super.onDestroy();
    }
}
