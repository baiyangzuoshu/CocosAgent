import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { ArtPath } from '../../Config/ArtPath';
import { ActivityType, UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import type { Item } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import type { CardCollectRestartSuccessData } from '../../Config/types';
import UICommonItemUICtrl, { UICommonItemStyle } from '../Common/UICommonItemUICtrl';
import UIUtil from '../Util/UIUtil';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import type UIOpenResources from '../Util/UIOpenResources';
import type { CardCollectResetTipData } from './UICardCollectResetTipUICtrl';
import type { CardCollectResetSuccessData } from './UICardCollectResetSuccessUICtrl';

export type CardCollectResetMode = 'upgrade' | 'reset';

export interface CardCollectResetData {
    mode: CardCollectResetMode;
    rewards?: Item[];
}

export default class UICardCollectResetUICtrl extends UIComponent {
    public static prepareView(view: cc.Node): void {
        const root = view.getChildByName('root');
        if (!root) throw new Error('Card Collect reset root is unavailable');
        root.active = false;
    }

    public static async prepareResources(resources: UIOpenResources): Promise<void> {
        await Promise.all([
            ServiceLocator.get<IJsonService>(ServiceName.Json).loadCardCollectJson(),
            resources.loadPrefab(UIName.UICommonItem),
            resources.loadPrefab(ArtPath['FX_kacegaoji'].path),
        ]);
    }

    private model: CardCollectDataModel | undefined = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    );
    private mainAsset!: MainAsset;
    private mode: CardCollectResetMode = 'upgrade';
    private generation: number = 0;
    private isReady: boolean = false;
    private isClosing: boolean = false;
    private isRestarting: boolean = false;
    private season: number = this.model?.season ?? 0;
    private restartSucceeded: boolean = false;
    private pendingCloseAction?: () => void;
    private bookEffect?: cc.Node;
    private enterAnimationNodes: cc.Node[] = [];
    private enterAnimationScales: Map<cc.Node, number> = new Map();
    private cancelEnterAnimation?: () => void;

    public onLoad(): void {
        super.onLoad();
        this.adaptUI();
        this.mainAsset = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.getChildByUrl('root').active = false;

        this.AddButtonListener('root/startBtn', this.onClickConfirm, this);
        this.AddButtonListener('root/laterBtn', this.onClickLater, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionRestartSuccess, this.onRestartSuccess, this);
        this.addUIEventListener(UIEventName.UICardCollect_getCardCollectionRestartFailed, this.onRestartFailed, this);
        this.addUIEventListener(
            UIEventName.UIActivity_activityEnd + ActivityType.CardCollect.toString(),
            this.onActivityEnd,
            this,
        );
        this.updateButtons();
    }

    public async initData(data: CardCollectResetData): Promise<void> {
        if (this.isClosing) return;
        if (data.mode !== 'upgrade' && data.mode !== 'reset') {
            throw new Error('Card Collect reset mode is unavailable');
        }

        const generation = ++this.generation;
        this.stopEnterAnimation();
        this.isReady = false;
        this.mode = data.mode;
        this.season = this.model?.season ?? 0;
        this.getChildByUrl('root').active = false;
        this.updateButtons();
        const rewards = (data.rewards ?? this.model?.getWholeGroup()?.update_reward ?? []).map(
            (reward: Item): Item => ({ id: reward.id, num: reward.num }),
        );
        this.updatePresentation(rewards.length > 0);

        const [itemPrefab, bookPrefab] = await Promise.all([
            this.mainAsset.getPrefab(UIName.UICommonItem),
            this.mainAsset.getPrefab(ArtPath['FX_kacegaoji'].path),
        ]);
        if (!this.isCurrent(generation)) return;
        if (!itemPrefab || !bookPrefab) {
            throw new Error('Card Collect reset resources are unavailable');
        }

        const book = this.replaceEffect(this.getChildByUrl('root/iconEffectNode'), bookPrefab);
        this.bookEffect = book;
        this.updateRewards({ rewards, prefab: itemPrefab });
        this.playEnterAnimation(book, generation);
    }

    private playEnterAnimation(book: cc.Node, generation: number): void {
        const icon = this.getChildByUrl('root/iconEffectNode');
        const contentNodes = [
            this.getChildByUrl(this.mode === 'upgrade' ? 'root/levelUptitle' : 'root/resetTitle'),
            this.getChildByUrl('root/rewardNode'),
            this.getChildByUrl('root/startBtn'),
            this.getChildByUrl('root/laterBtn'),
            this.getChildByUrl('root/desc'),
        ].filter((node: cc.Node): boolean => node.active);
        const particles = book.getComponentsInChildren(cc.ParticleSystem);
        particles.forEach((particle: cc.ParticleSystem): void => particle.stopSystem());
        this.enterAnimationNodes = [icon, ...contentNodes];
        for (const node of this.enterAnimationNodes) {
            if (!this.enterAnimationScales.has(node)) this.enterAnimationScales.set(node, node.scale);
            UIAnimationUtil.setNodeOpacity(node, 0);
        }
        const cancelled = new Promise<void>(resolve => {
            this.cancelEnterAnimation = resolve;
        });
        this.getChildByUrl('root').active = true;
        const animation = this.playNodeEnterAnimation(icon).then(async (): Promise<void> => {
            if (!this.isCurrent(generation)) return;
            const buttonDelay = (contentNodes.indexOf(this.getChildByUrl('root/startBtn')) + 2) / 10;
            await Promise.all(
                contentNodes.map((node: cc.Node, index: number): Promise<void> =>
                    this.playNodeEnterAnimation(
                        node,
                        node === this.getChildByUrl('root/laterBtn') ? buttonDelay : (index + 2) / 10,
                    ),
                ),
            );
        });
        book.getComponent(cc.Animation)?.play(ArtPath['FX_kacegaoji'].clip);
        particles.forEach((particle: cc.ParticleSystem): void => particle.resetSystem());
        // 初始化只等待资源准备；动画在开窗事务显示本页后继续播放。
        void Promise.race([animation, cancelled])
            .then((): void => {
                if (!this.isCurrent(generation)) return;
                this.cancelEnterAnimation = undefined;
                this.enterAnimationNodes = [];
                this.isReady = true;
                this.updateButtons();
            })
            .catch((error: unknown): void => {
                if (!this.isCurrent(generation)) return;
                console.error('Card Collect reset entry animation failed', error);
                this.closeUI();
            });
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
        const cancel = this.cancelEnterAnimation;
        this.cancelEnterAnimation = undefined;
        for (const node of this.enterAnimationNodes) {
            if (cc.isValid(node)) cc.Tween.stopAllByTarget(node);
        }
        this.enterAnimationNodes = [];
        this.enterAnimationScales.forEach((scale: number, node: cc.Node): void => {
            if (cc.isValid(node)) node.scale = scale;
        });
        if (this.bookEffect && cc.isValid(this.bookEffect)) {
            this.bookEffect.getComponent(cc.Animation)?.stop();
            this.bookEffect
                .getComponentsInChildren(cc.ParticleSystem)
                .forEach((particle: cc.ParticleSystem): void => particle.stopSystem());
        }
        cancel?.();
    }

    private updatePresentation(hasRewards: boolean): void {
        const upgrading = this.mode === 'upgrade';
        this.getChildByUrl('root/levelUptitle').active = upgrading;
        this.getChildByUrl('root/resetTitle').active = !upgrading;
        this.getChildByUrl('root/rewardNode').active = hasRewards;
        UIUtil.setLabelString(this.getChildByUrl('root/startBtn/title'), upgrading ? '升级卡册' : '重集卡册');
        UIUtil.setLabelString(
            this.getChildByUrl('root/desc'),
            upgrading
                ? '升级卡册后，你当前已获得的卡牌将被清空，且无法恢复。'
                : '重集卡册后，你当前已获得的卡牌将被清空，且无法恢复。',
        );
    }

    private replaceEffect(parent: cc.Node, prefab: cc.Prefab): cc.Node {
        parent.destroyAllChildren();
        parent.removeAllChildren();
        const effect = cc.instantiate(prefab);
        effect.parent = parent;
        return effect;
    }

    private updateRewards(data: { rewards: Item[]; prefab: cc.Prefab }): void {
        const parent = this.getChildByUrl('root/rewardNode/rewards');
        parent.destroyAllChildren();
        parent.removeAllChildren();
        for (const reward of data.rewards) {
            const item = cc.instantiate(data.prefab);
            item.parent = parent;
            const ctrl = item.getComponent(UICommonItemUICtrl) || item.addComponent(UICommonItemUICtrl);
            ctrl.initData({ id: reward.id, num: reward.num, style: UICommonItemStyle.NumRight });
        }
        parent.getComponent(cc.Layout)?.updateLayout();
        const batch = parent.getComponent(BatchItems2x) || parent.addComponent(BatchItems2x);
        batch.itemDepth = 1;
        batch.viewportCulling = false;
        batch.refresh();
    }

    private updateButtons(): void {
        this.getChildByUrl('root/startBtn').getComponent(cc.Button).interactable =
            this.isReady && !this.isClosing && !this.isRestarting;
        this.getChildByUrl('root/laterBtn').getComponent(cc.Button).interactable =
            this.isReady && !this.isClosing && !this.isRestarting;
    }

    private onClickConfirm(): void {
        if (!this.isReady || this.isClosing || this.isRestarting) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.model?.hasExchangeRedPoint()) {
            const data: CardCollectResetTipData = { mode: this.mode };
            this.closeUI((): void => {
                this.emitUI(UIControllerName.UIController_UICardCollectResetTip, data);
            });
            return;
        }
        this.continueReset();
    }

    private continueReset(): void {
        this.isRestarting = true;
        this.updateButtons();
        if (!this.model?.netCardCollectionRestart()) this.onRestartFailed();
    }

    private onRestartSuccess(data: CardCollectRestartSuccessData): void {
        if (!this.isRestarting || this.isClosing) return;
        this.restartSucceeded = true;
        const reward = data.reward;
        this.closeUI((): void => {
            if (!reward) {
                this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
                return;
            }
            const successData: CardCollectResetSuccessData = { mode: this.mode, id: reward.id, num: reward.num };
            this.emitUI(UIControllerName.UIController_UICardCollectResetSuccess, successData);
        });
    }

    private onRestartFailed(): void {
        if (!this.isRestarting || this.isClosing) return;
        this.isRestarting = false;
        this.updateButtons();
    }

    private onClickLater(): void {
        if (!this.isReady || this.isClosing || this.isRestarting) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (this.isRestarting) return;
        if (UIUtil.canHandleKeyCodeBack(UIName.UICardCollectReset)) this.closeUI();
    }

    private onActivityEnd(): void {
        this.pendingCloseAction = undefined;
        this.restartSucceeded = false;
        this.closeUI();
    }

    private isSeasonCurrent(): boolean {
        return (
            !!this.model &&
            this.model === DataManager.getInstance().getModel<CardCollectDataModel>(ModelName.CardCollectData) &&
            this.model.season === this.season &&
            this.model.isOpen()
        );
    }

    private isCurrent(generation: number): boolean {
        return (
            generation === this.generation && !this.isClosing && cc.isValid(this, true) && cc.isValid(this.node, true)
        );
    }

    private closeUI(onClosed?: () => void): void {
        if (this.isClosing) return;
        this.pendingCloseAction = onClosed;
        this.isClosing = true;
        this.generation++;
        this.stopEnterAnimation();
        this.updateButtons();
        this.playCloseScaleAction((): void => {
            const action = this.pendingCloseAction;
            this.pendingCloseAction = undefined;
            this.restartSucceeded = false;
            UIManager.Instance.DestroyUIView(UIName.UICardCollectReset);
            if (this.isSeasonCurrent()) action?.();
        }, this.getChildByUrl('root'));
    }

    protected onDestroy(): void {
        if (this.restartSucceeded && this.isSeasonCurrent()) this.emitUI(UIEventName.UICardCollect_refreshAfterRestart);
        this.restartSucceeded = false;
        this.pendingCloseAction = undefined;
        this.isClosing = true;
        this.generation++;
        this.stopEnterAnimation();
        this.enterAnimationScales.clear();
        const root = this.getChildByUrl('root');
        if (root) cc.Tween.stopAllByTarget(root);
        super.onDestroy();
    }
}
