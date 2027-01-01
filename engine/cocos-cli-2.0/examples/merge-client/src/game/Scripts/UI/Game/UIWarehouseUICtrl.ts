import HttpManager from '../../../FrameWork/manager/HttpManager';
import { DEFAULT_NET_TIMEOUT_MS } from '../../../FrameWork/Net/NetTimeout';
import ErrorMessage from '../../ErrorMessage';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { EventManager } from '../../../FrameWork/manager/EventManager';
import { ServiceName, ItemCate, Items, ModelName, NetRequestCode, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type { TBGenerator } from '../../Config/JsonTypes';
import type { FactorySeries, IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import NetConfig from '../../Config/NetConfig';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import {
    type mapData,
    type successResponse,
    type leavewarehouseRequest,
    type ErrorResponse,
    type FactoryMergeResult,
    type PendingWarehouseRequest,
} from '../../Config/types';
import type GameDataModel from '../../DataModel/GameDataModel';
import DataManager from '../../Manager/DataManager';
import GameUtil from '../../Game/GameUtil';
import { NetRequestEvent } from '../../ServerProxy/NetRequestCode';

/** 仓库弹窗：普通仓库存取、扩容与商店棋子工厂展示。 */
export default class UIWarehouseUICtrl extends UIComponent {
    private readonly warehouseSlotCount = 48;
    private factoryGroups: readonly FactorySeries[] = [];
    private selectedFactoryIndex = 0;
    /** 玩家基础数据，当前文件主要通过 gameModel 读取仓库状态。 */
    private playerManager = PlayerManager.getInstance();
    private TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBoardData(); //棋盘表
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    /** 当前仓库物品数据，按 index 排序后渲染。 */
    private storeData: mapData[] = [];
    private withdrawnBoardGitemids: number[] = [];
    private leaveWarehouseLocked = false;
    /** 游戏运行数据，缓存仓库数量、仓库物品和棋盘数据。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;

    onLoad() {
        super.onLoad();
        // 编辑器可显示工厂模板预览，运行时只显示列表里的克隆节点。
        this.getChildByUrl('bg2/series/tab').active = false;
        this.getChildByUrl('bg2/generators/card').active = false;
        const dotFrame = this.getChildByUrl('layout/useBtn/common_icon_gth_red')?.getComponent(cc.Sprite).spriteFrame;
        if (dotFrame) {
            const seriesDot = this.getChildByUrl('bg2/series/tab/redDot').getComponent(cc.Sprite);
            seriesDot.sizeMode = cc.Sprite.SizeMode.RAW;
            seriesDot.spriteFrame = dotFrame;
        }
        this.showWarehousePage('bg');
        this.refreshFactoryInventory();
        this.ensureWarehouseSlots();
        this.adaptUI();
        this.playEnterAction(() => {
            if (this.factoryGroups.length) this.refreshFactoryTabs();
            this.emitUI(UIEventName.UIGame_WarehouseReady);
        });
        this.AddButtonListener('layout/skipBtn', () => this.showWarehousePage('bg'), this);
        this.AddButtonListener('layout/useBtn', () => this.showWarehousePage('bg2'), this);
        if (util.isAppPCGame()) {
            // 保留公共点击防连点，覆盖 AddButtonListener 在 PC 上的悬停放大。
            for (const path of ['layout/skipBtn', 'layout/useBtn']) {
                const tab = this.getChildByUrl(path);
                tab.on(cc.Node.EventType.MOUSE_ENTER, () => tab.setScale(1), this);
            }
        }
        this.AddButtonListener('bg/closeBtn', this.onClickClose, this);
        this.AddButtonListener('bg2/closeBtn', this.onClickClose, this);
        this.addUIEventListener(UIEventName.UIGame_ExpandWareHttp, this.httpExpandWare, this);
        this.addUIEventListener(UIEventName.UIGame_WarehouseDataChanged, this.refreshWarehouseData, this);
        this.addUIEventListener(UIEventName.UIGame_factoryOpenChanged, this.refreshFactoryAccess, this);
        this.addUIEventListener(UIEventName.UIGame_factoryInventoryChanged, this.refreshFactoryInventory, this);
        this.addUIEventListener(UIEventName.UIGame_factoryMerged, this.playFactoryUpgrade, this);
        this.emitUI(UIEventName.UIGame_setWarehouseButtonState, true);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onClickClose, this);
    }

    private refreshFactoryAccess(): void {
        this.showWarehousePage(this.getChildByUrl('bg2').active ? 'bg2' : 'bg');
        this.refreshFactoryInventory();
    }

    private showWarehousePage(page: 'bg' | 'bg2'): void {
        const factoryOpen = this.gameModel.factoryOpen;
        const showFactory = factoryOpen && page === 'bg2';
        this.getChildByUrl('layout').active = factoryOpen;
        this.setButtonStyle(this.getChildByUrl('layout/skipBtn'), !showFactory);
        this.setButtonStyle(this.getChildByUrl('layout/useBtn'), showFactory);
        this.getChildByUrl('bg').active = !showFactory;
        this.getChildByUrl('bg2').active = showFactory;
        if (showFactory && !this.factoryGroups.length) {
            this.initFactory();
        }
    }

    private setButtonStyle(button: cc.Node, highlighted: boolean): void {
        button.getChildByName('on').active = highlighted;
        button.getChildByName('off').active = !highlighted;
    }

    private initFactory(): void {
        this.factoryGroups = ServiceLocator.get<IJsonService>(ServiceName.Json).getFactorySeries();
        const tabs = this.resizeFactoryList('series', this.factoryGroups.length);
        this.factoryGroups.forEach((group, index) => {
            const tab = tabs[index];
            this.setFactoryIcon(tab, group.goal);
            tab.getChildByName('ck_xian').active = index < this.factoryGroups.length - 1;
            tab.getChildByName('redDot').active = this.gameModel.hasMergeableFactoryItem(group);
            tab.on('click', () => this.showFactorySeries(index), this);
        });
        this.showFactorySeries(this.selectedFactoryIndex);
    }

    private refreshFactoryInventory(mergeSourceId?: number): void {
        if (!cc.isValid(this.node, true)) return;
        const pending = !!mergeSourceId && this.gameModel.isFactoryItemPending(mergeSourceId);
        // 普通仓库页也要显示汇总红点，此时左侧系列页签可能尚未初始化。
        const dot = this.getChildByUrl('layout/useBtn/common_icon_gth_red');
        if (dot && !pending) {
            const groups = ServiceLocator.get<IJsonService>(ServiceName.Json).getFactorySeries();
            dot.active = groups.some(group => this.gameModel.hasMergeableFactoryItem(group));
        }
        if (!this.factoryGroups.length) return;
        const tabs = this.getChildByUrl('bg2/series/ScrollView/view/content').children;
        if (mergeSourceId) {
            // 按源材料定位原系列，回包时玩家可能已切换到另一组复用卡片。
            const series = this.factoryGroups.findIndex(group =>
                group.generators.some(item => item.id === mergeSourceId),
            );
            const group = this.factoryGroups[series];
            if (!group) return;
            if (!pending) {
                tabs[series].getChildByName('redDot').active = this.gameModel.hasMergeableFactoryItem(group);
            }
            if (series !== this.selectedFactoryIndex) return;
            const source = group.generators.findIndex(item => item.id === mergeSourceId);
            this.refreshFactoryMaterial(group, source, pending);
            this.refreshFactoryMaterial(group, source + 1, pending);
            return;
        }
        this.factoryGroups.forEach((group, index) => {
            tabs[index].getChildByName('redDot').active = this.gameModel.hasMergeableFactoryItem(group);
        });
        const group = this.factoryGroups[this.selectedFactoryIndex];
        group.generators.forEach((_, index) => this.refreshFactoryMaterial(group, index));
    }

    private playFactoryUpgrade(result: FactoryMergeResult): void {
        if (!cc.isValid(this.node, true) || !this.getChildByUrl('bg2').activeInHierarchy) return;
        const group = this.factoryGroups[this.selectedFactoryIndex];
        const index = group?.generators.findIndex(item => item.id === result.targetId);
        if (index === undefined || index < 0) return;
        const card = this.getChildByUrl('bg2/generators/ScrollView/view/content').children[index];
        const icon = card?.getChildByName('icon');
        if (!icon?.activeInHierarchy) return;
        cc.Tween.stopAllByTarget(icon);
        icon.setScale(1);
        cc.tween(icon).to(0.12, { scale: 1.18 }, { easing: 'quadOut' }).to(0.16, { scale: 1 }).start();
    }

    private refreshFactoryTabs(): void {
        const tabs = this.getChildByUrl('bg2/series/ScrollView/view/content');
        const scaleY = cc.view.getScaleY();
        const viewportY = cc.view.getViewportRect().y;
        tabs.children.forEach((tab, index) => {
            const selected = tab.getChildByName('selected');
            selected.active = index === this.selectedFactoryIndex;
            const divider = tab.getChildByName('ck_xian');
            if (!divider.active) return;

            // 选中框超出行高，两侧分隔线向框外对齐。保持原图尺寸，只移动到屏幕像素中心。
            const direction = selected.active ? -1 : index + 1 === this.selectedFactoryIndex ? 1 : 0;
            const offset = Math.max(0, (selected.height + divider.height - tab.height) / 2);
            const world = tabs.convertToWorldSpaceAR(cc.v2(tab.x, tab.y - tab.height / 2 + direction * offset));
            const pixelY = Math.floor(world.y * scaleY + viewportY + direction * 0.5) + 0.5;
            world.y = (pixelY - viewportY) / scaleY;
            divider.y = tabs.convertToNodeSpaceAR(world).y - tab.y;
        });
    }

    private showFactorySeries(selectedIndex: number): void {
        const group = this.factoryGroups[selectedIndex];
        if (!group) return;
        this.selectedFactoryIndex = selectedIndex;
        this.refreshFactoryTabs();
        this.getChildByUrl('bg2/generators/seriesName').getComponent(cc.Label).string = group.title;
        const scroll = this.getChildByUrl('bg2/generators/ScrollView').getComponent(cc.ScrollView);
        const cards = this.resizeFactoryList('generators', group.generators.length);
        group.generators.forEach((generator, index) => {
            const card = cards[index];
            const isGoal = generator === group.goal;
            const icon = card.getChildByName('icon');
            cc.Tween.stopAllByTarget(icon);
            icon.setScale(1);
            card.getChildByName('material').active = !isGoal;
            card.getChildByName('goal').active = isGoal;
            card.getChildByName('mergeBtn').active = !isGoal;
            card.getChildByName('finalLabel').active = isGoal;
            this.setFactoryIcon(card, generator);
            this.refreshFactoryMaterial(group, index);
        });
        scroll.stopAutoScroll();
        scroll.scrollToTop(0);
    }

    private refreshFactoryMaterial(group: FactorySeries, index: number, buttonsOnly = false): void {
        const generator = group.generators[index];
        const card = this.getChildByUrl('bg2/generators/ScrollView/view/content').children[index];
        const badge = card.getChildByName('badge');
        badge.active = generator !== group.goal;
        if (generator === group.goal) return;
        const button = card.getChildByName('mergeBtn');
        const canMerge = this.gameModel.canMergeFactoryItem(generator.id);
        button.getComponent(cc.Button).interactable = canMerge;
        this.setButtonStyle(button, canMerge);
        if (buttonsOnly) return;
        const count = this.gameModel.getFactoryCount(generator.id);
        badge.getChildByName('count').getComponent(cc.Label).string = String(count);
    }

    /** 左右各保留一个独立模板，切换系列时仅补齐不足的卡片。 */
    private resizeFactoryList(section: 'series' | 'generators', count: number): cc.Node[] {
        const template = this.getChildByUrl(section === 'series' ? 'bg2/series/tab' : 'bg2/generators/card');
        const content = this.getChildByUrl(`bg2/${section}/ScrollView/view/content`);
        while (content.childrenCount < count) {
            const child = cc.instantiate(template);
            if (section === 'generators') {
                const index = content.childrenCount;
                child.getChildByName('mergeBtn').on('click', () => {
                    const group = this.factoryGroups[this.selectedFactoryIndex];
                    const source = group?.generators[index];
                    if (source && source !== group.goal && child.activeInHierarchy) {
                        this.gameModel.requestFactoryMerge(source.id);
                    }
                }, this);
            }
            content.addChild(child);
        }
        content.children.forEach((child, index) => {
            child.active = index < count;
        });
        content.getComponent(cc.Layout).updateLayout();
        return content.children;
    }

    private setFactoryIcon(parent: cc.Node, generator: TBGenerator): void {
        const item = this.TbItem.get(generator.id);
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const icon = parent.getChildByName('icon');
        const frame = item && atlas.getSpriteFrame(String(item.res), item.document);
        icon.active = !!frame;
        if (frame) {
            icon.getComponent(cc.Sprite).spriteFrame = frame;
        }
    }

    private ensureWarehouseSlots() {
        const content = this.getChildByUrl('bg/wareNode/ScrollView/view/content');
        const template = content?.getChildByName('block');
        if (!content || !template) {
            return;
        }

        for (let i = content.children.length; i < this.warehouseSlotCount; i++) {
            content.addChild(cc.instantiate(template));
        }
        content.getComponent(cc.Layout)?.updateLayout();
    }

    protected onDestroy(): void {
        this.withdrawnBoardGitemids.length = 0;
        this.emitUI(UIEventName.UIGame_setWarehouseButtonState, false);
        super.onDestroy();
    }

    start() {
        // 优先使用内存里的仓库缓存，没有缓存时再请求服务器。
        const storeData = this.gameModel.storeData;
        if (storeData.length || this.gameModel.store_count > 0) {
            this.storeData = storeData.sort((a: mapData, b: mapData) => a['index'] - b['index']); // 按照index排序
            this.drawWarehouse();
        }
        if (!this.gameModel.store_count || !this.gameModel.factoryStatusKnown) {
            this.gameModel.queryWarehouse();
        }
    }

    /** 仓库快照刷新后同步当前列表，销毁中的弹窗不再访问节点。 */
    private refreshWarehouseData(): void {
        if (!cc.isValid(this.node, true)) {
            return;
        }
        this.storeData = this.gameModel.storeData;
        this.drawWarehouse();
    }

    /** 根据仓库容量和物品数据重绘仓库格子、锁定格和扩容价格。 */
    drawWarehouse() {
        const thisContent = this.getChildByUrl('bg/wareNode/ScrollView/view/content');
        const lockCount = this.gameModel.store_count;
        const httpGlobalWarehouseCost = NetConfig.getInstance().getGlobalById('WarehouseCost')?.['price'];
        const maxLockCount = Math.min(
            thisContent.children.length,
            httpGlobalWarehouseCost?.length || thisContent.children.length,
        );
        const prevChild = thisContent.children[lockCount - 1]?.getChildByName('Lock');
        const lockChild =
            lockCount < maxLockCount ? thisContent.children[lockCount]?.getChildByName('Lock') : undefined;
        if (prevChild) {
            prevChild.active = false;
        }
        if (lockChild) {
            const lockLabel: { Num: number } = httpGlobalWarehouseCost?.[lockCount] || { 'Num': 0 };
            lockChild.getChildByName('LabelNum').getComponent(cc.Label).string = `${lockLabel['Num']}`;

            lockChild.on('click', this.expandWarehouse, this);
            lockChild.active = true;
        }
        if (!this.storeData) return;
        this.getChildByUrl('bg/wareNode/ScrollView/view/content').children.forEach((v: cc.Node, i: number) => {
            const childLock = v.getChildByName('Lock');
            if (childLock && childLock !== lockChild) {
                childLock.active = false;
            }
            const itemNode = this.getWarehouseItemNode(v);
            if (itemNode) {
                this.lockWarehouseItemNode(itemNode);
                const sprite = itemNode.getComponent(cc.Sprite);
                if (sprite) {
                    sprite.spriteFrame = null as unknown as cc.SpriteFrame;
                }
            }
            if (i < lockCount) {
                v.getChildByName('unLock').active = true;
            }
        });
        this.storeData.forEach((v: mapData, i: number) => {
            const child = thisContent.children[i];
            const document = this.TbItem.get(v['id'])?.document;
            child.getChildByName('unLock').active = true;
            const atlas = this.getItemAtlas(document);
            const itemNode = this.getWarehouseItemNode(child);
            const sprite = itemNode?.getComponent(cc.Sprite);
            const spriteFrame = atlas?.getSpriteFrame(`${v['id']}`);
            if (sprite && spriteFrame) {
                sprite.spriteFrame = spriteFrame;
            }

            if (itemNode) {
                itemNode.on('click', this.leaveWarehouse, this);
                itemNode.name = `${v['gitemid']}-${v['index']}`;
            }
            //child.getChildByName("unLock").getChildByName("true").active = v["choose"] ? true : false; //如果这个道具被订单选中 就显示对勾
        });
    }

    private getWarehouseItemNode(child: cc.Node) {
        return child?.getChildByName('unLock')?.children[0];
    }

    private lockWarehouseItemNode(itemNode: cc.Node) {
        itemNode.targetOff(this);
        itemNode.name = '';
    }

    private getStoreItemByClickNode(itemNode: cc.Node) {
        const content = this.getChildByUrl('bg/wareNode/ScrollView/view/content');
        const slotNode = itemNode?.parent?.parent;
        const slotIndex = content && slotNode ? content.children.indexOf(slotNode) : -1;
        return slotIndex >= 0 ? this.storeData[slotIndex] : undefined;
    }

    /** 根据道具配置里的 document 字段获取对应图集，缺省使用 synitem1。 */
    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    /** 请求扩展仓库容量。 */
    expandWarehouse() {
        const unlockCost = this.getWarehouseUnlockCost();
        if (unlockCost === undefined) {
            return;
        }
        this.emitUI(UIControllerName.UIController_uiCommonSkin, {
            texts: unlockCost,
            callBack: UIEventName.UIGame_ExpandWareHttp,
        });
    }

    httpExpandWare() {
        const unlockCost = this.getWarehouseUnlockCost();
        if (unlockCost === undefined) {
            return;
        }
        if (!this.playerManager.isEnoughItem(Items.Gem, unlockCost)) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '紫水晶不足!' });
            return;
        }
        HttpManager.Instance.request<successResponse, {}>(
            {
                msgId: NetRequestCode.expandwarehouse,
                param: {},
            },
            this._expandwarehouseSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    private getWarehouseUnlockCost() {
        const content = this.getChildByUrl('bg/wareNode/ScrollView/view/content');
        const lockNode = content?.children[this.gameModel.store_count]?.getChildByName('Lock');
        const label = lockNode?.getChildByName('LabelNum')?.getComponent(cc.Label);
        if (!label) {
            return undefined;
        }

        const unlockCost = Number(label.string);
        return isNaN(unlockCost) ? undefined : unlockCost;
    }

    /** 扩容成功后同步仓库容量并刷新 UI。 */
    _expandwarehouseSuccess(data: successResponse) {
        this.gameModel.applyFactorySnapshot(data);
        this.emitUI(UIEventName.UIGame_setItems);
        if (data['store_count']) {
            this.gameModel.setStoreNum(data['store_count']);
        }
        this.drawWarehouse();
    }

    /** 点击仓库物品：寻找棋盘最近空位，并请求把该物品移出仓库。 */
    leaveWarehouse(node: { node: cc.Node }) {
        if (this.leaveWarehouseLocked) {
            return;
        }
        this.leaveWarehouseLocked = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        const storeItem = this.getStoreItemByClickNode(node.node);
        if (!storeItem) {
            this.unlockLeaveWarehouse();
            return;
        }
        const itemId = Number(storeItem['gitemid']);
        if (!itemId) {
            this.unlockLeaveWarehouse();
            return;
        }
        const board = this.gameModel.getBoard();
        const surroundingCoords = GameUtil.findNearestEmpty({
            startX: 0,
            startY: 0,
            board,
            num: 1,
            skipEmptyPos: (x, y) => this.gameModel.isPendingBoardActionCell(x, y),
        });
        if (!surroundingCoords || Array.isArray(surroundingCoords)) {
            this.unlockLeaveWarehouse();
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '棋盘已经没有位置了！' });
            return;
        }
        let dest = 0;
        this.TbBoardData.forEach((v, i) => {
            if (v.pos === `${surroundingCoords.y}-${surroundingCoords.x}`) {
                dest = i;
            }
        });
        const request: PendingWarehouseRequest = {
            gitemid: itemId,
            dest,
            x: surroundingCoords.x,
            y: surroundingCoords.y,
        };
        if (!dest || !this.gameModel.reservePendingWarehouseRequest(request)) {
            this.unlockLeaveWarehouse();
            return;
        }
        const deadline = Date.now() + DEFAULT_NET_TIMEOUT_MS;
        let timeout: number | null = null;
        let completed = false;
        const clearRequestTimeout = (): void => {
            completed = true;
            if (timeout !== null) {
                clearTimeout(timeout);
                timeout = null;
            }
        };
        try {
            HttpManager.Instance.request<successResponse, leavewarehouseRequest>(
                {
                    msgId: NetRequestCode.leavewarehouse,
                    param: { 'item': itemId, 'dest': dest },
                },
                data => {
                    clearRequestTimeout();
                    this._onGowarehouseSuccess(data, request);
                },
                response => {
                    clearRequestTimeout();
                    this._onLeaveWarehouseFailed(response, request);
                },
            );
        } catch (error) {
            clearRequestTimeout();
            console.error('[UIWarehouse] pullout request failed', error);
            this._onLeaveWarehouseFailed(
                { 'msgId': NetRequestCode.leavewarehouse, 'msg': '仓库取出异常，正在刷新' },
                request,
            );
        }
        // 网络回调可能被事件异常打断；原生计时器在关闭仓库后仍能结束这次业务占用。
        if (!completed) {
            timeout = setTimeout(
                () => {
                    timeout = null;
                    this._onLeaveWarehouseFailed(
                        { 'msgId': NetRequestCode.leavewarehouse, 'msg': 'msg.net_socket_timeout' },
                        request,
                    );
                },
                Math.max(0, deadline - Date.now()),
            ) as unknown as number;
        }
    }

    /** 物品离开仓库成功：先释放本次锁，再更新仓库和棋盘；同步异常时补拉快照。 */
    _onGowarehouseSuccess(data: successResponse, request: PendingWarehouseRequest) {
        if (!this.gameModel.finishPendingWarehouseRequest(request)) {
            return;
        }
        this.unlockLeaveWarehouse();
        try {
            const showMaps = this.gameModel.validateWarehousePullOutResponse(data, request);
            this.gameModel.applyFactorySnapshot(data);
            const board = this.gameModel.getBoard();
            const storeData = this.gameModel.storeData.filter(item => item['gitemid'] !== request.gitemid);
            this.gameModel.setStoreData(storeData, true);
            this.emitUI(UIEventName.UIGame_WarehouseDataChanged);
            if (!cc.isValid(UIManager.Instance.GetUIView(UIName.UIGame), true)) {
                return;
            }
            showMaps.forEach((v: mapData) => {
                const itemData = this.TbItem.get(v['id']);
                if (!itemData || itemData.cate === ItemCate.Prop) {
                    throw new Error('pullout item configuration is invalid');
                }
                const pos = this.TbBoardData.get(v['guid'])?.pos.split('-');
                const newX = Number(pos?.[1]);
                const newY = Number(pos?.[0]);
                if (!board[newY]?.[newX]) {
                    throw new Error('pullout destination cell does not exist');
                }
                const dataXY = {
                    newX,
                    newY,
                    item: v['id'],
                    guid: v['guid'],
                    gitemid: v['gitemid'],
                    num: v['num'],
                    state: v['state'],
                    end_time: v['end_time'],
                    type: v['type'],
                    userOperation: true,
                };
                this.emitUI(UIEventName.PieceCreate_pieveAdd, dataXY);
                const gitemid = Number(v['gitemid'] || 0);
                if (gitemid) {
                    if (!cc.isValid(this.node, true)) {
                        this.emitUI(UIEventName.UIGame_leavewarehouse, [gitemid]);
                    } else if (!this.withdrawnBoardGitemids.includes(gitemid)) {
                        this.withdrawnBoardGitemids.push(gitemid);
                    }
                }
            });
        } catch (error) {
            console.error('[UIWarehouse] pullout response failed', error);
            const response: ErrorResponse = {
                'msgId': NetRequestCode.leavewarehouse,
                'msg': '仓库数据同步异常，正在刷新',
            };
            ErrorMessage.reportBoardError(response, {
                scene: 'UIGame',
                operation: 'pullout',
                stage: 'state_update',
                errorType: 'state_update_error',
                gitemid: request.gitemid,
                targetGuid: request.dest,
                cause: error,
            });
            // 仓库、订单或落子监听失败时，服务端可能已成功，补拉快照而不重发取出。
            this._httpFailed(response);
        }
    }

    /** 通用网络失败处理：展示服务器返回的错误提示。 */
    private _onLeaveWarehouseFailed(response: ErrorResponse, request: PendingWarehouseRequest) {
        if (!this.gameModel.finishPendingWarehouseRequest(request)) {
            return;
        }
        ErrorMessage.reportBoardError(response, {
            scene: 'UIGame',
            operation: 'pullout',
            gitemid: request.gitemid,
            targetGuid: request.dest,
        });
        this.unlockLeaveWarehouse();
        this._httpFailed(response);
    }

    private unlockLeaveWarehouse() {
        this.leaveWarehouseLocked = false;
    }

    _httpFailed(response: ErrorResponse) {
        ErrorMessage.reportBoardError(response, { scene: 'UIGame' });
        console.error('stageOp failed=', response);
        EventManager.getInstance().emitSafely(NetRequestEvent._httpFailed, response);
    }

    /** 关闭仓库弹窗。 */
    onClickClose() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            const gitemids = this.withdrawnBoardGitemids.splice(0);
            if (gitemids.length > 0) {
                this.emitUI(UIEventName.UIGame_leavewarehouse, gitemids);
            }
            UIManager.Instance.DestroyUIView(UIName.UIWarehouse);
        });
    }
}
