import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import {
    ServiceName,
    MainBuildEditType,
    MainTaskType,
    ModelName,
    BuildType,
    SoundID,
    Items,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { BuildData } from '../../Config/types';
import type { TBBuilding, TBBuildingLevel } from '../../Config/JsonTypes';
import UIPop from '../../../FrameWork/ui/UIPop';
import MainBuildAccess from '../../Main/MainBuildAccess';
import MathUtil from '../../../FrameWork/Utils/mathUtil';

export default class UIBuildInfoUICtrl extends UIPop {
    gitemid = 0;
    private panelRootPath = 'bg';
    private createItemPrefab!: cc.Node;
    private tbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
    private tbChess = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
    private tbGeneratorList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorDataList();

    onLoad() {
        super.onLoad();
        this.init(UIName.UIBuildInfo);
        SoundManager.Instance.PlaySound(SoundID.point);
        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.useBtnEvent, this);
        this.AddButtonListener('bgPiece/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bgPiece/useBtn', this.useBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.createItemPrefab = this.getChildByUrl('bgPiece/Create/groupH/item');
        this.createItemPrefab.removeFromParent();
        this.createItemPrefab.active = false;
        this.node.addChild(this.createItemPrefab);
    }

    initData(data: { gitemid: number }) {
        this.gitemid = data.gitemid;
        this.resetCreateContent();
        this.panelRootPath = 'bg';
        this.getChildByUrl('bg').active = true;
        this.getChildByUrl('bgPiece').active = false;
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(data.gitemid);
        if (!build) {
            return;
        }
        const buildLv = build.level < 1 ? 1 : build.level;
        const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id) as TBBuilding;
        if (!jsonData) {
            return;
        }

        const levelData =
            jsonData.type === BuildType.Generator || jsonData.type === BuildType.Upgrade
                ? ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(build.id, buildLv)
                : undefined;
        if ((jsonData.type === BuildType.Generator || jsonData.type === BuildType.Upgrade) && !levelData) {
            return;
        }
        const levelConfig = levelData as TBBuildingLevel;

        const isGeneratorBuild = jsonData.type === BuildType.Generator;
        this.panelRootPath = isGeneratorBuild ? 'bgPiece' : 'bg';
        this.getChildByUrl('bg').active = !isGeneratorBuild;
        this.getChildByUrl('bgPiece').active = isGeneratorBuild;
        this.getPanelNode('name').getComponent(cc.Label).string = jsonData.name;
        this.getPanelNode('desc').getComponent(cc.Label).string = levelData ? levelData.desc : jsonData.desc;
        this.getPanelNode('useBtn/change').active = false;
        this.getPanelNode('useBtn/coin').active = false;
        this.getPanelNode('useBtn').active = jsonData.type === BuildType.Upgrade && build.level > 0;
        this.getPanelNode('sjtc_lv/lv/num').getComponent(cc.Label).string = `${buildLv}级`;
        this.getPanelNode('sjtc_lv').active = false;
        if (!isGeneratorBuild) {
            this.getPanelNode('sjtc_score').active = false;
        }
        this.getPanelNode('useBtn/btn_gray').active = false;

        const itemId = levelData ? levelData.itemid : jsonData.itemid;

        const frame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getOverviewSpriteFrameByName(
            `${itemId}`,
        );
        if (!frame) {
            console.error('!frame:', itemId);
            return;
        }

        const sprite = this.getPanelNode('build').getComponent(cc.Sprite);
        sprite.spriteFrame = frame;

        if (jsonData.type === BuildType.Generator) {
            this.showGeneratorBuild(build, levelConfig);
        } else if (jsonData.type === BuildType.Upgrade) {
            this.showUpgradeBuild(build, levelConfig);
        } else if (
            jsonData.type === BuildType.Normal ||
            jsonData.type === BuildType.Speical ||
            jsonData.type === BuildType.Load
        ) {
            this.showProsperityBuild(jsonData);
        } else {
            //this.getChildByUrl('bg/build').setPosition(cc.v2(0, -60));
        }
    }

    private showGeneratorBuild(build: BuildData, levelData: TBBuildingLevel) {
        this.getPanelNode('name').getComponent(cc.Label).string = levelData.name;
        this.getPanelNode('sjtc_lv').active = true;
        this.getPanelNode('sjtc_lv/lv/num').getComponent(cc.Label).string = `${build.level < 1 ? 1 : build.level}级`;
        this.showGeneratorCreate(build.id, build.level < 1 ? 1 : build.level);
    }

    private showUpgradeBuild(build: BuildData, levelData: TBBuildingLevel) {
        this.getPanelNode('name').getComponent(cc.Label).string = levelData.name;
        this.getPanelNode('sjtc_lv').active = true;
        //this.getChildByUrl('bg/sjtc_score').active = true;
        this.getPanelNode('sjtc_score/score/num').getComponent(cc.Label).string = String(levelData.prosperity);

        const num = levelData.coin[0].num;
        const taskID = MainBuildAccess.getCurrentLinearTaskIdForBuildAction({
            buildingID: build.id,
            x: build.x,
            y: build.y,
            categories: [MainTaskType.UpgradeBuild, MainTaskType.HaveBuild],
            level: build.level,
        });
        const change = taskID ? 0 : PlayerManager.getInstance().getItemNum(Items.Change);
        const diff = Math.max(num - change, 0);
        if (num === diff) {
            this.getPanelNode('useBtn/coin').setPosition(cc.v2(0, -70));
        } else if (diff === 0) {
            this.getPanelNode('useBtn/change').setPosition(cc.v2(0, -70));
        }
        this.getPanelNode('useBtn/coin/num').getComponent(cc.Label).string = String(diff);
        this.getPanelNode('useBtn/change/num').getComponent(cc.Label).string = String(num - diff);

        const jsonDataNext = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level + 1,
        );
        const isMaxLevel = !jsonDataNext;
        this.getPanelNode('useBtn').active = !isMaxLevel && build.level > 0;
        const playerCoin = PlayerManager.getInstance().getItemNum(Items.Coin);
        this.getPanelNode('useBtn/btn_gray').active = diff > playerCoin;
    }

    private showProsperityBuild(jsonData: TBBuilding) {
        this.getPanelNode('name').getComponent(cc.Label).string = jsonData.name;
        this.getPanelNode('sjtc_score/score/num').getComponent(cc.Label).string = String(jsonData.prosperity);
    }

    private showGeneratorCreate(series: number, level: number) {
        const generators = this.tbGeneratorList.filter(generator => generator.series === series);
        const currentGenerator = generators.find(generator => generator.level === level);
        if (!currentGenerator || currentGenerator.type === 6 || currentGenerator.type === 7) {
            return;
        }

        const createGenerator =
            currentGenerator.chess1.length > 0
                ? currentGenerator
                : generators
                      .filter(generator => generator.chess1.length > 0)
                      .sort((a, b) => a.level - b.level || a.id - b.id)[0];
        if (!createGenerator) {
            return;
        }

        const isProbabilityGenerator =
            createGenerator.type === 4 || createGenerator.type === 8 || createGenerator.type === 9;
        const showItems = createGenerator.show.split(',').filter(item => Number(item) > 0);
        this.getPanelNode('Create').active = true;
        this.getPanelNode('Create/title/level').getComponent(cc.Label).string =
            currentGenerator.chess1.length > 0 ? '可生成' : `${createGenerator.level}级后可生成`;
        this.getPanelNode('Create/text').active = !isProbabilityGenerator && showItems.length > 0;

        if (isProbabilityGenerator) {
            const percentages = MathUtil.getIntegerPercentages(createGenerator.chess1.map(item => item.num));
            createGenerator.chess1.forEach((item, index) => {
                const itemNode = this.createGeneratorItem(item.id);
                itemNode.getChildByName('per').active = true;
                itemNode.getChildByName('per').getComponent(cc.Label).string = `${percentages[index]}%`;
                itemNode.getChildByName('text').active = false;
                this.addGeneratorCreateItem(itemNode, createGenerator.chess1.length);
            });
            return;
        }

        showItems.forEach(item => {
            const itemId = Number(item);
            const itemNode = this.createGeneratorItem(itemId);
            itemNode.getChildByName('per').active = false;
            itemNode.getChildByName('text').getComponent(cc.Label).string = this.tbChess.get(itemId)?.desc || '';
            itemNode.getChildByName('text').active = true;
            this.addGeneratorCreateItem(itemNode, createGenerator.chess1.length);
        });
    }

    private createGeneratorItem(itemId: number): cc.Node {
        const itemNode = cc.instantiate(this.createItemPrefab);
        const document = this.tbItem.get(itemId)?.document;
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
        const spriteFrame = atlas?.getSpriteFrame(String(itemId));
        if (spriteFrame) {
            itemNode.getChildByName('icon').getComponent(cc.Sprite).spriteFrame = spriteFrame;
        }
        itemNode.active = true;
        return itemNode;
    }

    private addGeneratorCreateItem(itemNode: cc.Node, itemCount: number) {
        const group = this.getPanelNode(`Create/${itemCount > 4 ? 'groupG' : 'groupH'}`);
        group.active = true;
        group.addChild(itemNode);
    }

    private resetCreateContent() {
        this.getChildByUrl('bgPiece/Create').active = false;
        this.getChildByUrl('bgPiece/Create/text').active = false;
        ['bgPiece/Create/groupG', 'bgPiece/Create/groupH'].forEach(path => {
            const group = this.getChildByUrl(path);
            group.children.slice().forEach(child => {
                child.removeFromParent();
                child.destroy();
            });
            group.active = false;
        });
    }

    private getPanelNode(path: string): cc.Node {
        return this.getChildByUrl(`${this.panelRootPath}/${path}`);
    }

    useBtnEvent(): boolean {
        SoundManager.Instance.PlaySound(SoundID.point);
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(this.gitemid);
        if (!MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Upgrade, buildData: build })) {
            MainBuildAccess.showBuildEditLockedTip();
            return false;
        }

        this.emitUI(UIEventName.BuildInfo_ClickUse, { gitemid: this.gitemid });
        this.emitUI(UIControllerName.UIController_UIBuildUpgrade, { gitemid: this.gitemid });
        return true;
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    start() {}

    // update (dt) {}
}
