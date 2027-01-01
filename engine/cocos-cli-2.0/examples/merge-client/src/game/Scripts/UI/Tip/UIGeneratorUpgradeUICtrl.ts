import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ModelName, SoundID, UIGameGuideTable } from '../../Config/Constant';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import { GuideIDs } from '../../Guide/MainLineTask';
import type GuideDataModel from '../../DataModel/GuideDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { GeneratorUpgradePopupData } from '../../Config/types';
import UIUtil from '../Util/UIUtil';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import UIGameGuideUICtrl from '../Guide/UIGameGuideUICtrl';
import { util } from '../../../FrameWork/Utils/util';
import SDKAdapter from '../../SDKAdapter';

export default class UIGeneratorUpgradeUICtrl extends UIPop {
    private data?: GeneratorUpgradePopupData;
    private confirming = false;
    private createItemPrefab!: cc.Node;
    private tbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData();
    private tbChess = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbChess();
    private tbGeneratorList = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorDataList();

    onLoad(): void {
        super.onLoad();
        if (SDKAdapter.getInstance().isMiniPCGame() || util.isAppPCGame()) {
            this.node.scale = 0.8;
        }
        this.init(UIName.UIGeneratorUpgrade, false);
        this.getChildByUrl('root').active = false;
        this.AddButtonListener('root/useBtn', this.onConfirm, this);
        this.AddButtonListener('root/closeBtn', this.onCloseClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onBack, this);
        this.getChildByUrl('root/useBtn').getComponent(cc.Button).interactable = false;
        this.getChildByUrl('root/closeBtn').active = false;
        this.createItemPrefab = this.getChildByUrl('root/Create/groupH/item');
        this.createItemPrefab.removeFromParent();
        this.createItemPrefab.active = false;
        this.node.addChild(this.createItemPrefab);
        this.getChildByUrl('root/Create').active = false;
    }

    public async initData(data: GeneratorUpgradePopupData): Promise<void> {
        this.data = data;
        this.resetCreateContent();
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const generator = json.getTbGeneratorData().get(data.itemId);
        const level = Number(generator?.level || 0);
        const buildingLevel = json.getTbBuildingLevelByBuildId(data.series, level);
        const building = json.getBuildingById(data.series);
        const isFirstOpening = data.anime === 1;
        const title = isFirstOpening ? '商店开业' : '商店升级';
        const copy = `升级至<color=#2994E7>${level}</color>级【<color=#2994E7>${buildingLevel?.name}</color>】啦。快去动物城看看商店建筑变成什么样了！`;
        this.setText('root/titleNode/title', title);
        this.setText('root/continueTxt', copy);
        this.setText('root/useBtn/New Node', '确定');
        this.showGeneratorCreate(data.series, level);
        this.getChildByUrl('root/closeBtn').active = data.anime !== 1;
        this.getChildByUrl('root/useBtn').getComponent(cc.Button).interactable = true;

        const sprite = this.getChildByUrl('root/sp').getComponent(cc.Sprite);
        const itemId = String(buildingLevel?.itemid || building?.itemid || '');
        let frame: cc.SpriteFrame | null = null;
        try {
            await ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).loadOverviewSpriteFrameByName(
                itemId,
            );
            frame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getOverviewSpriteFrameByName(
                itemId,
            );
        } catch (error) {
            console.error('[UIGeneratorUpgradeUICtrl] load overview sprite failed:', itemId, error);
        }
        if (!cc.isValid(this.node, true) || this.data !== data || this.isClosing) return;
        sprite.enabled = !!frame;
        if (frame) {
            sprite.spriteFrame = frame;
        }
        this.playPopEnterAction(() => this.showConfirmGuide());
    }

    protected getPopActionNode(): cc.Node {
        return this.getChildByUrl('root');
    }

    private setText(path: string, text: string): void {
        const node = this.getChildByUrl(path);
        const label = node
            ? ((node.getComponent(cc.Label) || node.getComponent('cc.LabelSDF')) as cc.Label | null)
            : null;
        const richText = node
            ? ((node.getComponent(cc.RichText) || node.getComponent('cc.RichTextSDF')) as Pick<
                  cc.RichText,
                  'string'
              > | null)
            : null;
        if (label) label.string = text;
        else if (richText) richText.string = text;
    }

    private showGeneratorCreate(series: number, level: number): void {
        const generators = this.tbGeneratorList.filter(generator => generator.series === series);
        const currentGenerator = generators.find(generator => generator.level === level);
        if (!currentGenerator || currentGenerator.type === 6 || currentGenerator.type === 7) return;

        const createGenerator =
            currentGenerator.chess1.length > 0
                ? currentGenerator
                : generators
                      .filter(generator => generator.chess1.length > 0)
                      .sort((a, b) => a.level - b.level || a.id - b.id)[0];
        if (!createGenerator) return;

        const isProbabilityGenerator =
            createGenerator.type === 4 || createGenerator.type === 8 || createGenerator.type === 9;
        const showItems = createGenerator.show.split(',').filter(item => Number(item) > 0);
        this.getChildByUrl('root/Create').active = true;
        this.setText(
            'root/Create/title/level',
            currentGenerator.chess1.length > 0 ? '可生成' : `${createGenerator.level}级后可生成`,
        );
        this.getChildByUrl('root/Create/text').active = !isProbabilityGenerator && showItems.length > 0;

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

    private addGeneratorCreateItem(itemNode: cc.Node, itemCount: number): void {
        const group = this.getChildByUrl(`root/Create/${itemCount > 4 ? 'groupG' : 'groupH'}`);
        group.active = true;
        group.addChild(itemNode);
    }

    private resetCreateContent(): void {
        this.getChildByUrl('root/Create').active = false;
        this.getChildByUrl('root/Create/text').active = false;
        ['root/Create/groupG', 'root/Create/groupH'].forEach(path => {
            const group = this.getChildByUrl(path);
            group.children.slice().forEach(child => {
                child.removeFromParent();
                child.destroy();
            });
            group.active = false;
        });
    }

    private showConfirmGuide(): void {
        const data = this.data;
        if (!data || this.isClosing || !cc.isValid(this.node, true)) return;
        const guideModel = DataManager.getInstance().getModel(ModelName.GuideData) as GuideDataModel;
        guideModel.finishGeneratorUpgradePopupWait(data.guideID);
        const isLinear = data.guideID === GuideIDs.GeneratorUpgradeDialogue;
        if (!isLinear && !data.guideTriggerID) return;
        this.emitUI(UIControllerName.UIGameGuide, {
            id: isLinear ? data.guideID : data.guideTriggerID,
            guideTable: isLinear ? UIGameGuideTable.TBGuide : UIGameGuideTable.TBGuideTrigger,
            generatorUpgradeConfirm: true,
        });
    }

    private onConfirm(): void {
        if (!this.data || this.isClosing || this.confirming) return;
        this.confirming = true;
        this.emitUI(UIEventName.UIGame_showMask);
        const data = this.data;
        this.getChildByUrl('root/useBtn').getComponent(cc.Button).interactable = false;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeConfirmGuide();
        this.emitUI(UIEventName.UIGeneratorUpgrade_Confirmed, data);
        this.closeSelf();
    }

    private onCloseClick(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeConfirmGuide();
        this.closeSelf();
    }

    private onBack(): void {
        if (UIUtil.canHandleKeyCodeBack(UIName.UIGeneratorUpgrade)) this.onCloseClick();
    }

    private closeConfirmGuide(): void {
        const popup = UIManager.Instance.GetUIView(UIName.UIGeneratorUpgrade);
        if (popup && popup !== this.node) return;
        const view = UIManager.Instance.GetUIView(UIName.UIGameGuide);
        if (view?.getComponent(UIGameGuideUICtrl)?.isGeneratorUpgradeConfirmMode()) {
            UIManager.Instance.DestroyUIView(UIName.UIGameGuide);
        }
    }

    protected onDestroy(): void {
        this.closeConfirmGuide();
        const guideModel = DataManager.getInstance()?.getModel(ModelName.GuideData) as GuideDataModel | undefined;
        guideModel?.finishGeneratorUpgradePopupWait(this.data?.guideID);
        this.data = undefined;
        super.onDestroy();
    }
}
