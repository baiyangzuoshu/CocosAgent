import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MatchPairsDataModel from '../../DataModel/MatchPairsDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import GuideCommonHost from '../Guide/GuideCommonHost';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, ModelName, SoundID, GuideType } from '../../Config/Constant';

export type MatchPairsSelectLuckyData = {
    sweep?: boolean;
    targetWorldPos?: cc.Vec2;
    targetScale?: number;
    targetAngle?: number;
};

export default class UIMatchPairsSelectLuckyUICtrl extends UIComponent {
    private static readonly DefaultLuckyElementID = 5;
    private static readonly LuckyElementStorageKey = 'MatchPairsLuckyElement';
    private static readonly ExitFadeDuration = 0.2;
    private static readonly SelectedMoveDuration = 0.25;
    private matchPairsData!: MatchPairsDataModel;
    private luckyElement: number = 0;
    private sweep = false;
    private targetWorldPos?: cc.Vec2;
    private targetScale: number = 1;
    private targetAngle: number = 0;
    private luckyElementRootNode!: cc.Node;
    private bgEffectNode!: cc.Node;
    private selectTarget!: cc.Node;
    private selectSprite!: cc.Sprite;
    private isClosing = false;
    private isRequesting = false;

    private grayNode!: cc.Node;
    private normalNode!: cc.Node;

    private titleNode!: cc.Node;

    private confirmBtnTitle!: cc.Node;
    private confirmBtnGrayTitle!: cc.Node;
    private confirmBtn!: cc.Node;

    private bg!: cc.Node;
    private mask!: cc.Node;

    private selectSpritePos: cc.Vec2 = new cc.Vec2(0, 4);

    private mainAsset!: MainAsset;
    private guideHost!: GuideCommonHost;

    private isPreparingConfirmGuide = false;
    private hasPreparedConfirmGuide = false;

    async onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.guideHost = this.node.getComponent(GuideCommonHost) || this.node.addComponent(GuideCommonHost);

        this.node.active = false;
        const model = DataManager.getInstance().getModel<MatchPairsDataModel>(ModelName.MatchPairsData);
        if (model) {
            this.matchPairsData = model;
        }

        this.mask = this.getChildByUrl('mask');
        this.bg = this.getChildByUrl('root/bg');
        this.luckyElementRootNode = this.getChildByUrl('root/elementNode');
        this.bgEffectNode = this.getChildByUrl('root/bgEffectNode');
        this.titleNode = this.getChildByUrl('root/title');
        this.confirmBtn = this.getChildByUrl('root/confimBtn');
        this.confirmBtnTitle = this.getChildByUrl('root/confimBtn/title');
        this.confirmBtnGrayTitle = this.getChildByUrl('root/confimBtn/title2');

        this.grayNode = this.getChildByUrl('root/confimBtn/gray');
        this.normalNode = this.getChildByUrl('root/confimBtn/normal');

        this.selectSprite = this.getChildByUrl('root/selectSprite').getComponent(cc.Sprite);

        this.AddButtonListener('root/confimBtn', this.onClickConfirmBtn, this);

        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_roleLotterySuccess, this.onRoleLotterySuccess, this);
        this.addUIEventListener(UIEventName.UIMatchPairs_roleLotteryFailed, this.onRoleLotteryFailed, this);

        this.initSelectLuckyElement();
        void this.refreshLuckyElementIcons();
        this.selectLuckyElement(this.getStoredLuckyElementID(), false);
        await this.initBgEffect();

        const confirmGuidePrepared = await this.prepareConfirmGuide(false);

        this.updateConfirmBtn();

        this.node.active = true;

        await this.playEnterAnimation();
        if (!cc.isValid(this.node) || this.isClosing) {
            return;
        }

        if (confirmGuidePrepared) {
            this.guideHost.showGuide();
        }
    }

    public initData(data?: MatchPairsSelectLuckyData): void {
        this.sweep = data?.sweep ?? false;
        if (data?.targetWorldPos) {
            this.targetWorldPos = new cc.Vec2(data.targetWorldPos.x, data.targetWorldPos.y);
        }
        this.targetScale = data?.targetScale ?? 1;
        this.targetAngle = data?.targetAngle ?? 0;
    }

    private async playEnterAnimation(): Promise<void> {
        this.prepareEnterNode(this.luckyElementRootNode);
        this.prepareEnterNode(this.titleNode);
        this.prepareEnterNode(this.confirmBtn);
        this.prepareLuckyElementChildrenEnter();

        await Promise.all([
            this.playElementEnterAnimation(),
            this.playLuckyElementChildrenEnter(),
            this.playTitleEnterAnimation(),
            this.playConfirmBtnEnterAnimation(),
        ]);
    }

    private prepareEnterNode(node?: cc.Node): void {
        if (!node || !cc.isValid(node)) {
            return;
        }

        node.active = false;
    }

    private prepareLuckyElementChildrenEnter(): void {
        if (!this.luckyElementRootNode || !cc.isValid(this.luckyElementRootNode)) {
            return;
        }

        for (const child of this.luckyElementRootNode.children) {
            child.active = false;
        }
    }

    private playLuckyElementChildrenEnter(): Promise<void> {
        const groups = [
            [0, 1, 2, 3, 6],
            [4, 5],
            [7, 8],
        ];

        if (!this.luckyElementRootNode || !cc.isValid(this.luckyElementRootNode) || groups.length === 0) {
            return Promise.resolve();
        }

        return new Promise(resolve => {
            let remaining = groups.length;
            for (let i = 0; i < groups.length; i++) {
                this.scheduleOnce(
                    () => {
                        this.setLuckyElementChildrenActive(groups[i], true);
                        remaining--;
                        if (remaining === 0) {
                            resolve();
                        }
                    },
                    (i + 1) * 0.1,
                );
            }
        });
    }

    private setLuckyElementChildrenActive(indexes: number[], active: boolean): void {
        if (!this.luckyElementRootNode || !cc.isValid(this.luckyElementRootNode)) {
            return;
        }

        for (const index of indexes) {
            const child = this.luckyElementRootNode.children[index];
            if (child) {
                child.active = active;
            }
        }
    }

    private playElementEnterAnimation(): Promise<void> {
        const node = this.luckyElementRootNode;
        if (!node || !cc.isValid(node)) {
            return Promise.resolve();
        }

        return UIAnimationUtil.playFadeScaleAnimationAsync({
            node,
            initialScale: 1,
            steps: [
                { scale: 1.2, duration: 0.15 },
                { scale: 1, duration: 0.15 },
            ],
            startOpacity: 0,
            endOpacity: 255,
        });
    }

    private playTitleEnterAnimation(): Promise<void> {
        const node = this.titleNode;
        if (!node || !cc.isValid(node)) {
            return Promise.resolve();
        }

        return UIAnimationUtil.playFadeScaleAnimationAsync({
            node,
            initialScale: 1,
            steps: [
                { scale: 1.2, duration: 0.15 },
                { scale: 1, duration: 0.15 },
            ],
            delay: 0.1,
            startOpacity: 0,
            endOpacity: 255,
        });
    }

    private playConfirmBtnEnterAnimation(): Promise<void> {
        const node = this.confirmBtn;
        if (!node || !cc.isValid(node)) {
            return Promise.resolve();
        }

        return UIAnimationUtil.playFadeScaleAnimationAsync({
            node,
            initialScale: 1,
            steps: [
                { scale: 1.2, duration: 0.15 },
                { scale: 1, duration: 0.15 },
            ],
            delay: 0.4,
            startOpacity: 0,
            endOpacity: 255,
        });
    }

    private async initBgEffect() {
        if (!this.bgEffectNode || !cc.isValid(this.bgEffectNode)) {
            return;
        }

        this.bgEffectNode.active = false;
        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_tongyongxzg'].path);
        if (!effectPrefab || !cc.isValid(this.node) || !cc.isValid(this.bgEffectNode)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        effectNode.parent = this.bgEffectNode;

        const animation = effectNode.getComponent(cc.Animation);
        const clipName = ArtPath['FX_tongyongxzg'].clip;
        if (animation && clipName && animation.getAnimationState(clipName)) {
            animation.play(clipName);
        }

        this.updateSelectEffect(this.selectTarget);
    }

    // 初始化选择幸运色界面
    private initSelectLuckyElement() {
        // 读取配置表
        const tbLottery = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLottery();

        tbLottery.forEach(v => {
            const elementNode = this.luckyElementRootNode.children[v.id - 1];
            if (elementNode) {
                elementNode.on(cc.Node.EventType.TOUCH_END, this.onClickLuckyElement, this);
                elementNode.name = `${v.id}`;
            }
        });
    }

    private async refreshLuckyElementIcons(): Promise<void> {
        const atlasManager = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const atlas = await atlasManager.loadSpriteAtlasByDocument(PlistConfig.matchPairs.name);
        if (
            !atlas ||
            !cc.isValid(atlas) ||
            !cc.isValid(this, true) ||
            !cc.isValid(this.node, true) ||
            !cc.isValid(this.luckyElementRootNode, true) ||
            this.isClosing
        ) {
            return;
        }

        ServiceLocator.get<IJsonService>(ServiceName.Json)
            .getTbLottery()
            .forEach(v => {
                const elementNode = this.luckyElementRootNode.children[v.id - 1];
                const icon = elementNode?.getChildByName('icon')?.getComponent(cc.Sprite);
                const spriteFrame = atlasManager.getSpriteFrame(v.res.toString(), PlistConfig.matchPairs.name);
                if (icon && spriteFrame) {
                    icon.spriteFrame = spriteFrame;
                }
            });
    }

    start() {}

    private updateSelectSprite(id: number) {
        this.selectSprite.node.active = id > 0;
        if (id <= 0) {
            return;
        }

        const parent = this.luckyElementRootNode.children[id - 1];
        if (!parent) {
            return;
        }

        this.selectSprite.node.parent = parent;
        this.selectSprite.node.position = cc.v3(this.selectSpritePos.x, this.selectSpritePos.y, 0);
    }

    private async onClickLuckyElement(event: cc.Event.EventTouch) {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.selectTarget === event.target) {
            return;
        }

        this.selectLuckyElement(parseInt(event.target.name, 10), true);

        await this.tryShowConfirmGuide();
    }

    private selectLuckyElement(id: number, playAnimation: boolean): void {
        const target = this.luckyElementRootNode.children[id - 1];
        if (!target) {
            return;
        }

        if (this.selectTarget) {
            cc.Tween.stopAllByTarget(this.selectTarget);
            cc.tween(this.selectTarget).to(0.1, { scale: 1.0 }, { easing: 'quadOut' }).start();
        }

        this.selectTarget = target;

        this.luckyElement = id;
        this.updateSelectSprite(this.luckyElement);
        this.updateSelectEffect(target);

        cc.Tween.stopAllByTarget(target);
        target.scale = playAnimation ? 1.0 : 1.2;
        if (playAnimation) {
            cc.tween(target)
                .to(0.12, { scale: 1.28 }, { easing: 'quadOut' })
                .to(0.08, { scale: 1.2 }, { easing: 'backOut' })
                .start();
        }

        this.updateConfirmBtn();
    }

    private getStoredLuckyElementID(): number {
        const storageKey = this.getLuckyElementStorageKey();
        const storedID = Number(localStorage.getItem(storageKey));
        const isValidStoredID =
            Number.isInteger(storedID) && storedID > 0 && !!this.luckyElementRootNode.children[storedID - 1];

        return isValidStoredID ? storedID : UIMatchPairsSelectLuckyUICtrl.DefaultLuckyElementID;
    }

    private saveLuckyElement(id: number): void {
        if (id <= 0 || !this.luckyElementRootNode.children[id - 1]) {
            return;
        }

        localStorage.setItem(this.getLuckyElementStorageKey(), id.toString());
    }

    private getLuckyElementStorageKey(): string {
        const roleID = PlayerManager.getInstance().role_id;
        return `${UIMatchPairsSelectLuckyUICtrl.LuckyElementStorageKey}_${roleID}`;
    }

    private async tryShowConfirmGuide(): Promise<void> {
        if (this.luckyElement <= 0 || this.isPreparingConfirmGuide || this.hasPreparedConfirmGuide) {
            return;
        }

        await this.prepareConfirmGuide(true);
    }

    private async prepareConfirmGuide(showImmediately: boolean): Promise<boolean> {
        if (this.isPreparingConfirmGuide || this.hasPreparedConfirmGuide) {
            return this.hasPreparedConfirmGuide;
        }

        this.isPreparingConfirmGuide = true;

        try {
            const prepared = await this.guideHost.tryPrepareGuide({
                id: GuideType.MatchPairs1,
                subId: 1,
                showImmediately,
            });

            if (prepared) {
                this.hasPreparedConfirmGuide = true;
            }
            return prepared;
        } finally {
            this.isPreparingConfirmGuide = false;
        }
    }

    // 刷新按钮
    private updateConfirmBtn() {
        const isSelected = this.luckyElement > 0;

        this.grayNode.active = !isSelected;
        this.normalNode.active = isSelected;
        this.confirmBtnTitle.active = isSelected;
        this.confirmBtnGrayTitle.active = !isSelected;
    }

    private onClickConfirmBtn(_btn: cc.Button) {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.isClosing || this.isRequesting) {
            return;
        }

        if (this.luckyElement <= 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请选择一个幸运色' });
            return;
        }

        if (!this.matchPairsData) {
            return;
        }

        this.isRequesting = true;
        this.matchPairsData.requestRoleLottery(this.luckyElement, this.sweep);
    }

    private onRoleLotterySuccess() {
        if (this.isClosing) {
            return;
        }

        this.isRequesting = false;
        this.saveLuckyElement(this.matchPairsData.main);
        this.playExitAnimation(() => {
            UIManager.Instance.DestroyUIView(UIName.UIMatchPairsSelectLucky);
            this.emitUI(UIEventName.UIMatchPairs_confirmLuckyElement, null);
        });
    }

    private onRoleLotteryFailed() {
        this.isRequesting = false;
    }

    private onActivityEnd() {
        UIManager.Instance.DestroyUIView(UIName.UIMatchPairsSelectLucky);
    }

    private updateSelectEffect(target?: cc.Node): void {
        if (!this.bgEffectNode || !cc.isValid(this.bgEffectNode)) {
            return;
        }

        if (!target || !cc.isValid(target)) {
            this.bgEffectNode.active = false;
            return;
        }

        this.bgEffectNode.active = true;
        this.bgEffectNode.parent = target;
        this.bgEffectNode.setPosition(0, 0);
        this.bgEffectNode.setSiblingIndex(0);
    }

    private playExitAnimation(onComplete: () => void): void {
        if (this.isClosing) {
            return;
        }

        this.isClosing = true;
        this.playExitFadeAnimation();
        this.scheduleOnce(() => {
            this.playSelectedElementMoveAnimation(onComplete);
        }, UIMatchPairsSelectLuckyUICtrl.ExitFadeDuration);
    }

    private playExitFadeAnimation(): void {
        this.playFadeOutIfActive(this.mask);
        this.playFadeOutIfActive(this.bg);
        this.playFadeOutIfActive(this.titleNode);
        this.playFadeOutIfActive(this.confirmBtn);

        if (!this.luckyElementRootNode || !cc.isValid(this.luckyElementRootNode)) {
            return;
        }

        for (const child of this.luckyElementRootNode.children) {
            if (child !== this.selectTarget) {
                this.playFadeOutIfActive(child);
            }
        }
    }

    private playFadeOutIfActive(node?: cc.Node): void {
        if (!node || !cc.isValid(node) || !node.active) {
            return;
        }

        UIAnimationUtil.playFadeOutAnimation({
            node,
            duration: UIMatchPairsSelectLuckyUICtrl.ExitFadeDuration,
            startOpacity: 255,
            endOpacity: 0,
            hideOnComplete: true,
        });
    }

    private playSelectedElementMoveAnimation(onComplete: () => void): void {
        const selectedNode = this.selectTarget;
        if (!selectedNode || !cc.isValid(selectedNode) || !this.targetWorldPos) {
            onComplete();
            return;
        }

        const currentWorldPos = selectedNode.convertToWorldSpaceAR(cc.v2(0, 0));
        selectedNode.parent = this.node;
        selectedNode.setPosition(this.node.convertToNodeSpaceAR(currentWorldPos));
        selectedNode.setSiblingIndex(this.node.children.length - 1);

        const targetLocalPos = this.node.convertToNodeSpaceAR(this.targetWorldPos);
        cc.Tween.stopAllByTarget(selectedNode);
        cc.tween(selectedNode)
            .to(UIMatchPairsSelectLuckyUICtrl.SelectedMoveDuration, {
                position: cc.v3(targetLocalPos.x, targetLocalPos.y, 0),
                scale: this.targetScale,
                angle: this.targetAngle,
            })
            .call(() => {
                onComplete();
            })
            .start();
    }

    // update (dt) {}
}
