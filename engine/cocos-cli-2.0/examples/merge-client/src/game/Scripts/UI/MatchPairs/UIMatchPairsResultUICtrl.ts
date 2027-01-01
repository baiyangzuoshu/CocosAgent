import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import UILabelText from '../Util/UILabelText';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, LayerZIndex, HapticStyle, SoundID } from '../../Config/Constant';

interface PlayOneElementFlyToTargetData {
    node: cc.Node;
    delay?: number;
    refreshScoreOnArrive?: boolean;
    playBurstEffectOnArrive?: boolean;
}

export default class UIMatchPairsResultUICtrl extends UIComponent {
    private static readonly ElementEnterOffsetY = 260;
    private static readonly MaxDisplayElementCount = 9;
    private static readonly ElementExitFlyDuration = 0.16;
    private static readonly ElementExitFlyStagger = 0.1;
    private static readonly ElementExitBurstEffectFallbackDuration = 0.7;

    private mask!: cc.Node;
    private rootNode!: cc.Node;
    private closeNode!: cc.Node;
    private maskTouch!: cc.Node;
    // 消除数据
    private eliminateElements: number[] = [];
    private flyWorldPos: cc.Vec2 = cc.v2(0, 0);
    public flyScale: number = 1;
    // 位置数据
    private posList: cc.Vec2[] = [];
    private element!: cc.Node;
    private elementNum!: cc.Node;
    private elementNode!: cc.Node;
    private bgEffect!: cc.Node;
    private elementExitBurstEffectPrefab: cc.Prefab | null = null;
    private posNode!: cc.Node;

    private elementNodes: cc.Node[] = [];

    private effectNode!: cc.Node;
    private titleNode!: cc.Node;
    private elementRootNode!: cc.Node;
    private descNode!: cc.Node;
    private numNode!: cc.Node;
    private tipNode!: cc.Node;
    private boxBg!: cc.Node;

    private _isDataReady = false;
    private _isViewReady = false;

    private _isEnterAnimationPlaying = false;
    private _isClosing = false;

    private mainAsset!: MainAsset;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);

        this.node.active = false;

        this.mask = this.getChildByUrl('mask');
        this.rootNode = this.getChildByUrl('root');
        this.closeNode = this.getChildByUrl('root/closeNode');
        this.maskTouch = this.getChildByUrl('root/maskTouch');

        this.elementNode = this.getChildByUrl('root/elementRootNode/elementNode');
        this.element = this.getChildByUrl('root/elementRootNode/elementNode/element');
        this.elementNum = this.getChildByUrl('root/num');
        this.posNode = this.getChildByUrl('root/elementRootNode/posNode');

        this.effectNode = this.getChildByUrl('root/effectNode');
        this.titleNode = this.getChildByUrl('root/titleNode');
        this.elementRootNode = this.getChildByUrl('root/elementRootNode');
        this.descNode = this.getChildByUrl('root/desc');
        this.numNode = this.getChildByUrl('root/num');
        this.tipNode = this.getChildByUrl('root/tip');
        this.boxBg = this.getChildByUrl('root/elementRootNode/boxBg');

        this.closeNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseBtn, this);
        this.maskTouch.on(cc.Node.EventType.TOUCH_END, this.onMaskTouchEnd, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);

        this.initPosMap();
        this.prepareEnterAnimation();
        this._isViewReady = true;
        this.refreshUI();
        void this.loadElementAtlas();
        this.loadPresentationResources();
    }

    private async loadElementAtlas(): Promise<void> {
        const atlas = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
            PlistConfig.matchPairs.name,
        );
        if (
            !atlas ||
            !cc.isValid(atlas) ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(this.elementNode, true) ||
            this._isClosing
        ) {
            return;
        }

        const displayElements = this.eliminateElements.slice(-UIMatchPairsResultUICtrl.MaxDisplayElementCount);
        this.elementNodes.forEach((node, index) => {
            const id = displayElements[index];
            if (id !== undefined && cc.isValid(node, true)) {
                this.updateElementNodeSprite(node, id);
            }
        });
    }

    private loadPresentationResources(): void {
        void this.initEffect();
        void this.initElementExitBurstEffect();
    }

    private async initEffect() {
        if (GameBoardEffect.isEffectDisabled()) {
            return;
        }

        if (this.bgEffect) {
            return;
        }

        const effectNode = this.getChildByUrl('root/effectNode');
        if (!effectNode) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_kazujiqi'].path);
        if (!effectPrefab || !cc.isValid(this.node, true) || !cc.isValid(effectNode, true) || this._isClosing) {
            return;
        }

        const effect = cc.instantiate(effectPrefab);
        effect.parent = effectNode;
        this.bgEffect = effect;

        if (this._isEnterAnimationPlaying) {
            this.playBgEffectAnimation();
        }
    }

    private async initElementExitBurstEffect(): Promise<void> {
        if (this.elementExitBurstEffectPrefab) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_xingguangzhakai'].path);
        if (!effectPrefab || !cc.isValid(this.node, true)) {
            return;
        }

        this.elementExitBurstEffectPrefab = effectPrefab;
    }

    private onActivityEnd() {
        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsResult);
    }

    // 获取位置
    private getElementPos(index: number) {
        const _index = (index - 1) % this.posList.length;
        return this.posList[_index];
    }

    private createElementNode(id: number) {
        const node = cc.instantiate(this.element);
        node.active = true;

        this.updateElementNodeSprite(node, id);

        return node;
    }

    private updateElementNodeSprite(node: cc.Node, id: number): void {
        if (node.name === id.toString()) {
            return;
        }

        const sprite = node.getComponent(cc.Sprite);
        if (!sprite) {
            return;
        }

        const tbLotteryData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryData(id);
        if (!tbLotteryData) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            tbLotteryData.res.toString(),
            PlistConfig.matchPairs.name,
        );
        if (!spriteFrame) {
            return;
        }
        sprite.spriteFrame = spriteFrame;
        node.name = id.toString();
    }

    private updateElementNodes() {
        const displayElements = this.eliminateElements.slice(-UIMatchPairsResultUICtrl.MaxDisplayElementCount);
        const displayCount = displayElements.length;
        const totalCount = this.eliminateElements.length;

        for (let i = 0; i < displayCount; i++) {
            let node = this.elementNodes[i];
            if (!node) {
                node = this.createElementNode(displayElements[i]);
                node.parent = this.elementNode;
                this.elementNodes.push(node);
                node.zIndex = LayerZIndex.MatchPairsElementBase + i;
            }

            node.active = true;
            this.updateElementNodeSprite(node, displayElements[i]);
            const pos = this.getElementPos(totalCount - displayCount + i + 1);
            node.position = new cc.Vec3(pos.x, pos.y, 0);
        }

        for (let i = displayElements.length; i < this.elementNodes.length; i++) {
            this.elementNodes[i].active = false;
        }
    }

    private initPosMap() {
        this.posList = [];

        if (!this.posNode) {
            return;
        }

        for (let i = 0; i < this.posNode.children.length; i++) {
            const child = this.posNode.children[i];
            const worldPos = child.convertToWorldSpaceAR(cc.v2(0, 0));
            const localPos = this.elementNode.convertToNodeSpaceAR(worldPos);
            this.posList.push(new cc.Vec2(localPos.x, localPos.y));
        }
    }

    initData(data: { eliminateElements: number[]; flyWorldPos: cc.Vec2; flyScale: number }): boolean {
        if (!this._isViewReady || !cc.isValid(this.node, true)) {
            return false;
        }
        this.eliminateElements = data.eliminateElements;
        this.flyWorldPos = data.flyWorldPos;
        this.flyScale = data.flyScale;

        this._isDataReady = true;
        this.refreshUI();
        return true;
    }
    private refreshUI() {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        this.updateElementNum();
        this.updateElementNodes();

        if (!this._isEnterAnimationPlaying) {
            this._isEnterAnimationPlaying = true;
            this.playEnterAnimation();
        }
    }

    private prepareEnterAnimation(): void {
        this.effectNode.active = false;
        this.titleNode.active = false;
        this.elementRootNode.active = false;
        this.descNode.active = false;
        this.numNode.active = false;
        this.tipNode.active = false;
        this.closeNode.active = false;
    }

    private playEnterAnimation(): void {
        this.node.active = true;

        if (!this.rootNode || !cc.isValid(this.rootNode)) {
            return;
        }

        UIBlankCloseGuard.protect(this.node);
        let delay = 0;
        DataManager.getInstance().playVibrateShort(HapticStyle.Heavy);
        SoundManager.Instance.PlaySound(SoundID.activityCelebrate);
        this.playBgEffectAnimation(delay);
        this.playElementRootEnterAnimation(delay);
        delay += 0.44;
        this.playTitleEnterAnimation(delay);
        delay += 0.2;
        this.playDescEnterAnimation(delay);
        delay += 0.2;
        this.playNumEnterAnimation(delay);
        delay += 0.4;
        this.playTipEnterAnimation(delay);
        delay += 0.4;
        this.playCloseNodeEnterAnimation(delay);
    }

    private playBgEffectAnimation(delay: number = 0): void {
        if (GameBoardEffect.isEffectDisabled()) {
            if (this.effectNode && cc.isValid(this.effectNode)) {
                this.effectNode.active = false;
            }
            return;
        }

        const play = () => {
            if (!this.effectNode || !cc.isValid(this.effectNode)) {
                return;
            }

            this.effectNode.active = true;

            const effect = this.bgEffect;
            if (!effect || !cc.isValid(effect)) {
                return;
            }

            effect.active = true;
            this.resetEffectParticles(effect);

            const anim = effect.getComponent(cc.Animation);
            if (!anim) {
                return;
            }

            anim.stop();
            const clipName = ArtPath['FX_kazujiqi'].clip;
            if (clipName && anim.getAnimationState(clipName)) {
                anim.play(clipName);
                return;
            }

            anim.play();
        };

        if (delay <= 0) {
            play();
            return;
        }

        this.scheduleOnce(play, delay);
    }

    private resetEffectParticles(node: cc.Node): void {
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private playElementRootEnterAnimation(delay: number): void {
        const node = this.elementRootNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        const endPos = node.getPosition();
        node.active = true;
        node.setPosition(endPos.x, endPos.y + UIMatchPairsResultUICtrl.ElementEnterOffsetY);
        node.scaleX = 1;
        node.scaleY = 1;

        cc.Tween.stopAllByTarget(node);
        cc.tween(node)
            .delay(delay)
            .to(
                0.2,
                {
                    position: cc.v3(endPos.x, endPos.y, 0),
                },
                { easing: 'sineIn' },
            )
            .to(
                0.08,
                {
                    scaleX: 1.1,
                    scaleY: 0.9,
                },
                { easing: 'quadOut' },
            )
            .to(
                0.08,
                {
                    scaleX: 0.9,
                    scaleY: 1.1,
                },
                { easing: 'quadOut' },
            )
            .to(
                0.08,
                {
                    scaleX: 1,
                    scaleY: 1,
                },
                { easing: 'backOut' },
            )
            .start();
    }

    private playTitleEnterAnimation(delay: number): void {
        const node = this.titleNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.active = true;

        UIAnimationUtil.playFadeScaleAnimation({
            node,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.2,
                },
                {
                    scale: 1,
                    duration: 0.2,
                },
            ],
            delay,
        });
    }

    private playDescEnterAnimation(delay: number): void {
        const node = this.descNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.active = true;

        UIAnimationUtil.playFadeScaleAnimation({
            node,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.2,
                },
                {
                    scale: 1,
                    duration: 0.2,
                },
            ],
            delay,
        });
    }

    private playNumEnterAnimation(delay: number): void {
        const node = this.numNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.active = true;

        UIAnimationUtil.playFadeScaleAnimation({
            node,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.2,
                },
                {
                    scale: 1,
                    duration: 0.2,
                },
            ],
            delay,
        });
    }

    private playTipEnterAnimation(delay: number): void {
        const node = this.tipNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.active = true;

        UIAnimationUtil.playFadeScaleAnimation({
            node,
            initialScale: 0,
            steps: [
                {
                    scale: 1.2,
                    duration: 0.2,
                },
                {
                    scale: 1,
                    duration: 0.2,
                },
            ],
            delay,
        });
    }

    private playCloseNodeEnterAnimation(delay: number): void {
        const node = this.closeNode;
        if (!node || !cc.isValid(node)) {
            return;
        }

        this.scheduleOnce(() => {
            if (node && cc.isValid(node) && !this._isClosing) {
                node.active = true;
            }
        }, delay);
    }

    private playExitAnimation(): void {
        if (this._isClosing) {
            return;
        }

        this._isClosing = true;
        if (this.mask && cc.isValid(this.mask)) {
            this.mask.active = false;
        }
        if (this.closeNode && cc.isValid(this.closeNode)) {
            this.closeNode.active = false;
        }
        if (this.maskTouch && cc.isValid(this.maskTouch)) {
            this.maskTouch.active = false;
        }

        Promise.all([
            this.playExitFadeOutAnimation(this.effectNode),
            this.playExitFadeOutAnimation(this.titleNode),
            this.playExitFadeOutAnimation(this.descNode),
            this.playExitFadeOutAnimation(this.numNode),
            this.playExitFadeOutAnimation(this.tipNode),
            this.playExitFadeOutAnimation(this.boxBg),
        ]).then(() => {
            if (!cc.isValid(this.node)) {
                return;
            }

            this.playElementNodesFlyToTarget().then(() => {
                this.closeResultUI();
            });
        });
    }

    private playExitFadeOutAnimation(node: cc.Node): Promise<void> {
        if (!node || !cc.isValid(node) || !node.active) {
            return Promise.resolve();
        }

        return UIAnimationUtil.playFadeOutAnimationAsync({
            node,
            duration: 0.2,
            startOpacity: node.opacity,
            endOpacity: 0,
            hideOnComplete: true,
        });
    }

    private playElementNodesFlyToTarget(): Promise<void> {
        const flyNodes = this.elementNodes.filter(node => node && cc.isValid(node) && node.active);
        if (flyNodes.length <= 0) {
            return Promise.resolve();
        }

        const flyTasks = flyNodes.map((node, index) => {
            return this.playOneElementFlyToTarget({
                node,
                delay: index * UIMatchPairsResultUICtrl.ElementExitFlyStagger,
                refreshScoreOnArrive: index === 0,
                playBurstEffectOnArrive: true,
            });
        });
        return Promise.all(flyTasks).then(() => undefined);
    }

    private playOneElementFlyToTarget(data: PlayOneElementFlyToTargetData): Promise<void> {
        const { node, delay = 0, refreshScoreOnArrive = false, playBurstEffectOnArrive = false } = data;
        return new Promise(resolve => {
            if (!node || !cc.isValid(node) || !node.parent || !cc.isValid(node.parent)) {
                resolve();
                return;
            }

            const targetPos = node.parent.convertToNodeSpaceAR(this.flyWorldPos);
            cc.Tween.stopAllByTarget(node);
            cc.tween(node)
                .delay(delay)
                .to(
                    UIMatchPairsResultUICtrl.ElementExitFlyDuration,
                    {
                        position: cc.v3(targetPos.x, targetPos.y, 0),
                        scale: 0,
                    },
                    { easing: 'quadIn' },
                )
                .call(() => {
                    if (cc.isValid(node)) {
                        node.active = false;
                    }
                    if (refreshScoreOnArrive) {
                        this.emitUI(UIEventName.UIMatchPairs_refreshScore, null);
                    }

                    if (playBurstEffectOnArrive) {
                        this.playElementExitBurstEffectAtWorldPos(this.flyWorldPos).then(() => {
                            resolve();
                        });
                        return;
                    }

                    resolve();
                })
                .start();
        });
    }

    private playElementExitBurstEffectAtWorldPos(worldPos: cc.Vec2, delay: number = 0): Promise<void> {
        return new Promise(resolve => {
            const play = () => {
                if (!this.elementExitBurstEffectPrefab || !this.elementNode || !cc.isValid(this.elementNode)) {
                    resolve();
                    return;
                }

                const effectNode = cc.instantiate(this.elementExitBurstEffectPrefab);
                const localPos = this.elementNode.convertToNodeSpaceAR(worldPos);
                effectNode.parent = this.elementNode;
                effectNode.setPosition(localPos.x, localPos.y);
                effectNode.angle = Math.random() * 360;
                effectNode.zIndex = LayerZIndex.MatchPairsEffect;
                effectNode.opacity = 255;
                effectNode.active = true;

                let finished = false;
                const finish = () => {
                    if (finished) {
                        return;
                    }

                    finished = true;
                    if (cc.isValid(effectNode)) {
                        effectNode.destroy();
                    }
                    resolve();
                };

                const anim = effectNode.getComponent(cc.Animation);
                if (!anim) {
                    finish();
                    return;
                }

                anim.stop();
                const clipName = ArtPath['FX_xingguangzhakai'].clip;
                const state = clipName && anim.getAnimationState(clipName) ? anim.play(clipName) : anim.play();
                this.resetEffectParticles(effectNode);

                if (!state) {
                    finish();
                    return;
                }

                anim.once('finished', finish, this);
                const duration =
                    state.duration > 0
                        ? state.duration
                        : UIMatchPairsResultUICtrl.ElementExitBurstEffectFallbackDuration;
                this.scheduleOnce(finish, duration + 0.05);
            };

            if (delay <= 0) {
                play();
                return;
            }

            this.scheduleOnce(play, delay);
        });
    }

    private closeResultUI(): void {
        if (!cc.isValid(this.node)) {
            return;
        }

        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsResult);
        this.emitUI(UIEventName.UIMatchPairs_playGameOverAnimation);
    }

    private updateElementNum() {
        UIUtil.setLabelString(this.elementNum, UILabelText.formatQuantity(this.eliminateElements.length));
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UIMatchPairsResult)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(event?: cc.Event.EventTouch) {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        if (
            this._isClosing ||
            !this.closeNode ||
            !cc.isValid(this.closeNode, true) ||
            !this.closeNode.activeInHierarchy
        ) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.playExitAnimation();
    }

    private onMaskTouchEnd(event: cc.Event.EventTouch) {
        event.stopPropagation();
    }

    protected onDestroy(): void {
        this.unscheduleAllCallbacks();
        if (this.rootNode && cc.isValid(this.rootNode)) {
            for (const child of this.rootNode.children) {
                cc.Tween.stopAllByTarget(child);
            }
        }
        if (this.closeNode) {
            this.closeNode.off(cc.Node.EventType.TOUCH_END, this.onClickCloseBtn, this);
        }
        if (this.maskTouch) {
            this.maskTouch.off(cc.Node.EventType.TOUCH_END, this.onMaskTouchEnd, this);
        }
        super.onDestroy();
    }
}
