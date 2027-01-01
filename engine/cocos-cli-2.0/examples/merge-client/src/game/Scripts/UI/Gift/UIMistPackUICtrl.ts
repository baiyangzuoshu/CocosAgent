import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIActivity, { type ActivityEndReason } from '../../../FrameWork/ui/UIActivity';
import { Items, ModelName, ServiceName, SoundID } from '../../Config/Constant';
import { PlistConfig } from '../../Config/PlistConfig';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { ActivityType, UIName } from '../../Config/UIName';
import ActivityBaseModel from '../../DataModel/ActivityBaseModel';
import type MistPackDataModel from '../../DataModel/MistPackDataModel';
import type { MistPackPanel, MistPackReward } from '../../DataModel/MistPackDataModel';
import DataManager from '../../Manager/DataManager';
import PlayerManager from '../../Manager/PlayerManager';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UIUtil from '../Util/UIUtil';

export default class UIMistPackUICtrl extends UIActivity<MistPackDataModel> {
    private displayed?: MistPackPanel;
    private presented = false;
    private reloading = false;
    private confirmation?: { panel: MistPackPanel; version: number; confirmed: boolean };
    private confirmEvent = '';
    private rewardSequence = 0;
    private actionHelp!: ActionHelp;
    private useButton!: cc.Button;
    private popupOwner?: UIManager;
    private dialog?: { pathName: string; node?: cc.Node };

    private async prepareResources(): Promise<void> {
        const paths = [UIName.UICommonReward, UIName.UICommonBuyTip];
        await this.registerPrefabs(paths);
        if (!this.checkActivityOwner()) return;
        if (paths.some(path => !this.getPrefab(path))) throw new Error('礼包弹窗资源未就绪');
        // 展示接口会写入已查看状态，必须先确认当前主题的道具帧可用。
        const theme = this.model.theme;
        if (theme === ActivityType.MistBoard2) {
            await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadItems4SpriteAtlas(true);
            if (!this.checkActivityOwner()) return;
        }
        for (const id of [Items.Shovel, Items.Gem, Items.Power]) {
            if (!this.getRewardSpriteFrame(id, theme)) throw new Error('礼包奖励图集未就绪');
        }
    }

    public onLoad(): void {
        super.onLoad();
        this.init(UIName.UIMistPack, false);
        this.getChildByUrl('bg').active = false;
        const model = this.getActivityModel();
        model?.refreshIfDirty();
        if (!model?.isOpen() || model.buying || model.checking) {
            if (model?.checking) model.refreshOverview();
            this.closeSelf();
            return;
        }
        this.timeLabel = this.getChildByUrl('bg/ddp_time_bg01/time').getComponent(cc.Label);
        this.popupOwner = UIManager.Instance;
        this.popupOwner.startPopSleep();
        this.actionHelp = new ActionHelp(this.getChildByUrl('bg/right/lock'), () => this.checkActivityOwner());
        this.useButton = this.getChildByUrl('bg/useBtn').getComponent(cc.Button);
        this.useButton.interactable = false;
        this.AddButtonListener('bg/btn_close', this.close, this);
        this.AddButtonListener('bg/useBtn', this.confirmPurchase, this);
        this.confirmEvent = `${UIEventName.MistPack_confirm}:${this.node.uuid}`;
        this.addUIEventListener(this.confirmEvent, this.onConfirmed, this);
        this.addUIEventListener(`${this.confirmEvent}:failed`, this.cancelConfirmation, this);
        this.addUIEventListener(UIEventName.UIView_Opened, this.onViewOpened, this);
        this.addUIEventListener(UIEventName.UIView_Closed, this.onViewClosed, this);
        this.addUIEventListener(UIEventName.MistPack_changed, this.onStateChanged, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
    }

    protected getActivityModel(): MistPackDataModel | undefined {
        return DataManager.getInstance()?.getModel<MistPackDataModel>(ModelName.MistPackData);
    }

    protected getActivityPeriod(): string {
        return this.model.period;
    }

    protected getActivityDeadline(): number | undefined {
        return this.displayed?.['end_time'];
    }

    protected formatActivityTime(seconds: number): string {
        return ActivityBaseModel.formatRemain(seconds);
    }

    public async initData(digBoardId?: string): Promise<void> {
        if (!this.checkActivityOwner()) return;
        const version = this.model.overviewVersion;
        // 按点击时的来源校验，避免资源加载期间切换页面导致首页查看被计入挖掘限频。
        const fromDig = digBoardId !== undefined;
        const boardPath = this.model.theme === ActivityType.MistBoard2 ? UIName.UIGameMist2 : UIName.UIGameMist;
        const origin = this.popupOwner?.GetUIView(fromDig ? boardPath : UIName.UIMain);
        const current = (): boolean => this.model.overviewVersion === version &&
            !!origin && cc.isValid(origin, true) && origin.activeInHierarchy && this.canOperate();
        try {
            if (!current() || (fromDig && origin.uuid !== digBoardId)) return;
            await this.prepareResources();
            if (!current() || (fromDig && !this.model.canShowDigPopup())) return;
            const panel = await this.model.loadPanel();
            if (!current() || panel !== this.model.panel) return;
            this.showPanel(panel);
            if (!current()) return;
            this.getChildByUrl('bg').active = true;
            this.presented = true;
            this.model.markViewed(panel, fromDig);
            this.refreshButton();
            this.playPopEnterAction();
            this.actionHelp.mountClockEffect(this.getChildByUrl('bg/ddp_time_bg01/common_icon_time'));
        } catch (error) {
            if (this.checkActivityOwner()) this.showError(error);
        } finally {
            if (!this.presented && !this.isClosing && cc.isValid(this, true) && cc.isValid(this.node, true)) this.closeSelf();
        }
    }

    private isBusy(): boolean {
        return this.reloading || this.isSettling();
    }

    private showPanel(panel: MistPackPanel): void {
        const theme = panel['theme'];
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const name = json.getTbActivityData(theme)?.name;
        const background = this.getChildByUrl(`bg/themeBg_${theme}`);
        this.getChildByUrl('bg/themeBg').active = !background;
        if (background) background.active = true;
        UIUtil.setLabelString(this.getChildByUrl('bg/useBtn/num'), String(panel['cost']));
        this.renderColumn('left', panel['reward'], theme);
        this.renderColumn('right', panel['bonus'], theme);
        this.actionHelp.resetLock(panel['bonus'].length > 0);
        this.displayed = panel;
        if (this.refreshActivity()) this.refreshButton();
    }

    private getRewardSpriteFrame(id: number, theme: number): cc.SpriteFrame | undefined {
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        if (theme === ActivityType.MistBoard2 && id === Items.Shovel) {
            return atlas.getSpriteFrame(String(id), PlistConfig.synitem4_1.name);
        }
        const item = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(id);
        return item ? atlas.getSpriteFrame(String(item.res), item.document) : undefined;
    }

    private renderColumn(side: 'left' | 'right', rewards: MistPackReward[], theme: number): void {
        const root = this.getChildByUrl(`bg/${side}/reward`);
        const template = this.getChildByUrl('bg/item');
        for (const old of root.children.slice()) {
            old.removeFromParent();
            old.destroy();
        }
        const spacing = Math.min(template.height, root.height / Math.max(1, rewards.length));
        rewards.forEach((reward, index) => {
            const frame = this.getRewardSpriteFrame(reward['id'], theme);
            if (!frame) throw new Error('礼包道具图标不可用');
            const node = cc.instantiate(template);
            node.parent = root;
            node.setPosition(0, (rewards.length / 2 - index) * spacing);
            node.setScale(spacing / template.height);
            node.getChildByName('sp').getComponent(cc.Sprite).spriteFrame = frame;
            const numL = node.getChildByName('numL');
            const numR = node.getChildByName('numR');
            numL.active = side === 'left';
            numR.active = side === 'right';
            UIUtil.setLabelString(side === 'left' ? numL : numR, `x${reward['num']}`);
            node.getChildByName('common_details').active = false;
            node.active = true;
        });
    }

    protected onActivityResume(): void {
        this.onStateChanged();
    }

    protected onActivityEnd(reason: ActivityEndReason): void {
        this.useButton.interactable = false;
        // 活动和棋盘到期由总览模型处理，只有档位单独到期才需要补查。
        if (reason === 'deadline') this.model.refreshOverview();
    }

    private onStateChanged(): void {
        if (!this.canOperate() || !this.presented || this.reloading) return;
        this.refreshButton();
        if (!this.model.panel && !this.model.checking && !this.model.buying) void this.reloadPanel();
    }

    private async reloadPanel(): Promise<void> {
        this.reloading = true;
        try {
            const panel = await this.model.loadPanel();
            if (this.refreshActivity() && panel === this.model.panel) this.showPanel(panel);
        } catch (error) {
            if (this.checkActivityOwner()) {
                this.showError(error);
                this.closeSelf();
            }
        } finally {
            this.reloading = false;
            if (this.checkActivityOwner()) this.refreshButton();
        }
    }

    private refreshButton(): void {
        this.useButton.interactable = this.presented && !this.isBusy() && !this.confirmation && !!this.displayed &&
            this.model.canBuy(this.displayed);
    }

    private confirmPurchase(): void {
        const panel = this.displayed;
        if (!this.presented || !panel || this.reloading || this.confirmation || !this.canOperate() ||
            !this.model.canBuy(panel) || UIManager.Instance.GetUIView(UIName.UICommonBuyTip)) return;
        const balance = this.model.diamondBalance;
        if (balance === undefined) {
            this.showError(new Error('无法获取钻石余额，请稍后重试'));
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.confirmation = { panel, version: this.model.overviewVersion, confirmed: false };
        this.dialog = { pathName: UIName.UICommonBuyTip };
        this.refreshButton();
        this.emitUI(UIControllerName.UIController_UICommonBuyTip, {
            type: 2,
            shop_id: 0,
            texts: ['', String(panel['cost']), '1+1超值礼包', String(balance)],
            callBack: this.confirmEvent,
            failedCallback: `${this.confirmEvent}:failed`,
        });
    }

    private onConfirmed(): void {
        if (this.confirmation) this.confirmation.confirmed = true;
    }

    private cancelConfirmation(): void {
        this.confirmation = undefined;
        if (this.dialog?.pathName === UIName.UICommonBuyTip) this.dialog = undefined;
        if (this.checkActivityOwner()) this.refreshButton();
    }

    private onViewOpened(data: { pathName: string }): void {
        if (!this.dialog || this.dialog.node || data.pathName !== this.dialog.pathName || !this.checkActivityOwner()) return;
        this.dialog.node = this.popupOwner?.GetUIView(data.pathName);
    }

    private onViewClosed(data: { pathName: string }): void {
        if (data.pathName === this.dialog?.pathName) this.dialog = undefined;
        const confirmation = this.confirmation;
        if (data.pathName !== UIName.UICommonBuyTip || !confirmation) return;
        // 确认框关闭与确认回调在同一调用栈内，关闭事件可能先到达。
        void Promise.resolve().then(() => {
            if (this.confirmation !== confirmation) return;
            this.cancelConfirmation();
            const panel = confirmation.panel;
            if (!confirmation.confirmed || this.reloading || confirmation.version !== this.model.overviewVersion ||
                !this.canOperate() || !this.model.canBuy(panel)) return;
            const balance = this.model.diamondBalance;
            if (balance === undefined) {
                this.showError(new Error('无法获取钻石余额，请稍后重试'));
            } else if (balance < panel['cost']) {
                if (PlayerManager.getInstance().canBuyDiamond === 0) this.emitUI(UIControllerName.UIController_UIDiamondTip);
                else this.emitUI(UIControllerName.UIController_UIDiamondBuy, panel['cost']);
            } else {
                void this.purchase(panel);
            }
        });
    }

    private async purchase(panel: MistPackPanel): Promise<void> {
        if (!this.beginSettlement()) return;
        this.refreshButton();
        try {
            const result = await this.model.buy(panel);
            if (!this.checkActivityOwner()) return;
            this.showReward(result['reward'], () => this.showBonus(result['bonus']));
        } catch (error) {
            if (!this.finishSettlement()) return;
            this.showError(error);
            this.onStateChanged();
        }
    }

    private showReward(rewards: MistPackReward[], onClosed: () => void): void {
        const event = `${UIEventName.MistPack_rewardClosed}:${this.node.uuid}:${++this.rewardSequence}`;
        const finish = (): void => {
            this.removeUIEventListener(event, finish, this);
            this.dialog = undefined;
            if (this.checkActivityOwner()) onClosed();
        };
        this.dialog = { pathName: UIName.UICommonReward };
        this.addUIEventListener(event, finish, this);
        this.emitUI(UIControllerName.UIController_UICommonReward, {
            rewards, closeCallback: event, failedCallback: event,
        });
    }

    private showBonus(bonus: MistPackReward[]): void {
        if (!bonus.length) {
            this.finishRewards();
            return;
        }
        this.actionHelp.playLockDrop(() => this.showReward(bonus, () => this.finishRewards()));
    }

    private finishRewards(): void {
        if (!this.finishSettlement()) return;
        if (!this.model.panel) {
            this.onStateChanged();
            return;
        }
        try {
            this.showPanel(this.model.panel);
        } catch (error) {
            this.showError(error);
            this.closeSelf();
        }
    }

    private showError(error: unknown): void {
        const message = error && typeof error === 'object' && 'msg' in error ? error['msg'] : undefined;
        const text = this.model.checking ? '正在核对礼包状态，请稍后再试' : error instanceof Error ? error.message :
            typeof message === 'string' && !message.startsWith('msg.') && !message.startsWith('{') ? message : '礼包暂不可用';
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text, error });
    }

    private onBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIMistPack)) this.close();
    }

    private close(): void {
        if (this.isBusy() || !this.presented || (this.confirmation && this.dialog?.node)) return;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    protected onDestroy(): void {
        this.actionHelp?.stopLockDrop();
        this.confirmation = undefined;
        if (this.dialog?.node && cc.isValid(this.dialog.node, true)) {
            this.popupOwner?.DestroyUIView(this.dialog.pathName, this.dialog.node);
        }
        this.dialog = undefined;
        this.popupOwner?.endPopSleep();
        this.popupOwner = undefined;
        super.onDestroy();
    }
}

class ActionHelp {
    private readonly lockY: number;
    private lockDrop?: cc.Tween<cc.Node>;

    constructor(private readonly lock: cc.Node, private readonly isCurrent: () => boolean) {
        this.lockY = lock.y;
    }

    public mountClockEffect(target: cc.Node): void {
        void UIUtil.add_FX_zhizhendonghua(target, 0.8);
    }

    public resetLock(visible: boolean): void {
        this.stopLockDrop();
        this.lock.y = this.lockY;
        this.lock.angle = 0;
        this.lock.opacity = 255;
        this.lock.active = visible;
    }

    public playLockDrop(onComplete: () => void): void {
        if (this.lockDrop) return;
        const tween = cc.tween(this.lock)
            .to(0.06, { angle: 12 })
            .to(0.06, { angle: -12 })
            .to(0.06, { angle: 0 })
            .by(0.42, { y: -110, angle: -45, opacity: -255 }, { easing: 'sineIn' });
        this.lockDrop = tween;
        tween.call(() => {
            if (this.lockDrop !== tween) return;
            this.lockDrop = undefined;
            if (!this.isCurrent()) return;
            this.lock.active = false;
            onComplete();
        }).start();
    }

    public stopLockDrop(): void {
        const tween = this.lockDrop;
        this.lockDrop = undefined;
        tween?.stop();
    }
}
