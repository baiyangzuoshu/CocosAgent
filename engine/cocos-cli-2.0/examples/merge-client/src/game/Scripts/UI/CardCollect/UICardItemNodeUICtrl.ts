import { ServiceName, ModelName } from '../../Config/Constant';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UICommonNewUICtrl from '../Common/UICommonNewUICtrl';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import { ArtPath } from '../../Config/ArtPath';
import UIUtil from '../Util/UIUtil';

export const enum CardNewLayout {
    Default,
    Pos2,
    Pos3,
}

interface CardNewLayoutState {
    position: cc.Vec3;
    scaleX: number;
    scaleY: number;
}

interface CardItemInitData {
    id: number;
    num: number;
    isNew?: boolean;
    isLight?: boolean;
    newLayout?: CardNewLayout;
}

export default class UICardItemNodeUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;

    private starNode!: cc.Node;
    private collectedStarSpriteFrame: cc.SpriteFrame | null = null;
    private uncollectedStarSpriteFrame: cc.SpriteFrame | null = null;
    private newNode!: cc.Node;
    private newLayoutStates: CardNewLayoutState[] = [];
    private newLayout: CardNewLayout = CardNewLayout.Default;
    private numNode!: cc.Node;
    private iconNode!: cc.Node;

    private lightNode!: cc.Node;

    private bgSprite!: cc.Sprite;
    private collectedBgSpriteFrame: cc.SpriteFrame | null = null;
    private uncollectedBgSpriteFrame: cc.SpriteFrame | null = null;
    private isActive: boolean = false;

    private nameBg!: cc.Sprite;
    private nameNode!: cc.Node;
    private nameNode1!: cc.Node;

    private scanEffect!: cc.Node;
    private scanEffectLoading?: Promise<void>;
    private scanAnimationToken: number = 0;
    private mainAsset!: MainAsset;

    private id: number = 0;
    private num: number = 0;
    private isNew: boolean = false;
    private isLight: boolean = false;
    private suppressNewForLookCard = false;

    private _isViewReady = false;
    private _isDataReady = false;

    onLoad() {
        super.onLoad();

        this.mainAsset = this.node.addComponent(MainAsset);

        this.bgSprite = this.getChildByUrl('bg').getComponent(cc.Sprite);
        const collectedBgSprite = this.getChildByUrl('bgFrame02').getComponent(cc.Sprite);
        const uncollectedBgSprite = this.getChildByUrl('bgFrame01').getComponent(cc.Sprite);
        this.collectedBgSpriteFrame = collectedBgSprite ? collectedBgSprite.spriteFrame : null;
        this.uncollectedBgSpriteFrame = uncollectedBgSprite ? uncollectedBgSprite.spriteFrame : null;
        this.lightNode = this.getChildByUrl('light');

        this.nameBg = this.getChildByUrl('nameBg').getComponent(cc.Sprite);
        this.nameNode = this.getChildByUrl('name');
        this.nameNode1 = this.getChildByUrl('name1');

        this.starNode = this.getChildByUrl('starNode');
        const collectedStarSprite = this.getChildByUrl('starFrame02').getComponent(cc.Sprite);
        const uncollectedStarSprite = this.getChildByUrl('starFrame01').getComponent(cc.Sprite);
        this.collectedStarSpriteFrame = collectedStarSprite ? collectedStarSprite.spriteFrame : null;
        this.uncollectedStarSpriteFrame = uncollectedStarSprite ? uncollectedStarSprite.spriteFrame : null;
        this.newNode = this.getChildByUrl('newNode');
        const newPos2Node = this.getChildByUrl('newPos2');
        const newPos3Node = this.getChildByUrl('newPos3');
        this.newLayoutStates = [
            this.createNewLayoutState(this.newNode),
            this.createNewLayoutState(newPos2Node),
            this.createNewLayoutState(newPos3Node),
        ];
        this.numNode = this.getChildByUrl('numNode');
        // this.iconNode = this.getChildByUrl("iconNode");
        this.iconNode = this.getChildByUrl('icon');

        this._isViewReady = true;
        this.refreshUI();
    }

    public initData(data: CardItemInitData): void {
        const keepCurrentIcon = this._isDataReady && this.isActive;
        this.id = data.id;
        this.num = data.num;
        this.isNew = data.isNew || false;
        this.isLight = data.isLight || false;
        this.newLayout = data.newLayout !== undefined ? data.newLayout : CardNewLayout.Default;
        this.isActive = data.num > 0;

        this._isDataReady = true;
        this.refreshUI(keepCurrentIcon);
    }

    private refreshUI(keepCurrentIcon: boolean = false): void {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        const cfg = this.model.getCardRuntimeConfig(this.id);
        if (cfg) {
            this.updateIcon(cfg.res, cfg.document, keepCurrentIcon);
            this.updateStar(cfg.star);
            this.updateName(cfg.name);
        } else {
            this.clearIcon();
        }

        this.updateBg();
        this.updateNameBg();

        this.applyNewLayout();
        this.updateNew(this.isNew);
        this.updateNum(this.num);
        this.updateLight(this.isLight);
    }

    private createNewLayoutState(node: cc.Node): CardNewLayoutState {
        return {
            position: node.position.clone(),
            scaleX: node.scaleX,
            scaleY: node.scaleY,
        };
    }

    private applyNewLayout(): void {
        if (!this.newNode || !cc.isValid(this.newNode)) {
            return;
        }

        const layout = this.newLayoutStates[this.newLayout] || this.newLayoutStates[CardNewLayout.Default];
        if (!layout) {
            return;
        }

        this.newNode.setPosition(layout.position);
        this.newNode.scaleX = layout.scaleX;
        this.newNode.scaleY = layout.scaleY;
    }

    private playNewAnimation(delay: number): void {
        const newNode = this.getChildByUrl('newNode');
        if (!newNode) {
            return;
        }

        const ctrl = newNode.getComponent(UICommonNewUICtrl) || newNode.addComponent(UICommonNewUICtrl);
        if (ctrl) {
            ctrl.playJumpAnimation(delay);
        }
    }

    private async createScanEffect() {
        const scanNode = this.getChildByUrl('scanNode');
        if (!scanNode || !cc.isValid(scanNode)) {
            return;
        }

        if (this.scanEffect && cc.isValid(this.scanEffect)) {
            return;
        }
        if (this.scanEffectLoading) {
            await this.scanEffectLoading;
            return;
        }

        const loading = this.loadScanEffect(scanNode);
        this.scanEffectLoading = loading;
        await loading;
        if (this.scanEffectLoading === loading) {
            this.scanEffectLoading = undefined;
        }
    }

    private async loadScanEffect(scanNode: cc.Node): Promise<void> {
        const prefab = await this.mainAsset.getPrefab(ArtPath['FX_xinkasg'].path);
        if (!prefab || !cc.isValid(this.node) || !cc.isValid(scanNode)) {
            return;
        }

        if (this.scanEffect && cc.isValid(this.scanEffect)) {
            return;
        }

        const node = cc.instantiate(prefab);
        if (!node) {
            return;
        }
        node.parent = scanNode;
        node.active = false;
        this.scanEffect = node;
    }

    private async playScanAnimation(): Promise<void> {
        const token = ++this.scanAnimationToken;
        if (!this.scanEffect) {
            await this.createScanEffect();
        }

        if (token !== this.scanAnimationToken || !this.scanEffect) {
            return;
        }

        const animation = this.scanEffect.getComponent(cc.Animation);
        if (!animation) return;
        animation.off(cc.Animation.EventType.FINISHED, this.onScanAnimationFinished, this);
        animation.once(cc.Animation.EventType.FINISHED, this.onScanAnimationFinished, this);
        this.scanEffect.active = true;
        animation.play(ArtPath['FX_xinkasg'].clip);
    }

    private onScanAnimationFinished(): void {
        if (!this.scanEffect || !cc.isValid(this.scanEffect)) {
            return;
        }

        this.scanEffect.active = false;
    }

    public checkPlayNewAnimation(): void {
        if (!this.isNew) {
            return;
        }

        this.playNewAnimation(0);
        void this.playScanAnimation();
    }

    public playScanAnimationIfActive(): void {
        if (!this.isActive) {
            return;
        }

        void this.playScanAnimation();
    }

    public playScanAnimationIfNew(): void {
        if (!this.isNew) {
            return;
        }

        void this.playScanAnimation();
    }

    public stopScanAnimation(): void {
        this.scanAnimationToken++;
        if (!this.scanEffect || !cc.isValid(this.scanEffect)) {
            return;
        }

        const animation = this.scanEffect.getComponent(cc.Animation);
        if (animation) {
            animation.stop();
            animation.off(cc.Animation.EventType.FINISHED, this.onScanAnimationFinished, this);
        }
        this.scanEffect.active = false;
    }

    public hideNewForLookCard(): void {
        this.suppressNewForLookCard = true;

        if (!this.newNode || !cc.isValid(this.newNode)) {
            return;
        }

        this.newNode.active = false;
    }

    public showNewForLookCard(): void {
        this.suppressNewForLookCard = false;
        this.newLayout = CardNewLayout.Default;
        this.applyNewLayout();

        if (!this.isNew || !this.newNode || !cc.isValid(this.newNode)) {
            return;
        }

        this.newNode.active = true;
    }

    public playNumPopAnimation(delay: number): void {
        if (!this.numNode || !cc.isValid(this.numNode) || !this.numNode.active) {
            return;
        }

        cc.Tween.stopAllByTarget(this.numNode);
        this.numNode.scale = 0.1;
        cc.tween(this.numNode).delay(delay).to(0.2, { scale: 1.2 }).to(0.1, { scale: 1 }).start();
    }

    private updateBg(): void {
        if (!this.bgSprite || !cc.isValid(this.bgSprite)) {
            return;
        }

        const spriteFrame = this.isActive ? this.collectedBgSpriteFrame : this.uncollectedBgSpriteFrame;
        if (spriteFrame) {
            this.bgSprite.spriteFrame = spriteFrame;
        }
    }

    private updateNameBg(): void {
        if (!this.nameBg || !cc.isValid(this.nameBg)) {
            return;
        }

        this.nameBg.node.active = this.isActive;
    }

    private updateName(name: string): void {
        if (this.nameNode && cc.isValid(this.nameNode)) {
            this.nameNode.active = this.isActive;
            UIUtil.setLabelString(this.nameNode, name);
        }

        if (this.nameNode1 && cc.isValid(this.nameNode1)) {
            this.nameNode1.active = !this.isActive;
            UIUtil.setLabelString(this.nameNode1, name);
        }
    }

    private updateIcon(res: string, document: string, keepCurrentIcon: boolean = false): void {
        if (!this.iconNode || !cc.isValid(this.iconNode)) {
            return;
        }

        if (!this.isActive) {
            this.iconNode.active = false;
            return;
        }

        const iconSp = this.iconNode.getComponent(cc.Sprite);
        if (!iconSp) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            res,
            document,
        );
        if (spriteFrame) {
            iconSp.spriteFrame = spriteFrame;
            this.iconNode.active = true;
            return;
        }

        if (!keepCurrentIcon) {
            this.iconNode.active = false;
        }
    }

    public refreshCardIcon(): void {
        const cfg = this.model.getCardRuntimeConfig(this.id);
        if (cfg) {
            this.updateIcon(cfg.res, cfg.document);
        } else {
            this.clearIcon();
        }
        this.updateBg();
    }

    private clearIcon(): void {
        if (!this.iconNode || !cc.isValid(this.iconNode)) {
            return;
        }

        this.iconNode.active = false;
    }

    private updateStar(star: number): void {
        if (!this.starNode || !cc.isValid(this.starNode)) {
            return;
        }

        const children = this.starNode.children;
        const spriteFrame = this.isActive ? this.collectedStarSpriteFrame : this.uncollectedStarSpriteFrame;

        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (!child || !cc.isValid(child)) {
                continue;
            }

            child.active = i < star;

            // 更新图片
            const starSp = child.getComponent(cc.Sprite);
            if (starSp && spriteFrame) {
                starSp.spriteFrame = spriteFrame;
            }
        }
    }

    private updateNew(isNew: boolean): void {
        if (!this.newNode || !cc.isValid(this.newNode)) {
            return;
        }

        this.newNode.active = isNew && !this.suppressNewForLookCard;
    }

    private updateNum(num: number): void {
        if (!this.numNode || !cc.isValid(this.numNode)) {
            return;
        }

        const extra = num - 1;
        const show = extra >= 1;
        this.numNode.active = show;
        if (!show) {
            return;
        }

        const numLabel = this.numNode.getChildByName('num');
        if (!numLabel) {
            return;
        }
        UIUtil.setLabelString(numLabel, `+${extra}`);
    }

    private updateLight(isLight: boolean): void {
        if (!this.lightNode || !cc.isValid(this.lightNode)) {
            return;
        }

        this.lightNode.active = isLight;
    }
}
