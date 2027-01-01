import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ServiceName, HapticStyle, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import PageView from '../../../FrameWork/ui/PageView';
import PlayerManager from '../../Manager/PlayerManager';
import DataManager from '../../Manager/DataManager';
import { type CommonRewardFlyItemData } from '../../Config/types';
import UIPop from '../../../FrameWork/ui/UIPop';

export default class UILevelUICtrl extends UIPop {
    private rewardData: { id: number; num: number }[] = [];
    private pageView?: PageView;

    onLoad() {
        super.onLoad();
        this.init(UIName.UILevel);

        this.AddButtonListener('bg3/useBtn', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        this.getChildByUrl('bg3').getComponent(cc.Animation).play('shengjidh');

        this.getChildByUrl('bg3/title/level').getComponent(cc.Label).string = `${PlayerManager.getInstance().level}`;

        DataManager.getInstance().playVibrateShort(HapticStyle.Heavy);
        SoundManager.Instance.PlaySound(SoundID.levelUp);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    initData(data: { id: number; num: number }[]): void {
        this.rewardData = data || [];
        if (!data || data.length === 0) return;

        const scrollViewNode = this.getChildByUrl('bg3/New ScrollView');
        if (!scrollViewNode) return;
        const scrollView = scrollViewNode.getComponent(cc.ScrollView);
        if (!scrollView) return;

        const itemParent = this.getChildByUrl('bg3/New ScrollView/view/content/items');
        if (!itemParent) return;

        // ʹ�� bg3/level ��Ϊ item ģ��
        const levelTemplate = this.getChildByUrl('bg3/level');
        if (levelTemplate) levelTemplate.active = false;
        const itemPrefab = cc.instantiate(levelTemplate || scrollViewNode);
        itemPrefab.active = true;
        itemPrefab.setContentSize(150, 156);
        const count = data.length;
        // items 往右偏移居中
        if (count <= 2) {
            itemParent.setPosition(85, -2);
        }
        this.pageView = scrollViewNode.addComponent(PageView);
        this.pageView.initialize(
            {
                scrollView,
                itemPrefab,
                itemParent,
                itemHeight: 55,
                spacingY: 15,
                diffY: 0,
            },
            data,
            {
                bindCallback(node: cc.Node, d: unknown) {
                    const item = d as { id: number; num: number };
                    // ��ʾ�ȼ� ID
                    const label = node.getComponent(cc.Label);
                    if (label) label.string = `${item['id']}`;

                    // ��ʾ����ͼ��
                    const sp = node.getChildByName('sp');
                    if (sp) {
                        sp.active = true;
                        const sf = ServiceLocator.get<ISpriteAtlasService>(
                            ServiceName.SpriteAtlas,
                        ).getItemSpriteFrameByName(`${item['id']}`);
                        if (sf) sp.getComponent(cc.Sprite).spriteFrame = sf;
                    }

                    // ��ʾ����
                    const numNode = node.getChildByName('num');
                    if (numNode) {
                        numNode.active = true;
                        numNode.getComponent(cc.Label).string = `x${item['num']}`;
                    }
                },
            },
        );
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playRewardMoreIconEffect();
    }

    private playRewardMoreIconEffect(): void {
        if (!cc.isValid(this.node)) return;

        const itemsParent = this.getChildByUrl('bg3/New ScrollView/view/content/items');
        const flyItems: CommonRewardFlyItemData[] = [];

        for (let i = 0; i < this.rewardData.length; i++) {
            const reward = this.rewardData[i];
            if (!reward || reward['num'] <= 0) continue;

            let worldPos: cc.Vec2;
            if (itemsParent) {
                const itemNode = itemsParent.children[i];
                if (itemNode) {
                    const spNode = itemNode.getChildByName('sp');
                    worldPos = spNode
                        ? spNode.convertToWorldSpaceAR(cc.v2(0, 0))
                        : itemNode.convertToWorldSpaceAR(cc.v2(0, 0));
                } else {
                    worldPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
                }
            } else {
                worldPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
            }

            flyItems.push({
                id: reward['id'],
                num: reward['num'],
                worldPos,
            });
        }

        if (flyItems.length <= 0) {
            this.closeSelf();
            return;
        }

        this.emitUI(UIControllerName.UIController_UICommonRewardFly, {
            'flyData': { items: flyItems },
            'isInGame': false,
        });

        this.scheduleOnce(() => {
            this.closeSelf();
        }, 1.5);
    }
}
