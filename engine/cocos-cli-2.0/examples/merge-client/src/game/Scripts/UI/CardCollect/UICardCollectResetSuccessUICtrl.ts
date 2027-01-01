import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ModelName, ServiceName, SoundID } from '../../Config/Constant';
import { ArtPath } from '../../Config/ArtPath';
import { PlistConfig } from '../../Config/PlistConfig';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import MainAsset from '../../Main/MainAsset';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService, SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import DataManager from '../../Manager/DataManager';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import UIUtil from '../Util/UIUtil';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import type UIOpenResources from '../Util/UIOpenResources';
import type { CardCollectResetMode } from './UICardCollectResetUICtrl';

export interface CardCollectResetSuccessData {
    mode: CardCollectResetMode;
    /** 卡包 ID，对应 tbcardrule.id。 */
    id: number;
    num: number;
}

export default class UICardCollectResetSuccessUICtrl extends UIComponent {
    public static prepareView(view: cc.Node): void {
        const root = view.getChildByName('root');
        if (!root) throw new Error('Card Collect reset success root is unavailable');
        root.active = false;
    }

    public static async prepareResources(resources: UIOpenResources): Promise<void> {
        await Promise.all([
            ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson(),
            resources.loadPrefab(ArtPath['FX_kazujiqi'].path),
        ]);
    }

    private mainAsset!: MainAsset;
    private packAtlasRetention?: SpriteAtlasRetention;
    private generation: number = 0;
    private isReady: boolean = false;
    private isClosing: boolean = false;
    private mode: CardCollectResetMode = 'upgrade';
    private notifySuccessOnClose: boolean = false;
    private hasPresented: boolean = false;
    private model?: CardCollectDataModel;
    private season: number = 0;
    private round: number = 0;
    private refreshNotified: boolean = false;
    private closeCompleted: boolean = false;
    private activityEnded: boolean = false;
    private backgroundEffect?: cc.Node;
    private enterAnimationNodes: cc.Node[] = [];
    private enterAnimationScales: Map<cc.Node, number> = new Map();
    private cancelEnterAnimation?: () => void;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.getChildByUrl('root').active = false;
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.onClickContinue, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.CardCollect.toString(),
            this.onActivityEnd,
            this,
        );
    }

    public async initData(data: CardCollectResetSuccessData): Promise<void> {
        if (this.isClosing) return;
        this.model = DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData);
        this.season = this.model?.season ?? 0;
        this.round = this.model?.albumRound ?? 0;
        if (data.mode !== 'upgrade' && data.mode !== 'reset') {
            throw new Error('Card Collect reset success mode is unavailable');
        }
        const config = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(data.id);
        if (!Number.isInteger(data.id) || data.id <= 0 || !config?.res) {
            throw new Error('Card Collect reset success pack is unavailable');
        }
        const num = data.num;
        if (!Number.isInteger(num) || num < 0) {
            throw new Error('Card Collect reset success count is invalid');
        }

        const generation = ++this.generation;
        this.stopEnterAnimation();
        this.mode = data.mode;
        this.hasPresented = false;
        this.isReady = false;
        this.getChildByUrl('root').active = false;
        this.releasePackAtlas();
        this.getChildByUrl('root/levelUptitle').active = data.mode === 'upgrade';
        this.getChildByUrl('root/resetTitle').active = data.mode === 'reset';
        this.getChildByUrl('root/icon').active = false;
        this.getChildByUrl('root/num').active = num > 0;
        UIUtil.setLabelString(this.getChildByUrl('root/num'), `x${num}`);
        UIUtil.setLabelString(this.getChildByUrl('root/clickTip'), '点击空白处继续');

        const [prefab] = await Promise.all([
            this.mainAsset.getPrefab(ArtPath['FX_kazujiqi'].path),
            num > 0 ? this.retainPackAtlas(generation) : Promise.resolve(),
        ]);
        if (!this.isCurrent(generation)) return;
        if (!prefab) throw new Error('Card Collect reset success effect is unavailable');
        if (num > 0) {
            const frame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                config.res,
                PlistConfig.cardCollectBag.name,
            );
            if (!frame) throw new Error('Card Collect reset success pack image is unavailable');
            const icon = this.getChildByUrl('root/icon');
            icon.getComponent(cc.Sprite).spriteFrame = frame;
            icon.active = true;
        }
        const effectNode = this.getChildByUrl('root/bgEffectNode');
        effectNode.destroyAllChildren();
        effectNode.removeAllChildren();
        const effect = cc.instantiate(prefab);
        effect.active = false;
        effect.parent = effectNode;
        this.backgroundEffect = effect;
        this.playEnterAnimation(effect, generation);
    }

    private playEnterAnimation(effect: cc.Node, generation: number): void {
        this.enterAnimationNodes = [
            this.getChildByUrl('root/icon'),
            this.getChildByUrl('root/num'),
            this.getChildByUrl(this.mode === 'upgrade' ? 'root/levelUptitle' : 'root/resetTitle'),
            this.getChildByUrl('root/clickTip'),
        ].filter(node => node.active);
        for (const node of this.enterAnimationNodes) {
            if (!this.enterAnimationScales.has(node)) this.enterAnimationScales.set(node, node.scale);
            UIAnimationUtil.setNodeOpacity(node, 0);
        }
        const cancelled = new Promise<void>(resolve => {
            this.cancelEnterAnimation = resolve;
        });
        this.getChildByUrl('root').active = true;
        this.hasPresented = true;
        // 初始化在资源就绪后返回，分段动画在本页显示后继续。
        void Promise.race([this.playEnterSequence(effect, generation), cancelled])
            .then((): void => {
                if (!this.isCurrent(generation)) return;
                this.cancelEnterAnimation = undefined;
                this.enterAnimationNodes = [];
                this.isReady = true;
            })
            .catch((error: unknown): void => {
                if (!this.isCurrent(generation)) return;
                console.error('Card Collect reset success entry animation failed', error);
                this.closeUI(this.hasPresented);
            });
    }

    private async playEnterSequence(effect: cc.Node, generation: number): Promise<void> {
        const rewardNodes = [this.getChildByUrl('root/icon'), this.getChildByUrl('root/num')].filter(
            node => node.active,
        );
        await Promise.all(rewardNodes.map(node => this.playNodeEnterAnimation(node)));
        if (!this.isCurrent(generation)) return;
        effect.active = true;
        effect.getComponent(cc.Animation)?.play(ArtPath['FX_kazujiqi'].clip);
        await Promise.all([
            this.playNodeEnterAnimation(
                this.getChildByUrl(this.mode === 'upgrade' ? 'root/levelUptitle' : 'root/resetTitle'),
                0.2,
            ),
            this.playNodeEnterAnimation(this.getChildByUrl('root/clickTip'), 0.35),
        ]);
    }

    private playNodeEnterAnimation(node: cc.Node, delay: number = 0): Promise<void> {
        const scale = this.enterAnimationScales.get(node) ?? node.scale;
        return UIAnimationUtil.playFadeScaleAnimationAsync({
            node,
            initialScale: scale * 0.6,
            steps: [
                { scale: scale * 1.1, duration: 0.16 },
                { scale, duration: 0.08 },
            ],
            delay,
        });
    }

    private stopEnterAnimation(): void {
        this.isReady = false;
        const cancel = this.cancelEnterAnimation;
        this.cancelEnterAnimation = undefined;
        for (const node of this.enterAnimationNodes) {
            if (cc.isValid(node)) cc.Tween.stopAllByTarget(node);
        }
        this.enterAnimationNodes = [];
        this.enterAnimationScales.forEach((scale: number, node: cc.Node): void => {
            if (cc.isValid(node)) node.scale = scale;
        });
        if (this.backgroundEffect && cc.isValid(this.backgroundEffect)) {
            this.backgroundEffect.getComponent(cc.Animation)?.stop();
        }
        cancel?.();
    }

    private onClickContinue(): void {
        if (!this.isReady || this.isClosing) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI(true);
    }

    private async retainPackAtlas(generation: number): Promise<void> {
        const retention = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).retainSpriteAtlasBatch(
            [PlistConfig.cardCollectBag.name],
        );
        if (!this.isCurrent(generation)) {
            retention.release();
            return;
        }
        this.packAtlasRetention = retention;
    }

    private releasePackAtlas(): void {
        this.packAtlasRetention?.release();
        this.packAtlasRetention = undefined;
    }

    private onKeyCodeBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UICardCollectResetSuccess)) this.closeUI(this.hasPresented);
    }

    private onActivityEnd(): void {
        this.activityEnded = true;
        this.notifySuccessOnClose = false;
        this.closeUI();
    }

    private isSeasonCurrent(): boolean {
        return (
            !this.activityEnded &&
            !!this.model &&
            this.model === DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData) &&
            this.model.season === this.season &&
            this.model.albumRound === this.round &&
            this.model.isOpen()
        );
    }

    private notifyRefresh(): void {
        if (this.refreshNotified || !this.isSeasonCurrent()) return;
        this.refreshNotified = true;
        this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
    }

    private isCurrent(generation: number): boolean {
        return (
            generation === this.generation && !this.isClosing && cc.isValid(this, true) && cc.isValid(this.node, true)
        );
    }

    private closeUI(notifySuccess: boolean = false): void {
        if (this.isClosing) return;
        this.notifySuccessOnClose = notifySuccess;
        this.isClosing = true;
        this.generation++;
        this.stopEnterAnimation();
        this.playCloseScaleAction((): void => {
            const notifySuccessOnClose = this.notifySuccessOnClose;
            this.closeCompleted = true;
            UIManager.Instance.DestroyUIView(UIName.UICardCollectResetSuccess);
            if (notifySuccessOnClose && this.isSeasonCurrent()) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, {
                    text: this.mode === 'upgrade' ? '卡册升级成功！' : '卡册重集成功！',
                });
            }
            this.notifyRefresh();
        }, this.getChildByUrl('root'));
    }

    protected onDestroy(): void {
        if (!this.closeCompleted) this.notifyRefresh();
        this.isClosing = true;
        this.generation++;
        this.stopEnterAnimation();
        this.enterAnimationScales.clear();
        this.releasePackAtlas();
        this.getChildByUrl('mask').off(cc.Node.EventType.TOUCH_END, this.onClickContinue, this);
        cc.Tween.stopAllByTarget(this.getChildByUrl('root'));
        super.onDestroy();
    }
}
