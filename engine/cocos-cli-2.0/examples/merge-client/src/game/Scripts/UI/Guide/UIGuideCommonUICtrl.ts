import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import { type GuideTriggerRequestResult } from '../../DataModel/GuideDataModel';
import type { TBGuideTriggerItem } from '../../Config/JsonTypes';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type {
    GuideCommonCloseHandler,
    GuideCommonCloseReason,
    GuideCommonConfig,
    GuideCommonCutoutConfig,
    GuideCommonFingerConfig,
    GuideCommonHighlightConfig,
    GuideCommonMaskConfig,
    GuideCommonOpenData,
    GuideCommonTargetConfig,
} from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import { getGuideCommonConfig } from './GuideCommonConfig';
import { GuidePortrait } from '../../Guide/GuidePortrait';
import GuideTapGuard from '../../Guide/GuideTapGuard';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

type MovedGuideTarget = {
    node: cc.Node;
    originalParent: cc.Node;
    originalSiblingIndex: number;
    originalPosition: cc.Vec3;
    originalScaleX: number;
    originalScaleY: number;
    originalAngle: number;
    originalZIndex: number;
};

type MaskWithGraphics = cc.Mask & {
    _graphics?: cc.Graphics;
};

type TouchNodeWithListener = cc.Node & {
    _touchListener?: { setSwallowTouches(swallow: boolean): void };
};

export default class UIGuideCommonUICtrl extends UIComponent {
    private guidePortrait = new GuidePortrait();
    private model = DataManager.getInstance().getModel<GuideDataModel>(ModelName.GuideData);

    private refreshToken = 0;
    private id: number = 0;
    private subId: number = 0;

    private maskOpacity: number = 0;

    private maskRoot!: cc.Node;
    private maskShadeNode!: cc.Node;
    private maskGraphics!: cc.Graphics;

    private touchNode!: cc.Node;

    private blockNode!: cc.Node;

    private blockHighlightRoot?: cc.Node;
    private passHighlightRoot?: cc.Node;
    private movedTargets: MovedGuideTarget[] = [];

    private fingerRoot!: cc.Node;

    private talkRoot!: cc.Node;
    private talkBgNode!: cc.Node;
    private talkTextNode!: cc.Node;

    private isShowGuide = false;

    private passTouchTargets: cc.Node[] = [];
    private isTargetOnlyAdvance = false;
    private isAdvancing = false;
    private isWaitingFinishRequest = false;

    private isWeakGuide = false;
    private shouldBlockInput = false;

    private closeHandler?: GuideCommonCloseHandler;

    onLoad(): void {
        super.onLoad();
        this.maskRoot = this.getChildByUrl('maskRoot');
        this.maskShadeNode = this.getChildByUrl('maskRoot/mask');
        this.maskOpacity = this.maskShadeNode.opacity;

        const mask = this.maskRoot.getComponent(cc.Mask);
        this.maskGraphics = (mask as MaskWithGraphics)._graphics ?? this.maskRoot.addComponent(cc.Graphics);

        this.touchNode = this.getChildByUrl('touchNode');
        this.blockNode = this.getChildByUrl('blockNode');
        this.blockHighlightRoot = this.getChildByUrl('blockHighlightRoot');
        this.passHighlightRoot = this.getChildByUrl('passHighlightRoot');
        this.talkRoot = this.getChildByUrl('talkRoot');
        this.talkBgNode = this.getChildByUrl('talkRoot/textBg');
        this.talkTextNode = this.getChildByUrl('talkRoot/textBg/talk');
        this.talkTextNode.on(cc.Node.EventType.SIZE_CHANGED, this.refreshTalkLayout, this);
        const talkRichText = this.talkTextNode.getComponent(cc.RichText);
        if (talkRichText) {
            talkRichText.maxWidth = 420;
        }
        this.fingerRoot = this.getChildByUrl('fingerRoot');

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);

        this.addUIEventListener(UIEventName.UIGuideCommon_ActivateGuideStep, this.onActivateGuideStep, this);
        this.addUIEventListener(UIEventName.GuideTrigger_RequestFinished, this.onGuideTriggerRequestFinished, this);

        const touchListener = (this.touchNode as TouchNodeWithListener)._touchListener;
        touchListener?.setSwallowTouches(false);

        this.resetView();
        this.setBlockEnabled(this.shouldBlockInput);
    }

    public setCloseHandler(handler?: GuideCommonCloseHandler): void {
        this.closeHandler = handler;
    }

    private requestClose(reason: GuideCommonCloseReason): void {
        if (this.closeHandler) {
            this.closeHandler(reason);
            return;
        }

        // 兼容原来由 UIManager 创建的方式。
        UIManager.Instance.DestroyUIView(UIName.UIGuideCommon);
    }

    private requestGoNextGuide(): void {
        if (this.isAdvancing || this.isWaitingFinishRequest) {
            return;
        }

        this.isAdvancing = true;
        SoundManager.Instance.PlaySound(SoundID.point);

        // 等真实 Button 的 TOUCH_END/click 业务执行完成。
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node) || !this.isShowGuide) {
                return;
            }

            this.goNextGuide();
            this.isAdvancing = false;
        }, 0);
    }

    private onTouchEnd(event?: cc.Event.EventTouch): void {
        if (
            !this.isShowGuide ||
            this.isTargetOnlyAdvance ||
            this.isWeakGuide ||
            this.isAdvancing ||
            this.isWaitingFinishRequest
        ) {
            return;
        }

        event?.stopPropagationImmediate();
        if (!event || !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        if (!GuideTapGuard.tryBegin()) return;
        this.requestGoNextGuide();
    }

    private onPassTargetTouchEnd(): void {
        if (!this.isShowGuide) {
            return;
        }

        this.requestGoNextGuide();
    }

    private goNextGuide(): void {
        if (getGuideCommonConfig(this.id, this.subId)?.waitForHost) return;
        const nextSubId = this.subId + 1;
        const nextConfig = getGuideCommonConfig(this.id, nextSubId);

        if (!nextConfig) {
            this.finishGuide();
            return;
        }

        const currentConfig = getGuideCommonConfig(this.id, this.subId);
        const isChangeUI = currentConfig?.hostUI !== nextConfig.hostUI;
        if (isChangeUI) {
            this.closeForUITransition(nextConfig.hostUI);
            return;
        }

        this.showGuide(this.id, nextSubId);
    }

    private closeForUITransition(hostUI: string): void {
        const currentHostUI = getGuideCommonConfig(this.id, this.subId)?.hostUI;
        const owner = currentHostUI && UIManager.Instance.GetUIView(currentHostUI);
        if (owner) {
            this.model?.keepGuideTriggerForTransition({ id: this.id, guideNode: this.node, hostUI, owner });
        }
        this.stopCurrentGuide();
        this.requestClose('ui-transition');
    }

    private finishGuide(): void {
        const id = this.id;
        const action = this.model?.buildGuideAction(id);

        if (action !== undefined || getGuideCommonConfig(this.id, this.subId)?.waitForFinishRequest) {
            this.isWaitingFinishRequest = true;
            this.model?.netGuideTrigger(id, action);
            return;
        }

        this.stopCurrentGuide();

        // 上传完成必须放在关闭节点前。
        this.model?.netGuideTrigger(id, action);

        this.requestClose('finished');
    }

    private onGuideTriggerRequestFinished(data: GuideTriggerRequestResult): void {
        if (!this.isWaitingFinishRequest || Number(data?.id) !== this.id) {
            return;
        }

        this.isWaitingFinishRequest = false;
        if (!data.success) {
            this.isAdvancing = false;
            return;
        }

        this.stopCurrentGuide();
        this.requestClose('finished');
    }

    private stopCurrentGuide(): void {
        this.guidePortrait.clear();
        this.isShowGuide = false;
        this.isAdvancing = false;
        this.isWaitingFinishRequest = false;

        this.restoreHighlightedTargets();

        this.refreshToken++;
        this.resetView();
    }

    public initData(data: GuideCommonOpenData): void {
        this.id = data.id;
        this.subId = data.subId;

        const triggerItem = this.getGuideTriggerStepData(this.id, this.subId);
        this.applyGuideStrength(triggerItem);

        const immediate = data.showImmediately ?? true;
        if (immediate) {
            this.showGuide();
        }
    }

    public isGuide(id?: number): boolean {
        return id === undefined || this.id === Number(id);
    }

    public get currentSubId(): number {
        return this.subId;
    }

    public get isShowing(): boolean {
        return this.isShowGuide;
    }

    /** 等待业务完成时归还目标，保留点击拦截，遮罩显示沿用当前步骤配置。 */
    public waitForHost(): void {
        this.stopCurrentGuide();
        this.applyGuideStrength(this.getGuideTriggerStepData(this.id, this.subId));
        this.refreshMask(this.refreshToken, { show: getGuideCommonConfig(this.id, this.subId)?.mask.show === true });
    }

    private onActivateGuideStep(): void {
        this.showGuide();
    }

    public getGuideTriggerStepData(id: number, subId = 1): TBGuideTriggerItem | undefined {
        const triggerData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(id);
        if (!triggerData) {
            return undefined;
        }

        return triggerData.guidetrigger.find(item => Number(item.sub_id) === subId);
    }

    /** 业务界面动画完成后调用，正式显示遮罩和高亮节点。 */
    public showGuide(id: number = this.id, subId = this.subId): void {
        this.isShowGuide = false;
        this.setTalkVisible(false);
        this.setFingerVisible(false);
        this.stopFingerAnimation();

        if (this.id !== id) {
            this.id = id;
        }

        if (this.subId !== subId) {
            this.subId = subId;
        }

        this.restoreHighlightedTargets();
        this.refreshToken++;
        const data = this.createGuideConfig(id, subId);
        const triggerItem = this.getGuideTriggerStepData(id, subId);
        this.applyGuideStrength(triggerItem);
        // 等头像及引导缩放就绪后再解析挖孔，等待期间保留完整遮罩。
        this.refreshMask(this.refreshToken, { show: data?.mask.show === true });

        void this.showGuideAfterPortraitReady(this.refreshToken, data, triggerItem);
    }

    private async showGuideAfterPortraitReady(
        token: number,
        data?: GuideCommonConfig,
        triggerItem?: TBGuideTriggerItem,
    ): Promise<void> {
        if (triggerItem?.desc) {
            const image = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGuideTriggerData(this.id)?.image;
            await this.guidePortrait.refresh(this.getChildByUrl('talkRoot/roleBg/role'), image);
        } else {
            this.guidePortrait.clear();
        }

        if (!this.isCurrentToken(token)) return;

        if (data) {
            // 高亮会移动目标节点，先保留原路径对应的节点引用。
            const fingerTarget = data.finger?.targetPath
                ? this.findHostTarget(data.hostUI, data.finger.targetPath)
                : null;
            // 在高亮移动目标节点前，按当前最终缩放读取区域节点。
            this.refreshMask(token, data.mask, data.hostUI);
            this.refreshHighlightTargets(token, data.hostUI, data.highlight);
            this.refreshFinger(data.finger, fingerTarget);
        }

        if (triggerItem) {
            this.refreshTalk(triggerItem.desc, triggerItem.pos);
        }

        if (!this.isTargetOnlyAdvance && !this.isWeakGuide) {
            UIBlankCloseGuard.protect(this.node);
        }
        this.isShowGuide = true;
    }

    private applyGuideStrength(triggerItem?: TBGuideTriggerItem): void {
        this.isWeakGuide = triggerItem?.strong === 0;
        this.shouldBlockInput = triggerItem?.strong === 1;
        this.setBlockEnabled(this.shouldBlockInput);
    }

    private setBlockEnabled(enabled: boolean): void {
        if (!this.blockNode) {
            return;
        }

        this.blockNode.active = enabled;
    }

    private createGuideConfig(id: number, subId: number): GuideCommonConfig | undefined {
        return getGuideCommonConfig(id, subId);
    }

    protected onDestroy(): void {
        this.guidePortrait.dispose();
        this.refreshToken++;
        this.talkTextNode?.off(cc.Node.EventType.SIZE_CHANGED, this.refreshTalkLayout, this);
        this.restoreHighlightedTargets();
        this.stopFingerAnimation();
        super.onDestroy();
    }

    private resetView(): void {
        this.setBlockEnabled(false);
        this.setMaskVisible(false);
        this.setTalkVisible(false);
        this.setFingerVisible(false);
    }

    // 根据配置表 判断遮罩是否显示
    private refreshMask(token: number, config: GuideCommonMaskConfig, hostUI?: string): void {
        if (!this.isCurrentToken(token)) return;

        const visible = config?.show === true;

        this.setMaskVisible(visible);
        this.refreshMaskCutouts(visible ? config.cutouts : undefined, hostUI);
    }

    private refreshMaskCutouts(cutouts?: GuideCommonCutoutConfig[], hostUI?: string): void {
        const graphics = this.maskGraphics;
        if (!graphics) {
            return;
        }

        graphics.clear();

        if (!cutouts || cutouts.length === 0) {
            return;
        }

        graphics.fillColor = cc.Color.WHITE;

        for (const cutout of cutouts) {
            const bounds = this.resolveCutoutBounds(cutout, hostUI);
            if (!bounds || bounds.width <= 0 || bounds.height <= 0) {
                continue;
            }
            const { x, y, width, height } = bounds;

            if (cutout.shape === 'ellipse') {
                graphics.ellipse(x + width * 0.5, y + height * 0.5, width * 0.5, height * 0.5);
                continue;
            }

            const radius = Math.max(0, Math.min(cutout.radius || 0, width * 0.5, height * 0.5));

            if (radius > 0) {
                graphics.roundRect(x, y, width, height, radius);
            } else {
                graphics.rect(x, y, width, height);
            }
        }

        graphics.fill();
    }

    private resolveCutoutBounds(cutout: GuideCommonCutoutConfig, hostUI?: string): cc.Rect | undefined {
        if (cutout.targetPath === undefined) {
            return cc.rect(
                cutout.center.x - cutout.size.width * 0.5,
                cutout.center.y - cutout.size.height * 0.5,
                cutout.size.width,
                cutout.size.height,
            );
        }

        const target = hostUI ? this.findHostTarget(hostUI, cutout.targetPath) : null;
        if (
            !target ||
            !cc.isValid(target, true) ||
            !target.activeInHierarchy ||
            target.width <= 0 ||
            target.height <= 0
        ) {
            console.error('[UIGuideCommon] cutout target is unavailable:', this.id, this.subId, cutout.targetPath);
            return undefined;
        }

        const left = -target.anchorX * target.width;
        const bottom = -target.anchorY * target.height;
        const corners = [
            cc.v2(left, bottom),
            cc.v2(left + target.width, bottom),
            cc.v2(left, bottom + target.height),
            cc.v2(left + target.width, bottom + target.height),
        ].map(point => this.maskRoot.convertToNodeSpaceAR(target.convertToWorldSpaceAR(point)));
        const minX = Math.min(...corners.map(point => point.x));
        const minY = Math.min(...corners.map(point => point.y));
        const maxX = Math.max(...corners.map(point => point.x));
        const maxY = Math.max(...corners.map(point => point.y));
        if (![minX, minY, maxX, maxY].every(Number.isFinite)) {
            console.error(
                '[UIGuideCommon] cutout target transform is invalid:',
                this.id,
                this.subId,
                cutout.targetPath,
            );
            return undefined;
        }
        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    private refreshHighlightTargets(token: number, hostUI: string, config?: GuideCommonHighlightConfig): void {
        if (!this.isCurrentToken(token)) return;

        this.isTargetOnlyAdvance = config?.passTarget !== undefined;

        this.moveTargetsToGuideLayer(hostUI, config?.blockTarget, this.blockHighlightRoot);
        const passTargets = this.moveTargetsToGuideLayer(hostUI, config?.passTarget, this.passHighlightRoot);

        this.bindPassTargetTouch(passTargets);
    }

    private bindPassTargetTouch(targets: cc.Node[]): void {
        this.clearPassTargetTouch();

        this.passTouchTargets = targets;

        for (const target of targets) {
            target.on(cc.Node.EventType.TOUCH_END, this.onPassTargetTouchEnd, this);
        }
    }

    private clearPassTargetTouch(): void {
        for (const target of this.passTouchTargets) {
            if (!target || !cc.isValid(target)) {
                continue;
            }

            target.off(cc.Node.EventType.TOUCH_END, this.onPassTargetTouchEnd, this);
        }

        this.passTouchTargets = [];
    }

    private parsePos(pos: cc.Vec2 | string): cc.Vec2 {
        if (typeof pos !== 'string') {
            return cc.v2(pos.x || 0, pos.y || 0);
        }

        const posList = (pos || '').split(',');
        const x = Number(posList[0]);
        const y = Number(posList[1]);
        return cc.v2(isNaN(x) ? 0 : x, isNaN(y) ? 0 : y);
    }

    // 刷新文本
    private refreshTalk(text: string, pos: cc.Vec2 | string) {
        const isHaveTalk = text !== '';
        if (!isHaveTalk) return;

        // 两种头像都不可用时仅显示文字，不让装饰资源失败阻塞引导。
        const roleNode = this.getChildByUrl('talkRoot/roleBg/role');
        roleNode.parent.active = !!roleNode.getComponent(cc.Sprite)?.spriteFrame;
        const talkPos = this.parsePos(pos);
        this.talkRoot.x = talkPos.x;
        this.talkRoot.y = talkPos.y;

        // 显示文本
        UIUtil.setRichTextString(this.talkTextNode, text);
        this.setTalkVisible(true);
        this.refreshTalkLayout();
    }

    private refreshTalkLayout(): void {
        const height = Math.max(200, this.talkTextNode.height + 120);
        // 背景锚点为 0.5，移动高度差的一半即可保持底部不变。
        this.talkBgNode.y += (height - this.talkBgNode.height) * 0.5;
        this.talkBgNode.height = height;
    }

    private refreshFinger(data: GuideCommonFingerConfig | undefined, target?: cc.Node | null): void {
        this.setFingerVisible(false);
        if (!data) return;

        let startPos = data.startPos;
        if (data.targetPath) {
            if (!target || !cc.isValid(target, true) || !target.activeInHierarchy) {
                console.error('[UIGuideCommon] finger target is unavailable:', this.id, this.subId, data.targetPath);
                return;
            }
            const worldPosition = target.convertToWorldSpaceAR(cc.v2(0, 0));
            startPos = this.fingerRoot.parent.convertToNodeSpaceAR(worldPosition);
        }
        if (!startPos) return;

        this.setFingerVisible(true);
        this.playFingerAnimation(data, startPos);
    }

    private findHostTarget(hostUI: string, path: string): cc.Node | null {
        let target: cc.Node | null = UIManager.Instance.GetUIView(hostUI) || null;
        if (!target || !cc.isValid(target, true)) return null;

        for (const nodeName of path.split('/').filter(Boolean)) {
            target = target.getChildByName(nodeName);
            if (!target) return null;
        }
        return target;
    }

    private moveTargetsToGuideLayer(
        hostUI: string,
        config?: GuideCommonTargetConfig,
        highlightRoot?: cc.Node,
    ): cc.Node[] {
        if (!config || !highlightRoot || !cc.isValid(highlightRoot)) {
            return [];
        }

        const targets: cc.Node[] = [];
        const appendTarget = (target?: cc.Node | null): void => {
            if (!target || !cc.isValid(target) || !target.activeInHierarchy || targets.indexOf(target) >= 0) {
                return;
            }
            if (this.movedTargets.some(state => state.node === target)) {
                return;
            }
            targets.push(target);
        };

        if (config.resolverKey) {
            const resolvedTargets = this.model?.resolveGuideTargets(config.resolverKey) || [];
            for (const target of resolvedTargets) {
                appendTarget(target);
            }
        }

        for (const path of config.paths || []) {
            appendTarget(this.findHostTarget(hostUI, path));
        }

        const targetStates: MovedGuideTarget[] = [];
        for (const target of targets) {
            if (targets.some(other => other !== target && this.isDescendantOf(target, other))) {
                continue;
            }

            const originalParent = target.parent;
            if (!originalParent || !cc.isValid(originalParent)) {
                continue;
            }

            targetStates.push({
                node: target,
                originalParent,
                originalSiblingIndex: target.getSiblingIndex(),
                originalPosition: target.position.clone(),
                originalScaleX: target.scaleX,
                originalScaleY: target.scaleY,
                originalAngle: target.angle,
                originalZIndex: target.zIndex,
            });
        }

        this.movedTargets.push(...targetStates);
        for (const state of targetStates) {
            this.reparentNodeKeepingWorldTransform(state.node, highlightRoot);
        }

        return targetStates.map(state => state.node);
    }

    private isDescendantOf(node: cc.Node, ancestor: cc.Node): boolean {
        let parent = node.parent;
        while (parent) {
            if (parent === ancestor) {
                return true;
            }
            parent = parent.parent;
        }
        return false;
    }

    private reparentNodeKeepingWorldTransform(node: cc.Node, newParent: cc.Node): void {
        const worldPosition = node.convertToWorldSpaceAR(cc.v2(0, 0));
        const worldScale = this.getNodeWorldScale(node);
        const worldAngle = this.getNodeWorldAngle(node);

        node.parent = newParent;
        node.setPosition(newParent.convertToNodeSpaceAR(worldPosition));

        const parentWorldScale = this.getNodeWorldScale(newParent);
        node.setScale(
            parentWorldScale.x === 0 ? worldScale.x : worldScale.x / parentWorldScale.x,
            parentWorldScale.y === 0 ? worldScale.y : worldScale.y / parentWorldScale.y,
        );
        node.angle = worldAngle - this.getNodeWorldAngle(newParent);
    }

    private restoreHighlightedTargets(): void {
        this.clearPassTargetTouch();

        const states = this.movedTargets.slice().sort((a, b) => a.originalSiblingIndex - b.originalSiblingIndex);
        this.movedTargets = [];

        for (const state of states) {
            const node = state.node;
            if (!node || !cc.isValid(node)) {
                continue;
            }

            if (!state.originalParent || !cc.isValid(state.originalParent)) {
                node.destroy();
                continue;
            }

            node.parent = state.originalParent;
            node.setPosition(state.originalPosition);
            node.setScale(state.originalScaleX, state.originalScaleY);
            node.angle = state.originalAngle;
            node.zIndex = state.originalZIndex;
            node.setSiblingIndex(Math.min(state.originalSiblingIndex, state.originalParent.childrenCount - 1));
        }
    }

    private getNodeWorldScale(node: cc.Node): cc.Vec2 {
        let scaleX = 1;
        let scaleY = 1;
        let current: cc.Node | null = node;
        while (current) {
            scaleX *= current.scaleX;
            scaleY *= current.scaleY;
            current = current.parent;
        }
        return cc.v2(scaleX, scaleY);
    }

    private getNodeWorldAngle(node: cc.Node): number {
        let angle = 0;
        let current: cc.Node | null = node;
        while (current) {
            angle += current.angle;
            current = current.parent;
        }
        return angle;
    }

    private playFingerAnimation(config: GuideCommonFingerConfig, startPos: cc.Vec2): void {
        UIUtil.playShouzhiScaleTween(this.getFingerNode());
        UIUtil.playShouzhiLightQuanTween(this.getFingerLightNode());

        this.fingerRoot.x = startPos.x;
        this.fingerRoot.y = startPos.y;

        if (config.endPos) {
            const endPos = config.endPos;
            cc.tween(this.fingerRoot)
                .repeatForever(
                    cc
                        .tween()
                        .call(() => {
                            this.fingerRoot.x = startPos.x;
                            this.fingerRoot.y = startPos.y;
                        })
                        .delay(0.2)
                        .to(1, { x: endPos.x, y: endPos.y }, { easing: 'sineIn' })
                        .delay(0.2),
                )
                .start();
        }
    }

    private stopFingerAnimation(): void {
        UIUtil.stopShouzhiScaleTween(this.getFingerNode());
        UIUtil.stopShouzhiLightQuanTween(this.getFingerLightNode());
    }

    private setMaskVisible(visible: boolean): void {
        if (!this.maskRoot) {
            return;
        }

        UIUtil.setNodeOpacity(this.maskRoot, visible ? this.maskOpacity : 0);
    }

    private setTalkVisible(visible: boolean): void {
        if (!this.talkRoot) return;

        this.talkRoot.active = visible;
        this.talkBgNode.active = visible;
    }

    private setFingerVisible(visible: boolean): void {
        if (!this.fingerRoot) return;

        this.fingerRoot.active = visible;
    }

    private getFingerNode(): cc.Node | undefined {
        return this.getChildByUrl('fingerRoot/shouzhi');
    }

    private getFingerLightNode(): cc.Node | undefined {
        return this.getChildByUrl('fingerRoot/quan');
    }

    private isCurrentToken(token: number): boolean {
        return token === this.refreshToken && cc.isValid(this, true) && cc.isValid(this.node, true);
    }
}
