import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import type { CardCollectionOpenData, CardCollectionOpenShow } from '../../Config/types';
import UICardItemNodeUICtrl from './UICardItemNodeUICtrl';
import UIUtil from '../Util/UIUtil';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, ModelName, CardCollectOpenState, SoundID, HapticStyle } from '../../Config/Constant';

const ANI_CONFIG_4 = {
    scale: 0.66,
    offsetX: 314,
    offsetY: 340,
};

const ANI_CONFIG_9 = {
    scale: 0.508,
    offsetX: 223.2,
    offsetY: 264,
};

/** 相对中心的列/行系数，最终坐标 = center + col * offsetX, center + row * offsetY */
type GridCell = readonly [col: number, row: number];

interface CellsToPositionsData {
    cells: readonly GridCell[];
    offsetX: number;
    offsetY: number;
    centerPos: cc.Vec3;
}

type CardPackageEffectGroup = {
    quality: number;
    bgName: string;
    openName: string;
    bgEffect: cc.Node | null;
    openEffect: cc.Node | null;
};

type BaseSpriteAtlasState = {
    loaded: boolean;
    promise: Promise<boolean> | null;
    retention?: SpriteAtlasRetention;
};

type OpenResourceState = {
    key: string;
    promise: Promise<void> | null;
    generation: number;
    activeAtlasRetentions: Set<SpriteAtlasRetention>;
    atlasRetentions: Map<string, SpriteAtlasRetention>;
};

/** 4 宫格：最多 2x2，col/row 用 ±0.5 表示半格 */
const LAYOUT_4: Record<number, readonly GridCell[]> = {
    1: [[0, 0]],
    2: [
        [-0.5, 0],
        [0.5, 0],
    ],
    3: [
        [-0.5, 0.5],
        [0.5, 0.5],
        [0, -0.5],
    ],
    4: [
        [-0.5, 0.5],
        [0.5, 0.5],
        [-0.5, -0.5],
        [0.5, -0.5],
    ],
};

/** 9 宫格：3x3 内居中排布，不足 9 张时保持视觉居中 */
const LAYOUT_9: Record<number, readonly GridCell[]> = {
    5: [
        [-1, 0.5],
        [0, 0.5],
        [1, 0.5],
        [-0.5, -0.5],
        [0.5, -0.5],
    ],
    6: [
        [-1, 0.5],
        [0, 0.5],
        [1, 0.5],
        [-1, -0.5],
        [0, -0.5],
        [1, -0.5],
    ],
    7: [
        [-1, 1],
        [0, 1],
        [1, 1],
        [-1, 0],
        [0, 0],
        [1, 0],
        [0, -1],
    ],
    8: [
        [-1, 1],
        [0, 1],
        [1, 1],
        [-1, 0],
        [0, 0],
        [1, 0],
        [-0.5, -1],
        [0.5, -1],
    ],
    9: [
        [-1, 1],
        [0, 1],
        [1, 1],
        [-1, 0],
        [0, 0],
        [1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
    ],
};

export default class UICardCollectOpenUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private touchNode!: cc.Node;
    private cardInfos!: CardCollectionOpenShow[];
    private cardPackageId!: number;

    private cardPackageSprite!: cc.Sprite;
    private cpStartPos!: cc.Vec3;
    private cpEndNode4!: cc.Node;
    private cpEndNode9!: cc.Node;

    private rootNode!: cc.Node;
    private rootTargetScale: number = 1;
    private hasPlayedEnterAnimation: boolean = false;
    private mask!: cc.Node;

    private state: number = CardCollectOpenState.Idle;

    private cardAniCenterNode4!: cc.Node;
    private cardAniCenterNode9!: cc.Node;
    private cardNode!: cc.Node;
    private cardBatchItems!: BatchItems2x;

    private openEffectNode!: cc.Node;
    private openEffectNode4!: cc.Node;
    private openEffectNode9!: cc.Node;

    private clickTip!: cc.Node;
    private receiveBtn!: cc.Node;
    private nextBtn!: cc.Node;
    private cardIcon!: cc.Node;

    private currentEffectGroup: CardPackageEffectGroup | null = null;
    private cardPackageEffects: Map<number, CardPackageEffectGroup> = new Map();
    private openEffectToken: number = 0;
    private cardBurstEffect: cc.Node | null = null;
    private cardBurstEffectToken: number = 0;

    private baseSpriteAtlasState: BaseSpriteAtlasState = {
        loaded: false,
        promise: null,
    };
    private openResourceState: OpenResourceState = {
        key: '',
        promise: null,
        generation: 0,
        activeAtlasRetentions: new Set(),
        atlasRetentions: new Map(),
    };
    private lifecycleVersion: number = 0;

    private cardCtrls: UICardItemNodeUICtrl[] = [];
    private skipOpenAnimationRequested: boolean = false;

    private cardPosMap: Map<number, cc.Vec3[]> = new Map();

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.adaptUI(1330);

        this.mainAsset = this.node.addComponent(MainAsset);

        this.node.active = false;

        this.mask = this.getChildByUrl('mask');
        this.rootNode = this.getChildByUrl('root');
        this.rootTargetScale = this.rootNode.scale;
        this.rootNode.scale = this.rootTargetScale * 0.1;

        this.touchNode = this.getChildByUrl('root/touchNode');
        this.cardPackageSprite = this.getChildByUrl('root/cardPackageSprite').getComponent(cc.Sprite);

        this.cpStartPos = this.getChildByUrl('root/cpStartPos').position.clone();
        this.cpEndNode4 = this.getChildByUrl('root/cpEndPos_4');
        this.cpEndNode9 = this.getChildByUrl('root/cpEndPos_9');

        this.cardAniCenterNode4 = this.getChildByUrl('root/cardAniCenterPos_4');
        this.cardAniCenterNode9 = this.getChildByUrl('root/cardAniCenterPos_9');

        this.cardNode = this.getChildByUrl('root/cardNode');
        this.cardNode.active = false;
        this.cardBatchItems = this.cardNode.getComponent(BatchItems2x) || this.cardNode.addComponent(BatchItems2x);
        this.cardBatchItems.itemDepth = 1;
        this.cardBatchItems.viewportCulling = false;
        this.cardBatchItems.enabled = false;

        this.openEffectNode4 = this.getChildByUrl('root/openEffectNode_4');
        this.openEffectNode9 = this.getChildByUrl('root/openEffectNode_9');
        this.openEffectNode = this.getChildByUrl('root/openEffectNode');
        if (!this.openEffectNode) {
            this.openEffectNode = new cc.Node('openEffectNode');
            this.openEffectNode.parent = this.rootNode;
            this.openEffectNode.setSiblingIndex(
                Math.min(this.openEffectNode4.getSiblingIndex(), this.openEffectNode9.getSiblingIndex()),
            );
        }

        this.clickTip = this.getChildByUrl('root/clickTip');
        this.receiveBtn = this.getChildByUrl('root/receiveBtn');
        this.nextBtn = this.getChildByUrl('root/nextBtn');
        this.cardIcon = this.getChildByUrl('root/cardIcon');

        this.AddButtonListener('root/receiveBtn', this.onClickReceiveBtn, this);
        this.AddButtonListener('root/nextBtn', this.onClickNextBtn, this);

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseBtn, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.CardCollect.toString(),
            this.onActivityEnd,
            this,
        );
        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionOpenSuccess,
            this.onGetCardCollectionOpenSuccess,
            this,
        );
        this.addUIEventListener(
            UIEventName.UICardCollect_getCardCollectionOpenFailed,
            this.onGetCardCollectionOpenFailed,
            this,
        );
        this.addUIEventListener(UIEventName.UIGame_setBag, this.refreshInventoryUI, this);

        this.showNode(this.cardPackageSprite.node, false);
        this.showNode(this.nextBtn, false);
        this.showNode(this.receiveBtn, false);
        this.showNode(this.clickTip, false);
        this.showNode(this.cardIcon, false);
    }

    private showNode(node: cc.Node, active: boolean): void {
        node.active = active;
    }

    private setCardBatchEnabled(enabled: boolean): void {
        if (!this.cardBatchItems || !cc.isValid(this.cardBatchItems)) {
            return;
        }

        this.cardBatchItems.enabled = enabled;
        if (enabled) {
            this.cardBatchItems.refresh();
        }
    }

    // 获取特效品质
    private getEffectQuality(): number {
        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(this.cardPackageId);
        if (!cfg || !cfg.fx) {
            return 0;
        }

        return cfg.fx;
    }

    private getCurrentCardSpriteAtlasDocuments(): string[] {
        const documents = new Set<string>();
        for (const cardInfo of this.cardInfos) {
            const document = this.model.getCardRuntimeConfig(cardInfo.id)?.document?.trim();
            if (document) {
                documents.add(document);
            }
        }

        return Array.from(documents).sort();
    }

    private prepareOpenResources(): Promise<void> {
        const documents = this.getCurrentCardSpriteAtlasDocuments();
        const quality = this.getEffectQuality();
        const resourceKey = `${quality}:${documents.join('|')}`;
        const resourceState = this.openResourceState;
        if (resourceState.key === resourceKey && resourceState.promise) {
            return resourceState.promise;
        }

        const generation = ++resourceState.generation;
        const group = quality > 0 ? this.getOrCreateEffectGroup(quality) : null;
        const openEffectPromise = group ? this.ensureCardPackageEffect(group, 'open') : Promise.resolve();

        void this.retainCurrentCardSpriteAtlases(documents, resourceKey, generation);

        const promise = openEffectPromise.then(() => {
            if (!this.isOpenResourceValid(resourceKey, generation)) {
                return;
            }

            this.hideAllCardPackageEffects();
            this.currentEffectGroup = group;
            this.showBgEffect(group, this.state === CardCollectOpenState.Idle);
        });

        resourceState.key = resourceKey;
        resourceState.promise = promise;

        if (group) {
            void this.ensureCardPackageEffect(group, 'bg').then(() => {
                if (!this.isOpenResourceValid(resourceKey, generation)) {
                    return;
                }

                this.currentEffectGroup = group;
                this.showBgEffect(group, this.state === CardCollectOpenState.Idle);
            });
        }

        return promise;
    }

    private preloadOpenContent(): void {
        void this.initCardBurstEffect();
        void this.mainAsset.getPrefab(ArtPath['FX_xinkasg'].path);
        void this.prepareOpenResources();
        void this.updateCardNodes();
    }

    private async retainCurrentCardSpriteAtlases(
        documents: string[],
        resourceKey: string,
        generation: number,
    ): Promise<void> {
        const resourceState = this.openResourceState;
        const atlasRetentions = resourceState.atlasRetentions;
        const previousDocuments = Array.from(atlasRetentions.keys());
        const previousDocumentSet = new Set(previousDocuments);
        const currentDocumentSet = new Set(documents);
        const addedDocuments = documents.filter(document => !previousDocumentSet.has(document));
        const removedDocuments = previousDocuments.filter(document => !currentDocumentSet.has(document));
        const addedRetentions = new Map<string, SpriteAtlasRetention>();
        try {
            let failed = false;
            await Promise.all(
                addedDocuments.map(async document => {
                    try {
                        const retention = await ServiceLocator.get<ISpriteAtlasService>(
                            ServiceName.SpriteAtlas,
                        ).retainSpriteAtlasBatch([document]);
                        if (!this.isOpenResourceValid(resourceKey, generation)) {
                            retention.release();
                            return;
                        }
                        addedRetentions.set(document, retention);
                        resourceState.activeAtlasRetentions.add(retention);
                    } catch {
                        failed = true;
                    }
                }),
            );
            if (failed || !this.isOpenResourceValid(resourceKey, generation)) {
                return;
            }

            for (const document of removedDocuments) {
                atlasRetentions.get(document)?.release();
                atlasRetentions.delete(document);
            }
            addedRetentions.forEach((retention, document) => {
                atlasRetentions.set(document, retention);
                resourceState.activeAtlasRetentions.delete(retention);
            });
            addedRetentions.clear();
            for (const ctrl of this.cardCtrls) {
                ctrl?.refreshCardIcon();
            }
        } catch {
            return;
        } finally {
            addedRetentions.forEach(retention => {
                resourceState.activeAtlasRetentions.delete(retention);
                retention.release();
            });
        }
    }

    private isOpenResourceValid(resourceKey: string, generation: number): boolean {
        return (
            !!this.node &&
            cc.isValid(this.node) &&
            this.openResourceState.key === resourceKey &&
            this.openResourceState.generation === generation
        );
    }

    private releaseRetainedCardSpriteAtlases(): void {
        this.openResourceState.activeAtlasRetentions.forEach(retention => retention.release());
        this.openResourceState.activeAtlasRetentions.clear();
        this.openResourceState.atlasRetentions.forEach(retention => retention.release());
        this.openResourceState.atlasRetentions.clear();
    }

    private getOrCreateEffectGroup(quality: number): CardPackageEffectGroup {
        let group = this.cardPackageEffects.get(quality);
        if (!group) {
            group = {
                quality,
                bgName: `FX_kabao${quality}`,
                openName: `FX_kabaokai${quality}`,
                bgEffect: null,
                openEffect: null,
            };
            this.cardPackageEffects.set(quality, group);
        }

        return group;
    }

    private async ensureCardPackageEffect(group: CardPackageEffectGroup, type: 'bg' | 'open') {
        const effect = type === 'bg' ? group.bgEffect : group.openEffect;
        if (effect && cc.isValid(effect)) {
            return;
        }

        const effectParent = type === 'bg' ? this.getChildByUrl('root/effectNode') : this.openEffectNode;
        if (!effectParent) {
            return;
        }

        const effectName = type === 'bg' ? group.bgName : group.openName;
        const effectPath = ArtPath[effectName as keyof typeof ArtPath]?.path || `Arterhe/prefab/${effectName}`;
        const effectPrefab = await this.mainAsset.getPrefab(effectPath);
        if (!effectPrefab || !cc.isValid(this.node) || !cc.isValid(effectParent)) return;

        const effectNode = cc.instantiate(effectPrefab);
        effectNode.parent = effectParent;
        effectNode.name = effectName;
        effectNode.active = false;

        if (type === 'bg') {
            group.bgEffect = effectNode;
        } else {
            group.openEffect = effectNode;
        }
    }

    private playEffectAnimation(effect: cc.Node, effectName: string): cc.AnimationState | null {
        const effectConfig = ArtPath[effectName as keyof typeof ArtPath] as
            | { path?: string; clip?: string }
            | undefined;
        const clipName = effectConfig?.clip;
        const anim = effect.getComponent(cc.Animation);
        if (!anim || !clipName) {
            return null;
        }

        anim.stop();
        return anim.play(clipName);
    }

    private hideAllCardPackageEffects(): void {
        this.openEffectToken++;

        this.cardPackageEffects.forEach(group => {
            if (group.bgEffect && cc.isValid(group.bgEffect)) {
                group.bgEffect.active = false;
            }
            if (group.openEffect && cc.isValid(group.openEffect)) {
                group.openEffect.active = false;
            }
        });

        this.currentEffectGroup = null;
    }

    private hideAllOpenEffects(): void {
        this.openEffectToken++;

        this.cardPackageEffects.forEach(group => {
            if (group.openEffect && cc.isValid(group.openEffect)) {
                const animation = group.openEffect.getComponent(cc.Animation);
                if (animation) {
                    animation.stop();
                }
                group.openEffect.active = false;
            }
        });
    }

    private showBgEffect(group: CardPackageEffectGroup | null, active: boolean): void {
        if (!group || !group.bgEffect || !cc.isValid(group.bgEffect)) {
            return;
        }

        group.bgEffect.active = active;
        if (active) {
            this.currentEffectGroup = group;
            this.playEffectAnimation(group.bgEffect, group.bgName);
        }
    }

    private playOpenEffect() {
        const group = this.currentEffectGroup || this.cardPackageEffects.get(this.getEffectQuality());
        const effect = group?.openEffect;
        if (!group || !effect || !cc.isValid(effect)) {
            return;
        }

        this.updateOpenEffectTransform();

        const token = ++this.openEffectToken;
        this.hideAllOpenEffects();

        this.openEffectToken = token;
        effect.active = true;
        effect.opacity = 255;
        if (effect.parent) {
            effect.setSiblingIndex(effect.parent.childrenCount - 1);
        }

        this.playEffectAnimation(effect, group.openName);
    }

    private async initCardBurstEffect(): Promise<void> {
        if (this.cardBurstEffect && cc.isValid(this.cardBurstEffect)) {
            this.cardBurstEffect.active = false;
            return;
        }

        const effectParent = this.getChildByUrl('root/cardEffectNode');
        if (!effectParent) {
            return;
        }

        const effectPrefab = await this.mainAsset.getPrefab(ArtPath['FX_xingguangzhakai'].path);
        if (!effectPrefab || !cc.isValid(this.node) || !cc.isValid(effectParent)) {
            return;
        }

        const effectNode = cc.instantiate(effectPrefab);
        effectNode.parent = effectParent;
        effectNode.name = 'FX_xingguangzhakai';
        effectNode.active = false;
        this.cardBurstEffect = effectNode;
    }

    private playCardBurstEffect(): void {
        const effect = this.cardBurstEffect;
        if (!effect || !cc.isValid(effect)) {
            return;
        }

        effect.active = false;
        effect.angle = Math.random() * 360;
        effect.opacity = 255;
        effect.active = true;

        if (effect.parent) {
            effect.setSiblingIndex(effect.parent.childrenCount - 1);
        }

        let duration = 0.6;
        const anim = effect.getComponent(cc.Animation);
        if (anim) {
            anim.stop();
            const state = anim.play();
            if (state && state.duration > 0) {
                duration = state.duration;
            }
        }

        const token = ++this.cardBurstEffectToken;
        this.scheduleOnce(() => {
            if (this.cardBurstEffectToken === token && cc.isValid(effect)) {
                effect.active = false;
            }
        }, duration);
    }

    private async onGetCardCollectionOpenSuccess(data: CardCollectionOpenData): Promise<void> {
        if (this.state !== CardCollectOpenState.LoadingNext) {
            return;
        }

        this.cardPackageId = data.id;
        this.cardInfos = data.cardInfos;
        this.model.reportCardCollectionOpenConfigMissing(data);

        await this.prepareOpenResources();
        if (!cc.isValid(this.node) || this.state !== CardCollectOpenState.LoadingNext) {
            return;
        }

        this.hideAllCardNodes();
        this.hideAllOpenEffects();
        this.clickTip.active = false;

        await this.updateCardNodes();
        if (!cc.isValid(this.node) || this.state !== CardCollectOpenState.LoadingNext) {
            return;
        }

        this.state = CardCollectOpenState.Idle;
        await this.updateUI();
        void this.playOpenAnimation(true, true);
    }

    private onGetCardCollectionOpenFailed(): void {
        if (this.state !== CardCollectOpenState.LoadingNext) {
            return;
        }

        this.state = CardCollectOpenState.Open;
        this.updateUI();
    }

    private onClickReceiveBtn(_btn: cc.Button): void {
        if (this.state !== CardCollectOpenState.Open) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.playEndAnimation();
    }

    private onClickNextBtn(_btn: cc.Button): void {
        if (this.state !== CardCollectOpenState.Open) {
            return;
        }
        if (!this.model.hasNextCard() || this.model.hasReceivedGroupReward()) {
            this.refreshInventoryUI();
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);

        this.state = CardCollectOpenState.LoadingNext;
        this.updateBtn();
        if (!this.model.netCardCollectionOpen()) {
            this.state = CardCollectOpenState.Open;
            this.refreshInventoryUI();
        }
    }

    private getCardPos(num: number): cc.Vec3[] {
        if (num <= 0) {
            return [];
        }
        const cached = this.cardPosMap.get(num);
        if (cached) {
            return cached;
        }

        const cells = num <= 4 ? LAYOUT_4[num] : LAYOUT_9[num];
        if (!cells) {
            return [];
        }

        const cfg = num <= 4 ? ANI_CONFIG_4 : ANI_CONFIG_9;
        const centerPos = this.getCardAniCenterNode(num).position;
        const pos = this.cellsToPositions({ cells, offsetX: cfg.offsetX, offsetY: cfg.offsetY, centerPos });
        this.cardPosMap.set(num, pos);
        return pos;
    }

    private getCardPackageEndNode(): cc.Node {
        return this.cardInfos.length <= 4 ? this.cpEndNode4 : this.cpEndNode9;
    }

    private updateOpenEffectTransform(): void {
        const transformNode = this.cardInfos.length <= 4 ? this.openEffectNode4 : this.openEffectNode9;
        this.openEffectNode.position = transformNode.position.clone();
        this.openEffectNode.scaleX = transformNode.scaleX;
        this.openEffectNode.scaleY = transformNode.scaleY;
    }

    private getCardAniCenterNode(num: number): cc.Node {
        return num <= 4 ? this.cardAniCenterNode4 : this.cardAniCenterNode9;
    }

    private cellsToPositions(data: CellsToPositionsData): cc.Vec3[] {
        const { cells, offsetX, offsetY, centerPos } = data;
        const cx = centerPos.x;
        const cy = centerPos.y;
        return cells.map(([col, row]) => cc.v3(cx + col * offsetX, cy + row * offsetY, 0));
    }

    public async initData(data?: CardCollectionOpenData): Promise<void> {
        const lifecycleVersion = this.lifecycleVersion;
        this.cardPackageId = data?.id ?? 0;
        this.cardInfos = data?.cardInfos ?? [];

        const isBaseSpriteAtlasLoaded = await this.ensureBaseSpriteAtlas(lifecycleVersion);
        if (!isBaseSpriteAtlasLoaded || !cc.isValid(this.node)) {
            return;
        }

        this.showNode(this.cardPackageSprite.node, true);
        await this.updateUI();

        if (this.baseSpriteAtlasState.loaded) {
            this.node.active = true;
            this.playEnterAnimation();
            this.preloadOpenContent();
        }
    }

    private ensureBaseSpriteAtlas(lifecycleVersion: number): Promise<boolean> {
        const resourceState = this.baseSpriteAtlasState;
        if (resourceState.loaded) {
            return Promise.resolve(true);
        }
        if (resourceState.promise) {
            return resourceState.promise;
        }

        const promise = this.retainBaseSpriteAtlas(lifecycleVersion).then(isLoaded => {
            if (resourceState.promise === promise) {
                resourceState.promise = null;
            }
            return isLoaded;
        });
        resourceState.promise = promise;
        return promise;
    }

    private async retainBaseSpriteAtlas(lifecycleVersion: number): Promise<boolean> {
        let retention: SpriteAtlasRetention | undefined;
        try {
            retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch([
                PlistConfig.cardCollectBag.name,
            ]);
            if (this.lifecycleVersion !== lifecycleVersion || !cc.isValid(this.node)) {
                return false;
            }

            this.baseSpriteAtlasState.retention = retention;
            retention = undefined;
            this.baseSpriteAtlasState.loaded = true;
            return true;
        } catch {
            return false;
        } finally {
            retention?.release();
        }
    }

    private releaseRetainedBaseSpriteAtlas(): void {
        const resourceState = this.baseSpriteAtlasState;
        resourceState.retention?.release();
        resourceState.retention = undefined;
        resourceState.loaded = false;
    }

    private playEnterAnimation(): void {
        const bgEffect = this.currentEffectGroup?.bgEffect;
        if (this.hasPlayedEnterAnimation) {
            this.rootNode.scale = this.rootTargetScale;
            this.cardPackageSprite.node.opacity = 255;
            if (bgEffect && cc.isValid(bgEffect)) {
                bgEffect.opacity = 255;
            }
            return;
        }

        this.hasPlayedEnterAnimation = true;
        cc.Tween.stopAllByTarget(this.rootNode);
        cc.Tween.stopAllByTarget(this.cardPackageSprite.node);
        this.rootNode.scale = this.rootTargetScale * 0.1;
        this.cardPackageSprite.node.opacity = 0;
        cc.tween(this.rootNode)
            .to(0.16, { scale: this.rootTargetScale * 1.05 })
            .to(0.08, { scale: this.rootTargetScale })
            .start();
        cc.tween(this.cardPackageSprite.node).to(0.16, { opacity: 255 }).start();

        if (bgEffect && cc.isValid(bgEffect)) {
            cc.Tween.stopAllByTarget(bgEffect);
            bgEffect.opacity = 0;
            cc.tween(bgEffect).to(0.16, { opacity: 255 }).start();
        }
    }

    private hideAllCardNodes(): void {
        this.setCardBatchEnabled(false);
        this.cardNode.active = false;

        for (const ctrl of this.cardCtrls) {
            if (!ctrl || !cc.isValid(ctrl.node)) {
                continue;
            }

            cc.Tween.stopAllByTarget(ctrl.node);
            ctrl.node.active = false;
            ctrl.node.scale = 0;
        }
    }

    // 初始化卡牌节点
    private async updateCardNodes() {
        const length = Math.max(this.cardInfos.length, this.cardCtrls.length);
        const needsItemPrefab = this.cardInfos.some((_cardInfo, index) => !this.cardCtrls[index]);
        const itemPrefab = needsItemPrefab ? await this.mainAsset.getPrefab(UIName.UICardItemNode) : null;
        if (!cc.isValid(this.node)) {
            return;
        }

        for (let i = 0; i < length; i++) {
            if (i < this.cardInfos.length) {
                if (!this.cardCtrls[i] && itemPrefab) {
                    const cardNode = cc.instantiate(itemPrefab);
                    if (cardNode) {
                        cardNode.parent = this.cardNode;
                        this.cardCtrls[i] = cardNode.addComponent(UICardItemNodeUICtrl);
                    }
                }

                if (this.cardCtrls[i]) {
                    const cardInfo = this.cardInfos[i];
                    this.cardCtrls[i].node.active = false;
                    this.cardCtrls[i].node.scale = 0;
                    const isNew = cardInfo.new === 1;
                    this.cardCtrls[i].initData({ id: cardInfo.id, num: cardInfo.num, isNew, isLight: isNew });
                }
            } else {
                if (this.cardCtrls[i]) {
                    this.cardCtrls[i].node.active = false;
                    this.cardCtrls[i].node.scale = 0;
                }
            }
        }

        this.cardBatchItems.refresh();
    }

    private async updateUI() {
        this.updateClickTip();
        this.updateBtn();
        this.updateCardPackageSprite(this.state !== CardCollectOpenState.Idle);
        this.updateCardIcon();
        this.emitUI(UIEventName.UICardCollect_cardCollectionOpenComplete);
        this.updateBgEffect();
    }

    private updateClickTip(): void {
        if (this.state === CardCollectOpenState.Idle) {
            UIUtil.setLabelString(this.clickTip, '点击打开');
            this.clickTip.active = true;
            this.clickTip.opacity = 255;
        } else if (this.state === CardCollectOpenState.Open) {
            this.clickTip.active = false;
            if (!this.model.hasNextCard()) {
                UIUtil.setLabelString(this.clickTip, '点击收集');
                this.clickTip.active = true;
            } else {
                if (this.model.hasReceivedGroupReward()) {
                    UIUtil.setLabelString(this.clickTip, '点击收集');
                    this.clickTip.active = true;
                }
            }
        }
    }

    private refreshInventoryUI(): void {
        this.updateBtn();
        this.updateClickTip();
    }

    private updateBtn() {
        let isShow = true;
        if (this.state !== CardCollectOpenState.Open) {
            isShow = false;
        } else if (!this.model.hasNextCard()) {
            isShow = false;
        } else if (this.model.hasReceivedGroupReward()) {
            isShow = false;
        }

        this.receiveBtn.active = isShow;
        this.nextBtn.active = isShow;
    }

    private updateCardPackageSprite(isOpen: boolean, isUpdateScale: boolean = true): void {
        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(this.cardPackageId);
        if (!cfg) {
            return;
        }

        const imageName = isOpen ? `${cfg.res}_open` : cfg.res;
        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            imageName,
            PlistConfig.cardCollectBag.name,
        );
        if (spriteFrame) {
            this.cardPackageSprite.spriteFrame = spriteFrame;
        }

        if (isUpdateScale && this.state === CardCollectOpenState.Idle) {
            this.cardPackageSprite.node.scale = 1;
            this.cardPackageSprite.node.position = this.cpStartPos;
        }
    }

    private updateCardIcon(): void {
        this.cardIcon.active = false;
    }

    private updateBgEffect(): void {
        this.showBgEffect(this.currentEffectGroup, this.state === CardCollectOpenState.Idle);
    }

    private onActivityEnd(): void {}

    private closeUI(): void {
        UIManager.Instance.DestroyUIView(UIName.UICardCollectOpen);
        this.emitUI(UIEventName.UICardCollect_closeOpenUI);
    }

    private onClickCloseBtn(): void {
        if (this.state === CardCollectOpenState.Idle) {
            SoundManager.Instance.PlaySound(SoundID.point);
            this.playOpenAnimation();
        } else if (this.state === CardCollectOpenState.Opening) {
            this.skipOpenAnimationRequested = true;
            this.tryCompleteOpenAnimationImmediately();
        } else if (this.state === CardCollectOpenState.Open) {
            // 如果有奖励 播放结束动画
            if (this.model.hasReceivedGroupReward()) {
                SoundManager.Instance.PlaySound(SoundID.point);
                this.playEndAnimation();
            } else if (!this.model.hasNextCard()) {
                SoundManager.Instance.PlaySound(SoundID.point);
                this.playEndAnimation();
            }
        }
    }

    private areOpenCardNodesReady(): boolean {
        return this.cardInfos.every((_cardInfo, index) => {
            const ctrl = this.cardCtrls[index];
            return !!ctrl && cc.isValid(ctrl.node);
        });
    }

    private stopOpenAnimationTweens(): void {
        cc.Tween.stopAllByTarget(this.clickTip);
        cc.Tween.stopAllByTarget(this.cardPackageSprite.node);
        cc.Tween.stopAllByTarget(this.nextBtn);
        cc.Tween.stopAllByTarget(this.receiveBtn);

        for (const child of this.nextBtn.children) {
            cc.Tween.stopAllByTarget(child);
        }
        for (const child of this.receiveBtn.children) {
            cc.Tween.stopAllByTarget(child);
        }
        for (const ctrl of this.cardCtrls) {
            if (!ctrl || !cc.isValid(ctrl.node)) {
                continue;
            }

            cc.Tween.stopAllByTarget(ctrl.node);
            ctrl.stopScanAnimation();
        }
    }

    private setActionButtonOpacity(opacity: number): void {
        this.nextBtn.opacity = opacity;
        this.receiveBtn.opacity = opacity;

        for (const child of this.nextBtn.children) {
            child.opacity = opacity;
        }
        for (const child of this.receiveBtn.children) {
            child.opacity = opacity;
        }
    }

    private tryCompleteOpenAnimationImmediately(): void {
        if (
            this.state !== CardCollectOpenState.Opening ||
            !this.skipOpenAnimationRequested ||
            !this.areOpenCardNodesReady()
        ) {
            return;
        }

        this.stopOpenAnimationTweens();
        this.hideAllOpenEffects();

        const cpEndNode = this.getCardPackageEndNode();
        this.cardPackageSprite.node.position = cpEndNode.position.clone();
        this.cardPackageSprite.node.scale = cpEndNode.scale;
        this.cardPackageSprite.node.opacity = 255;
        this.updateCardPackageSprite(true, false);

        const cardPositions = this.getCardPos(this.cardInfos.length);
        const cardAniCenterPos = this.getCardAniCenterNode(this.cardInfos.length).position.clone();
        const scale = this.cardInfos.length <= 4 ? ANI_CONFIG_4.scale : ANI_CONFIG_9.scale;
        this.cardNode.active = true;
        for (let i = 0; i < this.cardInfos.length; i++) {
            const cardNode = this.cardCtrls[i].node;
            cardNode.active = true;
            cardNode.position = cardPositions[i] ?? cardAniCenterPos;
            cardNode.scale = scale;
        }

        this.setActionButtonOpacity(255);
        this.skipOpenAnimationRequested = false;
        this.state = CardCollectOpenState.Open;
        this.updateUI();
        this.clickTip.opacity = 255;
        this.setCardBatchEnabled(true);
    }

    private playOpenAnimationEnd(): void {
        if (this.state !== CardCollectOpenState.Opening) {
            return;
        }

        this.state = CardCollectOpenState.Open;
        this.updateUI();
        this.setCardBatchEnabled(true);

        const showTip = this.model.hasReceivedGroupReward() || !this.model.hasNextCard();
        if (showTip) {
            this.clickTip.opacity = 0;
            cc.tween(this.clickTip).to(0.2, { opacity: 255 }).start();
        }
    }

    // 播放开包动画
    private async playOpenAnimation(skipClickTip: boolean = false, isOpenContentPrepared: boolean = false) {
        if (this.state !== CardCollectOpenState.Idle) {
            return;
        }

        this.skipOpenAnimationRequested = false;
        this.setCardBatchEnabled(false);
        this.state = CardCollectOpenState.Opening;

        if (skipClickTip) {
            this.clickTip.active = false;
            this.clickTip.opacity = 0;
        }

        if (!isOpenContentPrepared) {
            await Promise.all([this.prepareOpenResources(), this.updateCardNodes()]);
        }
        if (!cc.isValid(this.node) || this.state !== CardCollectOpenState.Opening) {
            return;
        }
        if (this.skipOpenAnimationRequested) {
            this.tryCompleteOpenAnimationImmediately();
            return;
        }
        this.updateBgEffect();

        let total = 0;
        let doneCount = 0;
        let delay = 0;

        const oneDone = () => {
            doneCount++;
            if (doneCount === total) {
                this.playOpenAnimationEnd();
            }
        };

        if (!skipClickTip) {
            const hideTipTime = 0.2;

            // 先隐藏
            total++;
            this.clickTip.opacity = 255;
            cc.tween(this.clickTip).to(hideTipTime, { opacity: 0 }).call(oneDone).start();

            delay += hideTipTime;
        }

        // 卡包移动时间
        const cardPackageMoveTime = 0.2;

        // 播放开包动画
        this.cardPackageSprite.node.position = this.cpStartPos;
        const cpEndNode = this.getCardPackageEndNode();
        const cpEndPos = cpEndNode.position.clone();
        total++;
        cc.tween(this.cardPackageSprite.node)
            .delay(delay)
            .to(cardPackageMoveTime, { position: cpEndPos, scale: cpEndNode.scale })
            .call(() => {
                if (!cc.isValid(this.node) || this.state !== CardCollectOpenState.Opening) {
                    return;
                }
                this.updateCardPackageSprite(true, false);
                DataManager.getInstance().playVibrateShort(HapticStyle.Medium);
                SoundManager.Instance.PlaySound(SoundID.cardPackOpenShort);
                this.playOpenEffect();
                oneDone();
            })
            .start();

        delay += cardPackageMoveTime;

        const cardPositions = this.getCardPos(this.cardInfos.length);
        const cardAniCenterPos = this.getCardAniCenterNode(this.cardInfos.length).position.clone();
        const scale = this.cardInfos.length <= 4 ? ANI_CONFIG_4.scale : ANI_CONFIG_9.scale;
        this.cardNode.active = true;
        for (let i = 0; i < this.cardInfos.length; i++) {
            const ctrl = this.cardCtrls[i];
            const cardNode = ctrl.node;
            if (cardNode) {
                cardNode.active = true;
                cardNode.scale = 0;
                cardNode.position = cpEndPos;
                const targetPos = cardPositions[i] ?? cardAniCenterPos;
                total++;
                const cardAniTime = 0.2;
                const cardAniDelay = i * 0.1;
                cc.tween(cardNode)
                    .delay(delay + cardAniDelay)
                    .to(cardAniTime, { position: targetPos, scale })
                    .call(() => {
                        if (
                            !cc.isValid(this.node) ||
                            !cc.isValid(cardNode) ||
                            this.state !== CardCollectOpenState.Opening
                        ) {
                            return;
                        }
                        DataManager.getInstance().playVibrateShort(HapticStyle.Light);
                        SoundManager.Instance.PlaySound(SoundID.cardReveal);
                        ctrl.playScanAnimationIfNew();
                        oneDone();
                    })
                    .start();

                if (i === this.cardInfos.length - 1) {
                    delay += cardAniDelay + cardAniTime;
                }
            }
        }

        const isEnd = this.model.hasReceivedGroupReward() || !this.model.hasNextCard();
        if (!isEnd) {
            // 播放按钮逐渐显示
            total++;
            this.nextBtn.opacity = 0;
            cc.tween(this.nextBtn).delay(delay).to(0.2, { opacity: 255 }).call(oneDone).start();

            for (let i = 0; i < this.nextBtn.children.length; i++) {
                const child = this.nextBtn.children[i];
                if (child) {
                    total++;
                    cc.tween(child).delay(delay).to(0.2, { opacity: 255 }).call(oneDone).start();
                }
            }

            total++;
            this.receiveBtn.opacity = 0;
            cc.tween(this.receiveBtn).delay(delay).to(0.2, { opacity: 255 }).call(oneDone).start();

            for (let i = 0; i < this.receiveBtn.children.length; i++) {
                const child = this.receiveBtn.children[i];
                if (child) {
                    total++;
                    cc.tween(child).delay(delay).to(0.2, { opacity: 255 }).call(oneDone).start();
                }
            }
        }
    }

    private async playEndAnimation() {
        if (this.state !== CardCollectOpenState.Open) {
            return;
        }

        this.state = CardCollectOpenState.Closing;
        await this.initCardBurstEffect();
        if (!cc.isValid(this.node) || this.state !== CardCollectOpenState.Closing) {
            return;
        }

        this.setCardBatchEnabled(false);

        const br = this.cardIcon.parent.convertToNodeSpaceAR(cc.visibleRect.bottomRight);
        const halfW = this.cardIcon.width * 0.5;

        let total = 0;
        let doneCount = 0;
        const oneDone = () => {
            doneCount++;
            if (doneCount === total) {
                // 播放卡牌移走动画
                this.cardIcon.active = true;
                this.cardIcon.x = br.x - halfW;
                const targetPos = cc.v3(br.x + halfW, this.cardIcon.y, this.cardIcon.z);
                cc.tween(this.cardIcon)
                    .to(0.2, { position: targetPos })
                    .call(() => {
                        this.closeUI();
                    })
                    .start();
            }
        };

        let delay = 0;
        const cardPackageMoveTime = 0.2;

        // 先播放卡牌移动动画
        this.cardIcon.active = true;

        this.cardIcon.x = br.x + halfW;
        const targetPos = cc.v3(br.x - halfW, this.cardIcon.y, this.cardIcon.z);
        total++;
        cc.tween(this.cardIcon).to(cardPackageMoveTime, { position: targetPos }).call(oneDone).start();

        delay += cardPackageMoveTime;

        // 卡包渐隐消失
        total++;
        cc.tween(this.cardPackageSprite.node).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();

        // mask 渐隐消失
        total++;
        cc.tween(this.mask).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();

        const isEnd = this.model.hasReceivedGroupReward() || !this.model.hasNextCard();

        if (!isEnd) {
            // 按钮渐隐消失
            total++;
            cc.tween(this.receiveBtn).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();

            for (let i = 0; i < this.receiveBtn.children.length; i++) {
                const child = this.receiveBtn.children[i];
                if (child) {
                    total++;
                    cc.tween(child).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();
                }
            }

            total++;
            cc.tween(this.nextBtn).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();

            for (let i = 0; i < this.nextBtn.children.length; i++) {
                const child = this.nextBtn.children[i];
                if (child) {
                    total++;
                    cc.tween(child).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();
                }
            }
        } else {
            total++;
            this.clickTip.active = true;
            cc.tween(this.clickTip).delay(delay).to(0.2, { opacity: 0 }).call(oneDone).start();
        }

        // 倒叙卡牌移动
        const len = this.cardInfos.length;
        for (let i = len; i > 0; i--) {
            const cardNode = this.cardCtrls[i - 1].node;
            if (cardNode) {
                total++;
                cc.tween(cardNode)
                    .delay(delay + 0.1 * (len - i))
                    .to(0.2, { position: targetPos, scale: 0 })
                    .call(() => {
                        if (i === len) {
                            this.playCardBurstEffect();
                        }
                        oneDone();
                    })
                    .start();
            }
        }
    }

    protected onDestroy(): void {
        this.lifecycleVersion++;
        this.openResourceState.generation++;
        this.releaseRetainedCardSpriteAtlases();
        this.releaseRetainedBaseSpriteAtlas();
        super.onDestroy();
    }
}
