import { EventManager } from '../../FrameWork/manager/EventManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { SoundID } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import { UIName } from '../Config/UIName';
import MainAsset from '../Main/MainAsset';
import UIUtil from '../UI/Util/UIUtil';

const entranceSeconds = 0.25;
const slideSoundGain = Math.pow(10, -9 / 20);
const scoreBannerOverlays = [
    UIName.UICardTip,
    UIName.UICommonGameIcon,
    UIName.UICommonGameMoreIcon,
    UIName.UICommonGameTip,
    UIName.UIFireChooseTip,
    UIName.UIOrderTips,
    UIName.UISpeedTip,
];
const overlayNodeNames = new Set(scoreBannerOverlays.map(path => path.slice(path.lastIndexOf('/') + 1)));

export interface BakingBoardScore {
    readonly own: number;
    readonly opponent: number;
    readonly target: number;
    readonly round: number;
    readonly endTime: number;
    readonly matchId: string;
    readonly showBanner: boolean;
}

class TeamScoreView {
    private readonly label: cc.Label;
    private readonly fill: cc.Sprite;
    private readonly leading: cc.Node;
    private readonly trailing: cc.Node;

    constructor(
        node: cc.Node,
        private readonly direction: number,
    ) {
        this.label = node.getChildByName('score').getComponent(cc.Label);
        this.fill = cc.find('track/fill', node).getComponent(cc.Sprite);
        this.leading = cc.find('portrait/leading', node);
        this.trailing = cc.find('portrait/trailing', node);
    }

    public render(score: number, target: number): void {
        this.label.string = `${Math.round(score)}/${target}`;
        this.fill.fillRange = target > 0 ? this.direction * Math.min(1, score / target) : 0;
    }

    public setLeading(leading: boolean): void {
        this.leading.active = leading;
        this.trailing.active = !leading;
    }
}

interface BakingScoreTransition {
    readonly from: BakingBoardScore;
    readonly to: BakingBoardScore;
}

/** 保存局内最新比分，按模型的展示标记播放提示。 */
export default class BakingScoreBanner extends cc.Component {
    private banner?: cc.Node;
    private fadeNodes: cc.Node[] = [];
    private ownView?: TeamScoreView;
    private opponentView?: TeamScoreView;
    private loading = false;
    private lastShown?: BakingBoardScore;
    private latestScore?: BakingBoardScore;
    private animation?: BakingScoreTransition;
    private readonly queue: BakingScoreTransition[] = [];
    private elapsed = 0;

    public updateScore(score: BakingBoardScore): void {
        const latest = this.latestScore;
        if (
            latest &&
            (score.matchId !== latest.matchId ||
                score.round !== latest.round ||
                score.endTime !== latest.endTime ||
                score.target !== latest.target)
        )
            this.reset();
        const from = this.latestScore ?? score;
        this.latestScore = score;
        if (score.showBanner !== true || !this.node.activeInHierarchy) return;
        const previous = this.queue[this.queue.length - 1]?.to ?? this.lastShown;
        if (previous && score.own === previous.own && score.opponent === previous.opponent) return;
        this.queue.push({ from, to: score });
        this.tryStartBanner();
    }

    public reset(): void {
        this.queue.length = 0;
        this.finishAnimation();
        this.lastShown = undefined;
        this.latestScore = undefined;
    }

    protected onEnable(): void {
        const events = EventManager.getInstance();
        events.on(UIEventName.UIView_Closed, this.tryStartBanner, this);
        events.on(UIEventName.UIMain_setMask, this.onPopupMaskChanged, this);
    }

    protected onDisable(): void {
        const events = EventManager.getInstance();
        events.off(UIEventName.UIView_Closed, this.tryStartBanner, this);
        events.off(UIEventName.UIMain_setMask, this.onPopupMaskChanged, this);
        this.reset();
    }

    protected onDestroy(): void {
        if (this.banner && cc.isValid(this.banner, true)) this.banner.destroy();
    }

    private onPopupMaskChanged(visible: boolean): void {
        // 队尾弹窗加载失败时没有界面关闭事件，撤掉队列遮罩后再检查一次。
        if (!visible) this.tryStartBanner();
    }

    private async load(): Promise<void> {
        this.loading = true;
        try {
            const owner = this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
            const prefab = await owner.getPrefab(UIName.UIBakingScoreBanner);
            if (!cc.isValid(this, true) || !this.queue.length) return;
            if (!prefab) {
                this.queue.length = 0;
                return;
            }
            const banner = cc.instantiate(prefab);
            banner.active = false;
            banner.parent = this.node.parent;
            this.banner = banner;
            // 自定义引擎可能关闭透明度级联，直接控制实际绘制图片和文字的节点。
            this.fadeNodes = banner.getComponentsInChildren(cc.RenderComponent).map(component => component.node);
            this.ownView = new TeamScoreView(banner.getChildByName('own'), 1);
            this.opponentView = new TeamScoreView(banner.getChildByName('opponent'), -1);
            this.tryStartBanner();
        } catch (error) {
            if (cc.isValid(this, true)) {
                this.reset();
                cc.error('[BakingScoreBanner] 比分条加载失败', error);
            }
        } finally {
            this.loading = false;
        }
    }

    private onBoard(): boolean {
        return (
            this.node.activeInHierarchy &&
            !UIManager.Instance.hasPendingPopup() &&
            UIUtil.getTopUIViewInfo(scoreBannerOverlays)?.pathName === UIName.UIGame
        );
    }

    private syncLayer(): void {
        const banner = this.banner;
        if (!banner) return;
        // 飞行图标可直接挂在 UI 根节点，不一定登记到窗口栈。
        let highest = this.node;
        for (const sibling of this.node.parent.children) {
            if (
                sibling.activeInHierarchy &&
                (sibling === this.node || overlayNodeNames.has(sibling.name)) &&
                sibling.zIndex >= highest.zIndex
            ) {
                highest = sibling;
            }
        }
        banner.zIndex = highest.zIndex;
        if (banner.getSiblingIndex() < highest.getSiblingIndex()) {
            banner.setSiblingIndex(highest.getSiblingIndex());
        }
    }

    protected lateUpdate(): void {
        if (this.animation) this.syncLayer();
    }

    private tryStartBanner(): void {
        if (!this.queue.length) return;
        if (!this.onBoard()) {
            // 弹窗遮挡期间只保留最后一次符合展示条件的比分变化。
            if (this.queue.length > 1) this.queue.splice(0, this.queue.length - 1);
            return;
        }
        if (this.animation) return;
        if (!this.banner) {
            if (!this.loading) void this.load();
            return;
        }
        if (!this.ownView || !this.opponentView) return;
        const transition = this.queue.shift();
        if (!transition) return;
        this.animation = transition;
        this.lastShown = transition.to;
        const { own, opponent } = transition.to;
        this.ownView.setLeading(own >= opponent);
        this.opponentView.setLeading(own < opponent);
        this.banner.active = true;
        this.syncLayer();
        this.elapsed = 0;
        this.render();
        void this.playSlideSound(transition);
    }

    private async playSlideSound(transition: BakingScoreTransition): Promise<void> {
        const manager = SoundManager.Instance;
        if (!manager) return;
        try {
            const id = await manager.PlaySound(SoundID.residentFlyB);
            if (id < 0) return;
            if (this.animation !== transition || this.elapsed >= entranceSeconds || !this.onBoard()) {
                manager.StopEffect(id);
                return;
            }
            cc.audioEngine.setVolume(id, cc.audioEngine.getVolume(id) * slideSoundGain);
        } catch (error) {
            if (this.animation === transition) cc.error('[BakingScoreBanner] 滑入音效播放失败', error);
        }
    }

    private finishAnimation(): void {
        if (this.banner) this.banner.active = false;
        this.animation = undefined;
    }

    protected update(dt: number): void {
        if (!this.animation) return;
        if (!this.banner?.active) return;
        this.elapsed += dt;
        if (this.elapsed < 2.25) {
            this.render();
            return;
        }
        this.finishAnimation();
        this.tryStartBanner();
    }

    private render(): void {
        const banner = this.banner;
        if (!banner || !this.animation || !this.ownView || !this.opponentView) return;
        const { from, to: score } = this.animation;
        const orderScroll = this.node.getChildByName('orderScroll');
        const halfHeight = banner.height * 0.5;
        const restY = orderScroll.y + orderScroll.height * (1 - orderScroll.anchorY) * orderScroll.scaleY - halfHeight;
        const startY = Math.max(this.node.height * (1 - this.node.anchorY) + halfHeight, restY + banner.height);
        const entrance = Math.min(1, this.elapsed / entranceSeconds);
        const boardY = startY + (restY - startY) * entrance;
        banner.setScale(this.node.scaleX, this.node.scaleY);
        banner.setPosition(this.node.x, this.node.y + boardY * this.node.scaleY);
        const opacity = Math.round(255 * Math.min(entrance, Math.max(0, (2.25 - this.elapsed) / 0.25)));
        for (const node of this.fadeNodes) {
            if (node.opacity !== opacity) node.opacity = opacity;
        }
        const t = Math.max(0, Math.min(1, (this.elapsed - 0.5) / 0.5));
        const own = from.own + (score.own - from.own) * t;
        const opponent = from.opponent + (score.opponent - from.opponent) * t;
        this.ownView.render(own, score.target);
        this.opponentView.render(opponent, score.target);
    }
}
