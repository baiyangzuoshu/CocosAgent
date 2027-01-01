import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import PageViewPro from '../../../FrameWork/ui/PageViewPro';
import { Item } from '../../Config/JsonTypes';
import { UIEventName } from '../../Config/UIEventName';
import MathUtil from '../../../FrameWork/Utils/mathUtil';

export default class UICommonBoxUICtrl extends UIPop {
    private pageView?: PageViewPro;

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonBox);

        this.AddButtonListener('bg/useBtn', this.OnKeyCodeBackPop, this);

        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    initData(data: { id: number }): void {
        const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbGeneratorData().get(data.id);
        if (!jsonData) return;

        this.getChildByUrl('bg/title/title').getComponent(cc.Label).string = jsonData.name;

        const items = jsonData.chess1 || [];
        const percentages = MathUtil.getIntegerPercentages(items.map(item => item.num));
        const displayItems = items.map((item, index) => {
            const displayItem = new Item();
            displayItem.id = item.id;
            displayItem.num = item.num;
            return Object.assign(displayItem, { displayPercentage: percentages[index] });
        });
        this.getChildByUrl('bg/jlxx_pic_ttfdb01/num').getComponent(cc.Label).string = ` ${jsonData.ttl_amount}`;

        if (items.length === 0) return;

        const scrollViewNode = this.getChildByUrl('bg/New ScrollView');
        if (!scrollViewNode) return;
        const scrollView = scrollViewNode.getComponent(cc.ScrollView);
        if (!scrollView) return;

        const itemParent = this.getChildByUrl('bg/New ScrollView/view/content/items');
        if (!itemParent) return;

        // 使用 bg/1 作为 item 模板
        const templateNode = this.getChildByUrl('bg/1');
        if (templateNode) templateNode.active = false;
        const itemPrefab = cc.instantiate(templateNode || scrollViewNode);
        itemPrefab.active = true;
        itemPrefab.setContentSize(180, 180);

        const layout = itemParent.getComponent(cc.Layout);
        if (layout) {
            layout.cellSize = itemPrefab.getContentSize();
        }

        this.pageView = scrollViewNode.addComponent(PageViewPro);
        this.pageView.initialize(
            {
                scrollView,
                itemPrefab,
                itemParent,
                itemHeight: itemPrefab.height,
                spacingY: layout ? layout.spacingY : 0,
                diffY: 0,
                columnCount: 3,
            },
            displayItems,
            {
                bindCallback(node: cc.Node, d: unknown) {
                    const item = d as Item & { displayPercentage: number };
                    const sp = node.getChildByName('sp');
                    if (sp) {
                        const sf = ServiceLocator.get<ISpriteAtlasService>(
                            ServiceName.SpriteAtlas,
                        ).getItemSpriteFrameByName(`${item.id}`);
                        if (sf) sp.getComponent(cc.Sprite).spriteFrame = sf;
                    }
                    const numNode = node.getChildByName('num');
                    if (numNode) {
                        numNode.getComponent(cc.Label).string = `${item.displayPercentage}%`;
                    }
                },
            },
        );
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
