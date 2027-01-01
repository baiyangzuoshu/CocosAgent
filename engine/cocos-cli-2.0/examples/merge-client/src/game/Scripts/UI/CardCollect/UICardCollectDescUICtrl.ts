import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type { TBCardRule } from '../../Config/JsonTypes';
import MainAsset from '../../Main/MainAsset';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import { type TableViewItem } from '../../Config/types';
import UICardBagDescNodeUICtrl from './UICardBagDescNodeUICtrl';
import UIUtil from '../Util/UIUtil';
import UIBlankCloseGuard from '../Util/UIBlankCloseGuard';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName, LayerZIndex, SoundID, AniType } from '../../Config/Constant';

export default class UICardCollectDescUICtrl extends UIComponent {
    private closeNode!: cc.Node;
    private aniNode!: cc.Node;
    private clickTip!: cc.Node;
    private doneAni: number = 0;
    private totalAni: number = 0;

    private pageView!: cc.PageView;
    private pageIndex: number = -1;

    private pointsNode!: cc.Node;
    private bgNode!: cc.Node;
    private selectSpr!: cc.Sprite;

    private objectTweens: cc.Tween[] = [];

    private mainAsset!: MainAsset;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.node.zIndex = LayerZIndex.Popup;
        this.mainAsset = this.node.addComponent(MainAsset);

        this.closeNode = this.getChildByUrl('root/closeNode');

        this.clickTip = this.getChildByUrl('root/clickTip');

        this.pointsNode = this.getChildByUrl('root/pointsNode');
        this.bgNode = this.getChildByUrl('root/pointsNode/bgNode');
        this.pageView = this.getChildByUrl('root/pageview').getComponent(cc.PageView);
        this.pageView.node.on('page-turning', this.onPageTurning, this);
        this.selectSpr = this.getChildByUrl('root/pointsNode/selectSpr').getComponent(cc.Sprite);

        this.closeNode.on(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onKeyCodeBack, this);

        this.addUIEventListener(UIEventName.UIMatchPairs_activityEnd, this.onActivityEnd, this);

        this.updatePoints(0);
        this.initCardBagDesc();
        UIBlankCloseGuard.protect(this.node);
        this.playEnterAnimation(this.pageIndex);
    }

    private onPageTurning(pageView: cc.PageView) {
        const index = pageView.getCurrentPageIndex();
        this.updatePoints(index);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private bindCardBagDescRow(node: cc.Node, data: unknown) {
        const cfg = data as TBCardRule;
        if (!cfg) {
            return;
        }

        const ctrl = node.getComponent(UICardBagDescNodeUICtrl) || node.addComponent(UICardBagDescNodeUICtrl);
        if (ctrl) {
            ctrl.initData({ id: cfg.id });
        }
    }

    private async initCardBagDesc() {
        const atlas = await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadSpriteAtlasByDocument(
            PlistConfig.cardCollectBag.name,
        );
        if (!atlas || !cc.isValid(this.node)) {
            return;
        }

        const pages = this.pageView.getPages();
        if (!pages || pages.length < 2) {
            return;
        }

        const pageNode = pages[1];
        if (!pageNode) {
            return;
        }

        const prefab = await this.mainAsset.getPrefab(UIName.UICardBagDescNode);
        if (!prefab) {
            return;
        }
        const descNode = cc.instantiate(prefab);
        if (!descNode) {
            return;
        }

        const scrollNode = pageNode.getChildByName('ScrollView');
        const scrollView = scrollNode ? scrollNode.getComponent(cc.ScrollView) : null;
        if (!scrollNode || !scrollView || !scrollView.content) {
            return;
        }

        const tableView = scrollNode.getComponent(TableView) || scrollNode.addComponent(TableView);
        if (!tableView) {
            return;
        }

        scrollView.enabled = false;

        const tableViewItem: TableViewItem = {
            scrollView,
            itemPrefab: descNode,
            itemHeight: descNode.height,
            spacingY: 0,
            diffY: 0,
        };

        const data = Array.from(ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRule().values()).sort(
            (a, b) => a.id - b.id,
        );
        tableView.initialize(tableViewItem, data, {
            bindCallback: this.bindCardBagDescRow.bind(this),
            clickCallback: () => {},
        });

        const batchItems =
            scrollView.content.getComponent(BatchItems2x) || scrollView.content.addComponent(BatchItems2x);
        batchItems.itemDepth = 1;
        batchItems.viewportCulling = false;
        batchItems.refresh();

        const layout = scrollNode.getComponent(cc.Layout);
        if (layout) {
            layout.updateLayout();
        }

        // 如果content高度超过可视区域滚动到顶部
        if (scrollView.content.getContentSize().height > scrollNode.getContentSize().height) {
            this.scheduleOnce(() => scrollView.scrollToTop(0), 0);
        }
    }

    private clearTweens() {
        for (const tween of this.objectTweens) {
            tween.stop();
        }
        this.objectTweens = [];
    }

    onDestroy() {
        super.onDestroy();

        this.closeNode?.off(cc.Node.EventType.TOUCH_END, this.onClickCloseNode, this);
        this.node.stopAllActions();
        this.aniNode?.stopAllActions();
        this.clickTip?.stopAllActions();
        this.clearTweens();
    }

    private onActivityEnd() {
        this.closeUI();
    }

    private onKeyCodeBack(): void {
        if (!UIUtil.canHandleKeyCodeBack(UIName.UICardCollectDesc)) {
            return;
        }
        this.onClickCloseNode();
    }

    private onClickCloseNode(event?: cc.Event.EventTouch) {
        if (event && !UIBlankCloseGuard.canDismiss(this.node, event)) return;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeUI();
    }

    private closeUI() {
        UIManager.Instance.DestroyUIView(UIName.UICardCollectDesc);
    }

    // 隐藏全部节点
    private hideAllNodes() {
        if (this.pointsNode) {
            this.pointsNode.active = false;
        }

        if (this.clickTip) {
            this.clickTip.active = false;
        }

        for (let i = 0; i < this.aniNode.children.length; i++) {
            const node = this.aniNode.children[i];
            if (node) {
                node.opacity = 0;
            }
        }
    }

    private updateBgNode(index: number, isShow: boolean) {
        if (!this.bgNode) {
            return;
        }
        const node = this.bgNode.children[index];
        if (!node) {
            return;
        }
        node.opacity = isShow ? 255 : 0;
    }

    private updatePoints(index: number) {
        if (this.pageIndex === index) {
            return;
        }

        this.updateBgNode(this.pageIndex, true);
        this.updateBgNode(index, false);

        // 获取对应的bg的x
        const bgNode = this.bgNode.children[index];
        if (!bgNode) {
            return;
        }
        const bgX = bgNode.position.x;
        this.selectSpr.node.x = bgX;

        this.pageIndex = index;
    }

    private playEnterAnimationDone() {
        this.showClickTip();
        this.showPoints();
    }

    // 播放入场动画
    private playEnterAnimation(pageIndex: number) {
        // 获取对应的根节点
        const pages = this.pageView.getPages();
        const rootNode = pages[pageIndex];
        if (!rootNode) {
            return;
        }

        this.aniNode = rootNode;
        this.hideAllNodes();

        this.totalAni = this.aniNode.children.length;
        this.doneAni = 0;
        if (this.totalAni <= 0) {
            this.playEnterAnimationDone();
            return;
        }

        const onOneDone = () => {
            this.doneAni++;
            if (this.doneAni === this.totalAni) {
                // 显示点击提示
                this.playEnterAnimationDone();
            } else {
                this.playOneAnimationByIndex(this.doneAni, onOneDone);
            }
        };

        this.playOneAnimationByIndex(this.doneAni, onOneDone);
    }

    // 通过索引播放动画
    private playOneAnimationByIndex(index: number, animationEnd: () => void) {
        if (!this.aniNode) {
            animationEnd?.();
            return;
        }

        const node = this.aniNode.children[index];
        if (!node) {
            animationEnd?.();
            return;
        }

        const nameList = node.name.split('_');
        this.playOneAnimation(nameList[0], node, animationEnd);
    }

    // 播放类型动画
    private playOneAnimation(type: string, node: cc.Node, animationEnd: () => void) {
        switch (type) {
            case AniType.Title:
                this.playTitleAnimation(node, animationEnd);
                break;
            case AniType.Desc:
                this.playDescAnimation(node, animationEnd);
                break;
            case AniType.Arrow:
                this.playArrowAnimation(node, animationEnd);
                break;
            case AniType.Text:
                this.playTextAnimation(node, animationEnd);
                break;
            default:
                // 命名不符合约定时继续链路，避免流程卡住
                animationEnd?.();
                break;
        }
    }

    // 播放标题动画
    private playTitleAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 255;

        const pos = node.position;
        node.position = new cc.Vec3(pos.x, pos.y + 100, pos.z);
        cc.tween(node).to(0.2, { position: pos }).call(animationEnd).start();
    }

    // 播放说明图片动画
    private playDescAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 0;
        node.scale = 0.9;

        const pos = node.position;
        node.position = new cc.Vec3(pos.x, pos.y + 100, pos.z);
        cc.tween(node).to(0.2, { opacity: 255, position: pos }).call(animationEnd).start();
    }

    // 播放箭头动画
    private playArrowAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 0;

        const angle = node.angle;
        node.angle = angle + 30;
        cc.tween(node).to(0.2, { opacity: 255, angle }).call(animationEnd).start();
    }

    // 播放文本动画
    private playTextAnimation(node: cc.Node, animationEnd: () => void) {
        if (!node) {
            animationEnd?.();
            return;
        }
        node.stopAllActions();
        node.active = true;
        node.opacity = 0;

        cc.tween(node).to(0.2, { opacity: 255 }).call(animationEnd).start();
    }

    private showClickTip() {
        if (!this.clickTip) {
            return;
        }
        this.clickTip.stopAllActions();
        this.clickTip.active = true;
        this.clickTip.opacity = 0;
        cc.tween(this.clickTip).to(0.2, { opacity: 255 }).start();
    }

    private showPoints() {
        if (!this.pointsNode) {
            return;
        }

        this.pointsNode.active = true;
        const value = { opacity: 0 };
        const tween = cc
            .tween(value)
            .to(
                0.2,
                { opacity: 255 },
                {
                    // easing: "easeOut",
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const v = Math.floor(start + (end - start) * ratio);
                        UIUtil.setNodeOpacity(this.bgNode, v);
                        return v;
                    },
                },
            )
            .start();
        this.objectTweens.push(tween);
    }
}
