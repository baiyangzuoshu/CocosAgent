import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import UICardItemNodeUICtrl from './UICardItemNodeUICtrl';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';

type InitCardItemOptions = {
    cardId: number;
    num: number;
    worldPos: cc.Vec2;
    scale: number;
    isNew: boolean;
    lifecycleVersion: number;
};

export default class UICardCollectLookCardUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;
    private touchNode!: cc.Node;
    private activityType: number = ActivityType.CardCollect;

    private mask!: cc.Node;
    private itemNode!: cc.Node;
    private item?: cc.Node;
    private itemCtrl?: UICardItemNodeUICtrl;
    private descNode!: cc.Node;

    private initScale: number = 1;
    private initOpacity: number = 0;
    private initPosition: cc.Vec2 = cc.v2(0, 0);
    private cardId: number = 0;
    private isShowDesc: boolean = false;
    private lifecycleVersion: number = 0;
    private cardAtlasRetention?: SpriteAtlasRetention;

    private mainAsset!: MainAsset;

    onLoad(): void {
        super.onLoad();
        this.adaptUI(1330);
        this.mainAsset = this.node.addComponent(MainAsset);

        this.mask = this.getChildByUrl('mask');
        this.touchNode = this.getChildByUrl('root/touchNode');
        this.itemNode = this.getChildByUrl('root/itemNode');
        this.descNode = this.getChildByUrl('root/desc');

        this.initOpacity = this.mask.opacity;

        this.touchNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseBtn, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + this.activityType.toString(),
            this.onActivityEnd,
            this,
        );
    }

    public async initData(data: { cardId: number; num: number; worldPos: cc.Vec2; scale: number; isNew: boolean }) {
        const lifecycleVersion = ++this.lifecycleVersion;
        this.releaseRetainedCardAtlases();
        this.cardId = data.cardId;
        this.isShowDesc = data.num <= 0;
        this.initScale = data.scale;

        this.updateUI();
        this.retainCardAtlas(data.cardId, lifecycleVersion);
        const item = await this.initCardItem({
            cardId: data.cardId,
            num: data.num,
            worldPos: data.worldPos,
            scale: data.scale,
            isNew: data.isNew,
            lifecycleVersion,
        });
        if (!item || !this.isLifecycleValid(lifecycleVersion, data.cardId)) {
            return;
        }

        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation();
    }

    private async initCardItem(options: InitCardItemOptions): Promise<cc.Node | undefined> {
        const { cardId, num, worldPos, scale, isNew, lifecycleVersion } = options;
        if (!this.itemNode || !cc.isValid(this.itemNode)) return undefined;

        const prefab = await this.mainAsset.getPrefab(UIName.UICardItemNode);
        if (!prefab || !this.isLifecycleValid(lifecycleVersion, cardId) || !cc.isValid(this.itemNode)) {
            return undefined;
        }
        const item = cc.instantiate(prefab);
        if (item) {
            item.parent = this.itemNode;
            const ctrl = item.addComponent(UICardItemNodeUICtrl);
            if (ctrl) {
                ctrl.initData({ id: cardId, num, isNew, isLight: isNew });
                ctrl.hideNewForLookCard();
                this.itemCtrl = ctrl;
            }

            const localPos = this.itemNode.convertToNodeSpaceAR(worldPos);
            this.initPosition = localPos;
            item.setPosition(localPos);
            item.setScale(scale);

            this.item = item;
            return item;
        }
        return undefined;
    }

    private retainCardAtlas(cardId: number, lifecycleVersion: number): void {
        const document = this.model.getCardRuntimeConfig(cardId)?.document?.trim();
        if (!document) {
            return;
        }

        void this.retainCardAtlasAsync(document, cardId, lifecycleVersion);
    }

    private async retainCardAtlasAsync(document: string, cardId: number, lifecycleVersion: number): Promise<void> {
        let retention: SpriteAtlasRetention | undefined;
        try {
            retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch([
                document,
            ]);
            if (!this.isLifecycleValid(lifecycleVersion, cardId)) {
                return;
            }

            this.cardAtlasRetention = retention;
            retention = undefined;
            this.itemCtrl?.refreshCardIcon();
        } catch {
            return;
        } finally {
            retention?.release();
        }
    }

    private isLifecycleValid(lifecycleVersion: number, cardId: number): boolean {
        return (
            this.lifecycleVersion === lifecycleVersion && this.cardId === cardId && !!this.node && cc.isValid(this.node)
        );
    }

    private releaseRetainedCardAtlases(): void {
        this.cardAtlasRetention?.release();
        this.cardAtlasRetention = undefined;
    }

    private playEnterAnimation(): void {
        const item = this.item;
        if (!item || !cc.isValid(item)) {
            return;
        }

        this.mask.opacity = 0;
        cc.tween(this.mask).to(0.2, { opacity: this.initOpacity }).start();

        cc.tween(item)
            .to(0.2, { scale: 1, position: cc.v3(0, 0, 0) })
            .delay(0.1)
            .call(() => {
                this.itemCtrl?.showNewForLookCard();
            })
            .delay(0.1)
            .call(() => {
                this.itemCtrl?.playScanAnimationIfActive();
            })
            .start();

        if (this.isShowDesc) {
            this.descNode.opacity = 0;
            cc.tween(this.descNode).to(0.2, { opacity: 255 }).start();
        }
    }

    private playExitAnimation(): void {
        const actions = [];
        let doneCount = 0;
        const onOneDone = () => {
            doneCount++;
            if (doneCount === actions.length) {
                this.closeUI();
            }
        };

        actions.push(cc.tween(this.mask).to(0.2, { opacity: 0 }).call(onOneDone));
        const item = this.item;
        if (item && cc.isValid(item)) {
            actions.push(
                cc
                    .tween(item)
                    .to(0.2, {
                        scale: this.initScale,
                        position: cc.v3(this.initPosition.x, this.initPosition.y, 0),
                    })
                    .call(onOneDone),
            );
        }

        if (this.isShowDesc) {
            actions.push(cc.tween(this.descNode).to(0.2, { opacity: 0 }).call(onOneDone));
        }

        actions.forEach(action => {
            action.start();
        });
    }

    private async updateUI() {
        this.updateDesc();
    }

    private updateDesc(): void {
        if (!this.descNode || !cc.isValid(this.descNode)) {
            return;
        }

        this.descNode.active = this.isShowDesc;
    }

    private onActivityEnd(): void {
        this.closeUI();
    }

    private closeUI(): void {
        UIManager.Instance.DestroyUIView(UIName.UICardCollectLookCard);
        this.emitUI(UIEventName.UICardCollect_closeLookCard, { cardId: this.cardId });
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectLookCard)) {
            return;
        }
        this.onClickCloseBtn();
    }

    private onClickCloseBtn(event?: cc.Event.EventTouch): void {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playExitAnimation();
    }

    protected onDestroy(): void {
        this.lifecycleVersion++;
        this.releaseRetainedCardAtlases();
        super.onDestroy();
    }
}
