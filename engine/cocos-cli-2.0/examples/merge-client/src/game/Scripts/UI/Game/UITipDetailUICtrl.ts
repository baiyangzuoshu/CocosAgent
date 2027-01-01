import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import {
    ServiceName,
    ChessType,
    ItemCate,
    NetRequestCode,
    SoundID,
    ModelName,
    UIGameGuideTable,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type { TBGenerator, Item } from '../../Config/JsonTypes';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import {
    type tbchess,
    type StageResponse,
    type buyRequest,
    type ErrorResponse,
    type ShopItem,
    type ShopBuyToBoardResponse,
} from '../../Config/types';
import type GameDataModel from '../../DataModel/GameDataModel';
import type ShopDataModel from '../../DataModel/ShopDataModel';
import DataManager from '../../Manager/DataManager';
import { NetRequestEvent } from '../../ServerProxy/NetRequestCode';
import UITapDismiss from '../Util/UITapDismiss';
import MathUtil from '../../../FrameWork/Utils/mathUtil';

type TipDetailData = { id: number; max: number; stage?: number; showClose?: boolean };
type TipShopPurchase = { shopId: number; itemId: number; priceId: number; priceNum: number };
type GeneratorGuideButtonState = {
    visible: boolean;
    showGo: boolean;
    series: number;
    hasOwnedGenerator: boolean;
};

/** 道具/棋子详情弹窗：展示同系列等级、来源生成器、可产出物和新解锁内容。 */
export default class UITipDetailUICtrl extends UIComponent {
    private nextTipOpening = false;
    private isClosing = false;
    private currentData?: TipDetailData;
    private readonly shopModel = DataManager.getInstance().getModel(ModelName.ShopData) as ShopDataModel;
    private readonly baseShopItems = new Map<cc.Node, number>();
    private shopBuyCallback = '';
    private pendingShopPurchase?: TipShopPurchase;
    private buyingShopId = 0;
    private buyingToBoard = false;
    private generatorGuideSeries = 0;
    private hasOwnedGenerator = false;

    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表 map
    private TbChess = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess(); //棋子表map
    private TbBoardData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBoardData(); //棋盘表
    private TbGenerator = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData(); //生成表map
    private TbChessList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChessList(); //棋子表 数组
    private TbGeneratorList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorDataList(); //生成表 数组
    /** 游戏运行数据，用于统计棋盘、仓库持有数量和查询棋盘格遮罩。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    /** 基础详情的模板节点（从 UI 层级中取） */
    private basePrefab!: cc.Node;
    /** 可生产的模板节点（从 UI 层级中取） */
    private CreatePrefab!: cc.Node;
    /** 可生产的模板节点（从 UI 层级中取） */
    private CreateNewPrefab!: cc.Node;
    /** 当前详情页可继续追踪来源的道具 id。 */
    private tipId: number = 0;
    public dataId: number = 0;

    private setBaseItemState(itemNode: cc.Node, isUnlocked: boolean, isLastItem: boolean) {
        const unlockNode = itemNode.getChildByName('unLock');
        const lockNode = itemNode.getChildByName('lock');
        const lockMaxNode = itemNode.getChildByName('lockMax');
        const baseNode = unlockNode?.getChildByName('basebg') || unlockNode?.getChildByName('base');
        const baseMaxNode = unlockNode?.getChildByName('baseMax');

        if (unlockNode) {
            unlockNode.active = isUnlocked;
        }
        if (lockNode) {
            lockNode.active = !isUnlocked && !isLastItem;
        }
        if (lockMaxNode) {
            lockMaxNode.active = !isUnlocked && isLastItem;
        }
        if (baseNode) {
            baseNode.active = !isLastItem;
        }
        if (baseMaxNode) {
            baseMaxNode.active = isLastItem;
        }
    }

    private getOwnedItemCount(itemId: number): number {
        const boardCount = this.gameModel.maps.filter(item => {
            const x = Number(this.TbBoardData.get(item['guid'])?.pos.split('-')[1] ?? 0);
            const y = Number(this.TbBoardData.get(item['guid'])?.pos.split('-')[0] ?? 0);
            const mask = this.gameModel.getBoard()[y][x].mask;
            const type = Number(item['type'] || 0);
            return mask === 0 && item['id'] === itemId && type !== ChessType.bubble && type !== ChessType.ice;
        }).length;
        const storeCount = this.gameModel.storeData.filter(item => {
            const type = Number(item['type'] || 0);
            return item['id'] === itemId && type !== ChessType.bubble && type !== ChessType.ice;
        }).length;
        return boardCount + storeCount;
    }

    /** 优先显示棋盘上的同系列生成器；棋盘未持有时回退到该系列可生产的最低级生成器。 */
    private getSourceGeneratorItemId(series?: number): number {
        if (!series) {
            return 0;
        }

        const generators = this.TbGeneratorList.filter(v => v.series === series).sort((a, b) => b.id - a.id);
        for (const generator of generators) {
            const hasGenerator = this.gameModel.maps.some(v => {
                const x = Number(this.TbBoardData.get(v['guid'])?.pos.split('-')[1] ?? 0);
                const y = Number(this.TbBoardData.get(v['guid'])?.pos.split('-')[0] ?? 0);
                const mask = this.gameModel.getBoard()[y][x].mask;
                return mask === 0 && v['id'] === generator.id;
            });
            if (hasGenerator) {
                return generator.id;
            }
        }

        const lowestGenerator = generators
            .filter(v => v.type !== 0)
            .sort((a, b) => a.level - b.level || a.id - b.id)[0];
        return lowestGenerator?.id ?? 0;
    }

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.getChildByUrl('close').active = false;
        this.AddButtonListener('btn_close', this.onskipBtnClick, this);
        this.AddButtonListener('close/goBtn', this.onGoBtnClick, this);
        this.AddButtonListener('close/notBtn', this.onNotBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.shopBuyCallback = `${this.node.uuid}:${UIEventName.UITipDetail_buyShopItem}`;
        this.addUIEventListener(this.shopBuyCallback, this.onConfirmShopBuy, this);
        this.addUIEventListener(UIEventName.UIShopUI_buySuccess, this.onShopBuySuccess, this);
        this.addUIEventListener(UIEventName.UIMain_refreshUI, this.refreshBaseShopButtons, this);
        this.basePrefab = this.detachItemTemplate('bgm/bg/Base/groupG/item');
        this.CreatePrefab = this.detachItemTemplate('bgm/bg/Create/groupH/item');
        this.CreateNewPrefab = this.detachItemTemplate('bgm/bg/CreateNew/groupG/item');
    }

    protected onDestroy(): void {
        [this.basePrefab, this.CreatePrefab, this.CreateNewPrefab].forEach(template => {
            if (template && cc.isValid(template)) {
                template.destroy();
            }
        });
        super.onDestroy();
    }

    /** 根据道具 id 初始化详情页内容，按 cate 区分棋子和生成器。 */
    initData(data: TipDetailData) {
        this.currentData = { id: data.id, max: data.max, stage: data.stage, showClose: data.showClose === true };
        this.dataId = data.id;
        this.setGeneratorGuideButtonState({
            visible: false,
            showGo: false,
            series: 0,
            hasOwnedGenerator: false,
        });
        const tbItem = this.TbItem.get(data.id);
        // 棋子详情：展示同 subseries 的等级链，以及该棋子的来源生成器。
        if (tbItem?.cate === ItemCate.Chess || tbItem?.cate === ItemCate.SynthesisProp || data.id === 33105) {
            this.shopModel.refreshIfDirty();
            const tbChess = this.TbChess.get(data.id);
            this.refreshChessGeneratorGuideButton(tbChess);
            this.getChildByUrl('title/titleLabel').getComponent(cc.Label).string = tbChess?.name ?? '';
            this.getChildByUrl('bgm/bg/Base/title/level').getComponent(cc.Label).string = `等级${tbChess?.level}`;
            const groupNum = tbChess?.subseries;
            const newChessList = this.TbChessList.filter(v => v.subseries === groupNum);
            const stage = data.stage ?? 0;

            newChessList.forEach((v: tbchess, index: number) => {
                const newNode = cc.instantiate(this.basePrefab);
                const isUnlocked = v.level === data.max || v.level <= stage;
                this.setBaseItemState(newNode, isUnlocked, index === newChessList.length - 1);
                this.bindBaseItemClick(newNode, isUnlocked);
                this.bindBaseShopButton(newNode, v.id);
                if (isUnlocked) {
                    const document = this.TbItem.get(v.id)?.document;
                    const newUnLock = newNode.getChildByName('unLock');
                    newUnLock.getChildByName('selected').active = v.id === data.id;
                    const atlas = this.getItemAtlas(document);
                    if (atlas) {
                        newUnLock.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                            `${v.id}`,
                        );
                    }
                    const ownedCount = this.getOwnedItemCount(v.id);
                    newUnLock.getChildByName('numBg').active = ownedCount > 0;
                    newUnLock.getChildByName('numBg').getChildByName('num').getComponent(cc.Label).string =
                        ownedCount.toString();
                }
                newNode.active = true;
                if (newChessList.length > 4) {
                    this.getChildByUrl('bgm/bg/Base/groupG').active = true;
                    this.getChildByUrl('bgm/bg/Base/groupG').addChild(newNode);
                } else {
                    this.getChildByUrl('bgm/bg/Base/groupH').active = true;
                    this.getChildByUrl('bgm/bg/Base/groupH').addChild(newNode);
                }
            });
            // subseries 为 5 的棋子使用特殊的 SourceX 布局，其余棋子使用普通 Source 布局。
            if (tbChess?.subseries === 5) {
                const itemId = this.getSourceGeneratorItemId(tbChess.series);
                if (itemId) {
                    const document = this.TbItem.get(itemId)?.document;
                    const atlas = this.getItemAtlas(document);
                    if (atlas) {
                        this.getChildByUrl('bgm/bg/SourceX/group/item1/icon').getComponent(cc.Sprite).spriteFrame =
                            atlas.getSpriteFrame(`${itemId}`);
                    }
                    this.getChildByUrl('bgm/bg/SourceX').active = true;
                    this.tipId = itemId;
                    this.getChildByUrl('bgm/bg/SourceX/group/item1/tip').on('click', this.onClickTip, this);
                    this.getChildByUrl('bgm/bg/SourceX/group/item2/tip').on('click', this.onClickTipD, this);
                    const documentCur = this.TbItem.get(data.id)?.document;
                    const atlasCur = this.getItemAtlas(documentCur);
                    if (atlasCur) {
                        this.getChildByUrl('bgm/bg/SourceX/group/item3/icon').getComponent(cc.Sprite).spriteFrame =
                            atlasCur.getSpriteFrame(`${data.id}`);
                    }
                }
            } else {
                const itemId = this.getSourceGeneratorItemId(tbChess?.series);
                if (itemId) {
                    const document = this.TbItem.get(itemId)?.document;
                    const atlas = this.getItemAtlas(document);
                    if (atlas) {
                        this.getChildByUrl('bgm/bg/Source/group/item/icon').getComponent(cc.Sprite).spriteFrame =
                            atlas.getSpriteFrame(`${itemId}`);
                    }
                    this.getChildByUrl('bgm/bg/Source').active = true;
                    this.tipId = itemId;
                    this.getChildByUrl('bgm/bg/Source/group/item/tip').on('click', this.onClickTip, this);
                }
            }
        }

        // 生成器详情：展示同 series 的等级链、可产出棋子和升级新增内容。
        if (tbItem?.cate === ItemCate.Generator && data.id !== 33105) {
            const tbGenerator = this.TbGenerator.get(data.id);
            this.refreshGeneratorGuideButton(tbGenerator);
            this.getChildByUrl('title/titleLabel').getComponent(cc.Label).string = tbGenerator?.name ?? '';
            this.getChildByUrl('bgm/bg/Base/title/level').getComponent(cc.Label).string = `等级${tbGenerator?.level}`;
            const groupNum = tbGenerator?.series;
            const newChessList = this.TbGeneratorList.filter(v => v.series === groupNum);
            const stage = data.stage ?? 0;

            newChessList.forEach((v: TBGenerator, index: number) => {
                const newNode = cc.instantiate(this.basePrefab);
                const isUnlocked = v.level === data.max || v.level <= stage;
                this.setBaseItemState(newNode, isUnlocked, index === newChessList.length - 1);
                this.bindBaseItemClick(newNode, isUnlocked);
                this.bindBaseShopButton(newNode, v.id);
                if (isUnlocked) {
                    const document = this.TbItem.get(v.id)?.document;
                    const newUnLock = newNode.getChildByName('unLock');
                    newUnLock.getChildByName('selected').active = v.id === data.id;
                    const atlas = this.getItemAtlas(document);
                    if (atlas) {
                        newUnLock.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                            `${v.id}`,
                        );
                    }
                    const ownedCount = this.getOwnedItemCount(v.id);
                    newUnLock.getChildByName('numBg').active = ownedCount > 0;
                    newUnLock.getChildByName('numBg').getChildByName('num').getComponent(cc.Label).string =
                        ownedCount.toString();
                }
                newNode.active = true;
                if (newChessList.length > 4) {
                    this.getChildByUrl('bgm/bg/Base/groupG').active = true;
                    this.getChildByUrl('bgm/bg/Base/groupG').addChild(newNode);
                } else {
                    this.getChildByUrl('bgm/bg/Base/groupH').active = true;
                    this.getChildByUrl('bgm/bg/Base/groupH').addChild(newNode);
                }
            });

            if (tbGenerator?.type === 6 || tbGenerator?.type === 7) {
                this.getChildByUrl('bgm/bg/Base/text').getComponent(cc.Label).string = tbGenerator.desc;
                this.getChildByUrl('bgm/bg/Base/text').active = true;
            }

            const showCreate = tbGenerator?.type !== 6 && tbGenerator?.type !== 7;
            this.getChildByUrl('bgm/bg/Create').active = showCreate;
            const createGenerator =
                tbGenerator && tbGenerator.chess1.length > 0
                    ? tbGenerator
                    : newChessList.filter(v => v.chess1.length > 0).sort((a, b) => a.level - b.level || a.id - b.id)[0];
            if (showCreate && createGenerator) {
                const canCurrentGeneratorCreate = (tbGenerator?.chess1.length ?? 0) > 0;
                this.getChildByUrl('bgm/bg/Create/title/level').getComponent(cc.Label).string =
                    canCurrentGeneratorCreate ? '可生成' : `${createGenerator.level}级后可生成`;
                const isProbabilityGenerator =
                    createGenerator.type === 4 || createGenerator.type === 8 || createGenerator.type === 9;
                const showItems = createGenerator.show.split(',').filter(v => Number(v) > 0);
                this.getChildByUrl('bgm/bg/Create/text').active = !isProbabilityGenerator && showItems.length > 0;
                if (isProbabilityGenerator) {
                    const percentages = MathUtil.getIntegerPercentages(createGenerator.chess1.map(item => item.num));
                    createGenerator.chess1.forEach((v: Item, index: number) => {
                        const newNode = cc.instantiate(this.CreatePrefab);
                        const document = this.TbItem.get(v.id)?.document;
                        const atlas = this.getItemAtlas(document);
                        if (atlas) {
                            newNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                                `${v.id}`,
                            );
                        }
                        newNode.getChildByName('per').active = true;
                        newNode.getChildByName('per').getComponent(cc.Label).string = `${percentages[index]}%`;
                        newNode.getChildByName('text').active = false;
                        newNode.active = true;
                        if (createGenerator.chess1.length > 4) {
                            this.getChildByUrl('bgm/bg/Create/groupG').active = true;
                            this.getChildByUrl('bgm/bg/Create/groupG').addChild(newNode);
                        } else {
                            this.getChildByUrl('bgm/bg/Create/groupH').active = true;
                            this.getChildByUrl('bgm/bg/Create/groupH').addChild(newNode);
                        }
                    });
                } else {
                    showItems.forEach((item: string) => {
                        const v = Number(item);
                        const newNode = cc.instantiate(this.CreatePrefab);
                        const document = this.TbItem.get(v)?.document;
                        const atlas = this.getItemAtlas(document);
                        if (atlas) {
                            newNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = atlas.getSpriteFrame(
                                `${v}`,
                            );
                        }
                        newNode.getChildByName('per').active = false;
                        const tbChess = this.TbChess.get(v);
                        newNode.getChildByName('text').getComponent(cc.Label).string = tbChess?.desc || '';
                        newNode.getChildByName('text').active = true;
                        newNode.active = true;
                        if (createGenerator.chess1.length > 4) {
                            this.getChildByUrl('bgm/bg/Create/groupG').active = true;
                            this.getChildByUrl('bgm/bg/Create/groupG').addChild(newNode);
                        } else {
                            this.getChildByUrl('bgm/bg/Create/groupH').active = true;
                            this.getChildByUrl('bgm/bg/Create/groupH').addChild(newNode);
                        }
                    });
                }
            }
            const add = tbGenerator?.add ? tbGenerator.add.split(',').filter(v => !!v) : [];
            const up = tbGenerator?.update ? tbGenerator.update.split(',').filter(v => !!v) : [];
            const createNewItemCount = add.length + up.length;
            if (tbGenerator?.type === 4 || tbGenerator?.type === 8 || tbGenerator?.type === 9) {
                if (createNewItemCount > 0) {
                    this.getChildByUrl('bgm/bg/CreateNew').active = true;
                    if (!this.CreateNewPrefab) {
                        this.CreateNewPrefab = this.getChildByUrl('bgm/bg/CreateNew/groupG/item');
                        this.CreateNewPrefab.removeFromParent();
                        this.CreateNewPrefab.active = false;
                    }
                    const createNewGroupG = this.getChildByUrl('bgm/bg/CreateNew/groupG');
                    const createNewGroupH = this.getChildByUrl('bgm/bg/CreateNew/groupH');
                    const createNewGroup = createNewItemCount > 4 ? createNewGroupG : createNewGroupH;
                    createNewGroupG.active = createNewGroup === createNewGroupG;
                    createNewGroupH.active = createNewGroup === createNewGroupH;
                    add.forEach((v: string) => {
                        if (v) {
                            const newNode = cc.instantiate(this.CreateNewPrefab);
                            const document = this.TbItem.get(Number(v))?.document;
                            const atlas = this.getItemAtlas(document);
                            if (atlas) {
                                newNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame =
                                    atlas.getSpriteFrame(v);
                            }
                            newNode.active = true;
                            newNode.getChildByName('new').active = true;
                            this.bindCreateNewItemClick(newNode);
                            createNewGroup.addChild(newNode);
                        }
                    });

                    up.forEach((v: string) => {
                        if (v) {
                            const newNode = cc.instantiate(this.CreateNewPrefab);
                            const document = this.TbItem.get(Number(v))?.document;
                            const atlas = this.getItemAtlas(document);
                            if (atlas) {
                                newNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame =
                                    atlas.getSpriteFrame(v);
                            }
                            newNode.active = true;
                            newNode.getChildByName('up').active = true;
                            this.bindCreateNewItemClick(newNode);
                            createNewGroup.addChild(newNode);
                        }
                    });
                }
            }
        }
        this.refreshPopupLayoutAndCenter();
    }

    private refreshChessGeneratorGuideButton(chess?: tbchess) {
        const series = Number(chess?.series || 0);
        const hasProducingGenerator = this.TbGeneratorList.some(
            generator => generator.series === series && generator.chess1.length > 0,
        );
        if (!series || !hasProducingGenerator) {
            return;
        }

        const highestOwnedGenerator = this.getHighestOwnedGenerator(series);
        this.setGeneratorGuideButtonState({
            visible: true,
            showGo: !!this.getHighestBoardGenerator(series),
            series,
            hasOwnedGenerator: !!highestOwnedGenerator,
        });
    }

    private refreshGeneratorGuideButton(generator?: TBGenerator) {
        const series = Number(generator?.series || 0);
        if (!generator || !series || this.isChestGenerator(generator)) {
            return;
        }

        const highestBoardGenerator = this.getHighestBoardGenerator(series);
        this.setGeneratorGuideButtonState({
            visible: true,
            showGo: (highestBoardGenerator?.chess1.length || 0) > 0,
            series,
            hasOwnedGenerator: !!this.getHighestOwnedGenerator(series),
        });
    }

    private isChestGenerator(generator: TBGenerator) {
        return [4, 6, 7, 8, 9].includes(Number(generator.type || 0));
    }

    private getHighestBoardGenerator(series: number): TBGenerator | undefined {
        let highestGenerator: TBGenerator | undefined;
        const board = this.gameModel.getBoard() || [];
        board.forEach(row => {
            row?.forEach(cell => {
                const generator = this.TbGenerator.get(Number(cell?.item || 0));
                if (
                    !generator ||
                    generator.series !== series ||
                    generator.chess1.length === 0 ||
                    Number(cell.mask || 0) !== 0 ||
                    Number(cell.shade || 0) === 1 ||
                    Number(cell.type || 0) === ChessType.bubble ||
                    Number(cell.type || 0) === ChessType.ice ||
                    Number(cell.num || 0) <= 0
                ) {
                    return;
                }
                if (!highestGenerator || generator.level > highestGenerator.level) {
                    highestGenerator = generator;
                }
            });
        });
        return highestGenerator;
    }

    private getHighestOwnedGenerator(series: number): TBGenerator | undefined {
        let highestGenerator: TBGenerator | undefined;
        const includeGenerator = (itemId: number, mask = 0) => {
            const generator = this.TbGenerator.get(itemId);
            if (!generator || generator.series !== series || mask !== 0) {
                return;
            }
            if (!highestGenerator || generator.level > highestGenerator.level) {
                highestGenerator = generator;
            }
        };

        this.gameModel.maps.forEach(item => {
            const pos = this.TbBoardData.get(item['guid'])?.pos.split('-') || [];
            const x = Number(pos[1] || 0);
            const y = Number(pos[0] || 0);
            includeGenerator(Number(item['id'] || 0), Number(this.gameModel.getBoard()?.[y]?.[x]?.mask || 0));
        });
        this.gameModel.storeData.forEach(item => includeGenerator(Number(item['id'] || 0)));
        return highestGenerator;
    }

    private setGeneratorGuideButtonState(state: GeneratorGuideButtonState) {
        const closeNode = this.getChildByUrl('close');
        const goBtn = this.getChildByUrl('close/goBtn');
        const notBtn = this.getChildByUrl('close/notBtn');
        const visible = this.currentData?.showClose === true && state.visible;
        this.generatorGuideSeries = state.series;
        this.hasOwnedGenerator = state.hasOwnedGenerator;
        closeNode.active = visible;
        goBtn.x = 0;
        notBtn.x = 0;
        goBtn.active = visible && state.showGo;
        notBtn.active = visible && !state.showGo;
    }

    private onGoBtnClick() {
        if (this.isClosing || !this.generatorGuideSeries) {
            return;
        }

        if (!this.getHighestBoardGenerator(this.generatorGuideSeries)) {
            this.setGeneratorGuideButtonState({
                visible: true,
                showGo: false,
                series: this.generatorGuideSeries,
                hasOwnedGenerator: !!this.getHighestOwnedGenerator(this.generatorGuideSeries),
            });
            this.onNotBtnClick();
            return;
        }

        const itemId = this.dataId;
        const series = this.generatorGuideSeries;
        this.closePopup(() => {
            this.closeAllTipDetailViews();
            this.emitUI(UIControllerName.UIGameGuide, {
                id: 0,
                guideTable: UIGameGuideTable.TBGuide,
                highestGeneratorHint: { itemId, series },
            });
        });
    }

    private closeAllTipDetailViews() {
        const uiRoot = UIManager.Instance?.uiRoot;
        if (!uiRoot || !cc.isValid(uiRoot, true)) {
            return;
        }

        uiRoot.children.slice().forEach(child => {
            if (!cc.isValid(child, true) || !child.getComponent(UITipDetailUICtrl)) {
                return;
            }
            child.active = false;
            child.destroy();
        });
    }

    private onNotBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const coolingGenerator = this.getCoolingGenerator();
        if (coolingGenerator) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, {
                text:
                    coolingGenerator.type === 2
                        ? '商店处于冷却中，冷却结束后将会\n自动产出棋子（需要周围有空间）'
                        : '商店冷却中，结束后可点击产出棋子。',
            });
            return;
        }
        this.emitUI(UIControllerName.UIController_uiCommonTip, {
            text: this.hasOwnedGenerator ? '请继续合成升级商店棋子~' : '暂未获得该商店棋子~',
        });
    }

    private getCoolingGenerator(): TBGenerator | undefined {
        const currentTime = Date.now() / 1000 + this.gameModel.playerManager.getDiffTime();
        for (const row of this.gameModel.getBoard() || []) {
            for (const cell of row || []) {
                const generator = this.TbGenerator.get(Number(cell?.item || 0));
                if (
                    generator?.series === this.generatorGuideSeries &&
                    generator.chess1.length > 0 &&
                    Number(cell.mask || 0) === 0 &&
                    Number(cell.shade || 0) !== 1 &&
                    Number(cell.type || 0) !== ChessType.bubble &&
                    Number(cell.type || 0) !== ChessType.ice &&
                    Number(cell.num || 0) === 0 &&
                    Number(cell.end_time || 0) >= currentTime
                ) {
                    return generator;
                }
            }
        }
        return undefined;
    }

    private getItemShop(itemId: number): ShopItem | undefined {
        return this.shopModel.shops.find(
            shop =>
                shop.shop_id >= 30001 && shop.shop_id <= 30006 && shop.show_reward.some(reward => reward.id === itemId),
        );
    }

    private bindBaseShopButton(itemNode: cc.Node, itemId: number): void {
        this.baseShopItems.set(itemNode, itemId);
        const buttonNode = itemNode.getChildByName('unLock')?.getChildByName('sellBtn');
        if (!buttonNode) {
            return;
        }
        const shop = this.getItemShop(itemId);
        const price = shop?.price[0];
        buttonNode.active = !!shop && !!price && shop.count < shop.max;
        buttonNode.targetOff(this);
        if (!shop || !price) {
            return;
        }
        buttonNode.getChildByName('New Node').getChildByName('New Node').getComponent(cc.Label).string = `${price.num}`;
        buttonNode.getComponent(cc.Button).interactable = shop.count < shop.max;
        buttonNode.on('click', () => this.onShopBuyClick(itemId), this);
    }

    private refreshBaseShopButtons(): void {
        if (this.isClosing) {
            return;
        }
        this.baseShopItems.forEach((itemId, itemNode) => this.bindBaseShopButton(itemNode, itemId));
    }

    private onShopBuyClick(itemId: number): void {
        const shop = this.getItemShop(itemId);
        const price = shop?.price[0];
        if (this.isClosing || !shop || !price || shop.count >= shop.max) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.pendingShopPurchase = { shopId: shop.shop_id, itemId, priceId: price.id, priceNum: price.num };
        this.emitUI(UIControllerName.UIController_uiCommonSkin, {
            itemId,
            texts: `${price.num}`,
            callBack: this.shopBuyCallback,
            argument: `${shop.shop_id}`,
        });
    }

    private onConfirmShopBuy(shopId: string): void {
        const purchase = this.pendingShopPurchase;
        this.pendingShopPurchase = undefined;
        if (this.isClosing || !purchase || purchase.shopId !== Number(shopId)) {
            return;
        }
        const shop = this.shopModel.getShopDataById(purchase.shopId);
        const price = shop?.price[0];
        if (
            !shop?.show_reward.some(reward => reward.id === purchase.itemId) ||
            !price ||
            price.id !== purchase.priceId ||
            price.num !== purchase.priceNum
        ) {
            this.refreshBaseShopButtons();
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '商品已更新，请重新购买' });
            return;
        }
        const previousShopId = this.buyingShopId;
        const previousToBoard = this.buyingToBoard;
        this.buyingShopId = purchase.shopId;
        this.buyingToBoard = false;
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        if (gameView && cc.isValid(gameView, true) && gameView.activeInHierarchy) {
            let sourceNode: cc.Node | undefined;
            this.baseShopItems.forEach((itemId, itemNode) => {
                if (itemId === purchase.itemId) {
                    sourceNode = itemNode.getChildByName('unLock')?.getChildByName('icon');
                }
            });
            const sourceWorldPos = (sourceNode || this.node).convertToWorldSpaceAR(cc.v2(0, 0));
            this.buyingToBoard = true;
            if (!this.shopModel.buyShopItemToBoard(purchase.shopId, { x: sourceWorldPos.x, y: sourceWorldPos.y })) {
                this.buyingShopId = previousShopId;
                this.buyingToBoard = previousToBoard;
            }
            return;
        }
        this.shopModel.buyShopItem(purchase.shopId);
    }

    private onShopBuySuccess(data: ShopBuyToBoardResponse): void {
        if (!this.buyingShopId || data['id'] !== this.buyingShopId) {
            return;
        }
        this.buyingShopId = 0;
        if (this.buyingToBoard && Array.isArray(data['maps']) && data['maps'].length > 0) {
            // 二次确认已完成关闭；立即移除详情，再由棋盘监听播放购买棋子的飞行。
            this.isClosing = true;
            this.node.active = false;
            UIManager.Instance.DestroyUIView(UIName.UITipDetail);
            if (cc.isValid(this.node)) this.node.destroy();
            return;
        }
        this.closePopup();
    }

    private bindBaseItemClick(itemNode: cc.Node, isUnlocked: boolean) {
        const button = itemNode.getComponent(cc.Button);
        if (button) {
            button.interactable = isUnlocked;
        }
        itemNode.targetOff(this);
        if (isUnlocked) {
            itemNode.on('click', this.onBaseItemClick, this);
        }
    }

    private onBaseItemClick(event: { node: cc.Node }) {
        if (this.isClosing || !this.currentData) {
            return;
        }
        const itemNode = event.node as cc.Node;
        const spriteFrame = itemNode
            ?.getChildByName('unLock')
            ?.getChildByName('icon')
            ?.getComponent(cc.Sprite)?.spriteFrame;
        const itemId = parseInt(spriteFrame?.name || '', 10);
        if (!itemId) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        const nextDetailData = {
            id: itemId,
            max: this.currentData.max,
            stage: this.currentData.stage,
            showClose: this.currentData.showClose,
        };
        this.resetDetailContent();
        this.initData(nextDetailData);
    }

    private detachItemTemplate(path: string) {
        const template = this.getChildByUrl(path);
        template.removeFromParent();
        template.active = false;
        return template;
    }

    private resetDetailContent() {
        this.baseShopItems.clear();
        this.pendingShopPurchase = undefined;
        [
            'bgm/bg/Base/groupG',
            'bgm/bg/Base/groupH',
            'bgm/bg/Create/groupG',
            'bgm/bg/Create/groupH',
            'bgm/bg/CreateNew/groupG',
            'bgm/bg/CreateNew/groupH',
        ].forEach(path => this.clearDynamicGroup(path));

        ['bgm/bg/Source', 'bgm/bg/SourceX', 'bgm/bg/Create', 'bgm/bg/CreateNew'].forEach(path => {
            this.getChildByUrl(path).active = false;
        });
        this.getChildByUrl('bgm/bg/Base/text').active = false;
        this.getChildByUrl('bgm/bg/Source/group/item/tip').off('click', this.onClickTip, this);
        this.getChildByUrl('bgm/bg/SourceX/group/item1/tip').off('click', this.onClickTip, this);
        this.getChildByUrl('bgm/bg/SourceX/group/item2/tip').off('click', this.onClickTipD, this);
        this.tipId = 0;
    }

    private clearDynamicGroup(path: string) {
        const group = this.getChildByUrl(path);
        group.children.slice().forEach(child => {
            child.removeFromParent();
            child.destroy();
        });
        group.active = false;
    }

    private bindCreateNewItemClick(itemNode: cc.Node) {
        this.hideCreateNewItemTips(itemNode);
        itemNode.targetOff(this);
        itemNode.on('click', this.onCreateNewItemClick, this);
    }

    private onCreateNewItemClick(event: { node: cc.Node }) {
        const itemNode = event?.node;
        if (!itemNode || !cc.isValid(itemNode)) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);

        const group = itemNode.parent;
        if (group && cc.isValid(group)) {
            group.children.forEach((child: cc.Node) => {
                this.hideCreateNewItemTips(child);
            });
        }

        const isNew = itemNode.getChildByName('new')?.active === true;
        const isUp = itemNode.getChildByName('up')?.active === true;
        if (isNew) {
            this.setCreateNewTipActive(itemNode, 'new', true);
        } else if (isUp) {
            this.setCreateNewTipActive(itemNode, 'up', true);
        }
    }

    private hideCreateNewItemTips(itemNode: cc.Node) {
        this.setCreateNewTipActive(itemNode, 'new', false);
        this.setCreateNewTipActive(itemNode, 'up', false);
    }

    private setCreateNewTipActive(itemNode: cc.Node, type: 'new' | 'up', active: boolean) {
        const tipNode = this.getCreateNewTipNode(itemNode, type);
        if (tipNode) {
            tipNode.active = active;
            if (active) {
                UITapDismiss.bind(tipNode, () => {
                    SoundManager.Instance.PlaySound(SoundID.point);
                    this.hideCreateNewItemTips(itemNode);
                });
            }
        }
    }

    private getCreateNewTipNode(itemNode: cc.Node, type: 'new' | 'up') {
        const names = type === 'new' ? ['newTips', 'newtips'] : ['upTips', 'uptips', 'uotips'];
        for (let i = 0; i < names.length; i++) {
            const tipNode = itemNode.getChildByName(names[i]);
            if (tipNode) {
                return tipNode;
            }
        }
        return undefined;
    }

    /** 点击来源提示时，请求服务端查询该来源道具的最大等级并打开新的详情页。 */
    private onClickTip() {
        if (this.nextTipOpening) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.nextTipOpening = true;
        HttpManager.Instance.request<StageResponse, buyRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'id': this.tipId },
            },
            this._onStageSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }

    /** 来源详情请求成功后继续打开 UITipDetail，形成可追溯链路。 */
    _onStageSuccess(data: StageResponse) {
        const json = {
            id: this.tipId,
            max: data['max_level'],
            allowNext: true,
            onOpenSettled: this.unlockNextTipOpening.bind(this),
        };
        this.emitUI(UIControllerName.UITipDetail, json);
    }

    /** 点击来源提示时，请求服务端查询该来源道具的最大等级并打开新的详情页。 */
    private onClickTipD() {
        if (this.nextTipOpening) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.nextTipOpening = true;
        HttpManager.Instance.request<StageResponse, buyRequest>(
            {
                msgId: NetRequestCode.Stage,
                param: { 'id': 33105 },
            },
            this._onStageSuccessD.bind(this),
            this._httpFailed.bind(this),
        );
    }

    /** 来源详情请求成功后继续打开 UITipDetail，形成可追溯链路。 */
    _onStageSuccessD(data: StageResponse) {
        const json = {
            id: 33105,
            max: data['max_level'],
            allowNext: true,
            onOpenSettled: this.unlockNextTipOpening.bind(this),
        };
        this.emitUI(UIControllerName.UITipDetail, json);
    }

    private unlockNextTipOpening() {
        this.nextTipOpening = false;
    }

    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        this.unlockNextTipOpening();
        console.error('stageOp failed=', response);
        this.emitUI(NetRequestEvent._httpFailed, response);
    }

    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    private refreshPopupLayoutAndCenter() {
        this.updateActiveLayouts(this.node);
        this.positionCloseBelowBgm();
        this.centerByRenderedHeight();
        this.scheduleOnce(() => {
            if (!cc.isValid(this.node)) {
                return;
            }
            this.updateActiveLayouts(this.node);
            this.positionCloseBelowBgm();
            this.centerByRenderedHeight();
        }, 0);
    }

    private positionCloseBelowBgm() {
        const bgm = this.getChildByUrl('bgm');
        const closeNode = this.getChildByUrl('close');
        if (!bgm || !closeNode) {
            return;
        }

        const bgmBottom = bgm.y - bgm.anchorY * bgm.height;
        closeNode.y = bgmBottom - (1 - closeNode.anchorY) * closeNode.height;
    }

    private updateActiveLayouts(node: cc.Node) {
        node.children.forEach((child: cc.Node) => {
            if (child.active) {
                this.updateActiveLayouts(child);
            }
        });
        const layout = node.getComponent(cc.Layout);
        if (layout && layout.enabled) {
            layout.updateLayout();
        }
    }

    private centerByRenderedHeight() {
        const bounds = this.getPopupBounds();
        if (!bounds) {
            return;
        }
        const parent = this.node.parent;
        const parentCenterY = parent && parent.height ? (0.5 - parent.anchorY) * parent.height : 0;
        this.node.y = parentCenterY - (bounds.y + bounds.height / 2);
    }

    private getPopupBounds() {
        const bgm = this.getChildByUrl('bgm');
        if (!bgm || !bgm.active) {
            return undefined;
        }
        const bounds = this.getNodeBoundsInPopup(bgm);
        const closeNode = this.getChildByUrl('close');
        if (!closeNode || !closeNode.active) {
            return bounds;
        }

        const closeBounds = this.getNodeBoundsInPopup(closeNode);
        const minX = Math.min(bounds.xMin, closeBounds.xMin);
        const minY = Math.min(bounds.yMin, closeBounds.yMin);
        const maxX = Math.max(bounds.xMax, closeBounds.xMax);
        const maxY = Math.max(bounds.yMax, closeBounds.yMax);
        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    private getNodeBoundsInPopup(node: cc.Node) {
        const left = -node.anchorX * node.width;
        const bottom = -node.anchorY * node.height;
        const corners = [
            cc.v2(left, bottom),
            cc.v2(left + node.width, bottom),
            cc.v2(left, bottom + node.height),
            cc.v2(left + node.width, bottom + node.height),
        ].map(point => this.node.convertToNodeSpaceAR(node.convertToWorldSpaceAR(point)));
        const xValues = corners.map(point => point.x);
        const yValues = corners.map(point => point.y);
        const minX = Math.min(...xValues);
        const minY = Math.min(...yValues);
        const maxX = Math.max(...xValues);
        const maxY = Math.max(...yValues);
        return cc.rect(minX, minY, maxX - minX, maxY - minY);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 关闭详情弹窗并销毁节点。 */
    onskipBtnClick() {
        this.closePopup();
    }

    private closePopup(onClosed?: () => void) {
        if (this.isClosing) {
            return;
        }
        this.isClosing = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        const closeNode = this.node;
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UITipDetail);
            onClosed?.();
            if (cc.isValid(closeNode)) {
                closeNode.destroy();
            }
        }, closeNode);
    }
}
