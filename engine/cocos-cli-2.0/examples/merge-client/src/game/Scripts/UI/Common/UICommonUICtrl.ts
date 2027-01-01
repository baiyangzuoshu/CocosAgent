import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import SDKAdapter from '../../SDKAdapter';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import type { ItemInfo } from '../../Config/types';
import UIUtil from '../Util/UIUtil';

export default class UICommonUICtrl extends UIPop {
    cbString = '';
    private readonly bg1InfoY = -8.986;
    private readonly bg1IconY = 0;
    private readonly bg1IconWidth = 50;
    private readonly bg1TextGap = 8;
    private readonly bg1NumTextGap = 12;
    private readonly bg1IconGap = 0;

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommon);

        this.AddButtonListener('bg/bg/layout/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/bg/layout/skipBtn', this.onskip3BtnClick, this);
        this.AddButtonListener('bg/bg1/layout/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/bg1/layout/skipBtn', this.onskip3BtnClick, this);
        this.AddButtonListener('bg/bg2/layout/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg/bg2/layout/skipBtn', this.onskip3BtnClick, this);
    }

    initData(data: { cb: string; texts: string[] }) {
        this.cbString = data.cb;
        this.getChildByUrl('bg/bg').active = true;
        this.getChildByUrl('bg/bg1').active = false;
        this.getChildByUrl('bg/bg2').active = false;
        this.getChildByUrl('bg/bg/tip').getComponent(cc.Label).string = data.texts[0];
    }

    initData1(data: { cb: string; items: ItemInfo[] }) {
        this.cbString = data.cb;
        this.getChildByUrl('bg/bg').active = false;
        this.getChildByUrl('bg/bg2').active = false;
        this.getChildByUrl('bg/bg1').active = true;
        this.refreshBg1Info(data.items || []);
    }

    initData2(data: { cb: string; items: ItemInfo[]; texts: string[] }) {
        this.cbString = data.cb;
        this.getChildByUrl('bg/bg').active = false;
        this.getChildByUrl('bg/bg1').active = false;
        this.getChildByUrl('bg/bg2').active = true;

        const text1 = this.getChildByUrl('bg/bg2/info/text1');
        const num1 = this.getChildByUrl('bg/bg2/info/num1');
        const sp1 = this.getChildByUrl('bg/bg2/info/sp1');
        const text2 = this.getChildByUrl('bg/bg2/info/text2');
        text1.getComponent(cc.Label).string = data.texts[0];
        text2.getComponent(cc.Label).string = data.texts[1];
        num1.getComponent(cc.Label).string = `${data.items[0].num}`;
        const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${data.items[0].id}`,
        );
        if (sf) {
            sp1.getComponent(cc.Sprite).spriteFrame = sf;
        }
    }

    private refreshBg1Info(items: ItemInfo[]): void {
        this.refreshBg1InfoItem(1, items[0] || null);
        this.refreshBg1InfoItem(2, items[1] || null);

        const hasSecondItem = !!items[1];
        this.getChildByUrl('bg/bg1/info/text2').active = hasSecondItem;
        this.getChildByUrl('bg/bg1/info/text3').active = true;
        this.updateBg1InfoLayout(items);
    }

    private refreshBg1InfoItem(index: number, item: ItemInfo | null): void {
        const numNode = this.getChildByUrl(`bg/bg1/info/num${index}`);
        const spNode = this.getChildByUrl(`bg/bg1/info/sp${index}`);
        numNode.active = !!item;
        spNode.active = !!item;
        if (!item) return;

        const numText = `${item.num}`;
        UIUtil.setLabelString(numNode, numText);
        const numLabel = numNode.getComponent(cc.Label);
        if (numLabel) {
            numLabel.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
            numLabel.enableWrapText = false;
        }
        numNode.setContentSize(this.getBg1NumWidth(numText, numLabel), numNode.height);
        const sf = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemSpriteFrameByName(
            `${item.id}`,
        );
        if (sf) {
            spNode.getComponent(cc.Sprite).spriteFrame = sf;
        }
    }

    private updateBg1InfoLayout(items: ItemInfo[]): void {
        const rowItems: cc.Node[] = [];
        const text1 = this.getChildByUrl('bg/bg1/info/text1');
        const num1 = this.getChildByUrl('bg/bg1/info/num1');
        const sp1 = this.getChildByUrl('bg/bg1/info/sp1');
        const text2 = this.getChildByUrl('bg/bg1/info/text2');
        const num2 = this.getChildByUrl('bg/bg1/info/num2');
        const sp2 = this.getChildByUrl('bg/bg1/info/sp2');
        const text3 = this.getChildByUrl('bg/bg1/info/text3');

        if (items[0]) {
            rowItems.push(text1, sp1, num1);
        }
        if (items[1]) {
            rowItems.push(text2, sp2, num2);
        }

        const widths = rowItems.map(node => this.getBg1InfoNodeWidth(node));
        let totalWidth = widths.reduce((total, width) => total + width, 0);
        for (let i = 0; i < rowItems.length - 1; i++) {
            totalWidth += this.getBg1InfoGap(rowItems[i], rowItems[i + 1]);
        }
        let left = -totalWidth * 0.5;

        for (let i = 0; i < rowItems.length; i++) {
            const node = rowItems[i];
            const width = widths[i];
            if (node.anchorX === 0) {
                node.x = left;
            } else {
                node.x = left + width * 0.5;
            }
            node.y = node.name.indexOf('sp') === 0 ? this.bg1IconY : this.bg1InfoY;
            left += width + this.getBg1InfoGap(node, rowItems[i + 1]);
        }

        text3.setPosition(cc.v2(0, -71.821));
    }

    private getBg1InfoNodeWidth(node: cc.Node): number {
        if (node.name.indexOf('text') === 0) {
            const label = node.getComponent(cc.Label);
            const text = label ? label.string : '';
            return Math.max(40, text.length * 34);
        }

        if (node.name.indexOf('num') === 0) {
            const label = node.getComponent(cc.Label);
            const text = label ? label.string : '';
            return this.getBg1NumWidth(text, label);
        }

        return this.bg1IconWidth;
    }

    private getBg1NumWidth(text: string, label?: cc.Label | null): number {
        const fontSize = label ? label.fontSize : 38;
        return Math.max(fontSize, text.length * fontSize * 0.75);
    }

    private getBg1InfoGap(node: cc.Node, nextNode?: cc.Node): number {
        if (!nextNode) {
            return 0;
        }
        if (node.name.indexOf('sp') === 0 && nextNode.name.indexOf('num') === 0) {
            return this.bg1IconGap;
        }
        if (node.name.indexOf('num') === 0 && nextNode.name.indexOf('text') === 0) {
            return this.bg1NumTextGap;
        }
        return this.bg1TextGap;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    onskip3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (
            this.cbString === UIEventName.UILogin_againLogin ||
            this.cbString === UIEventName.UILogin_retrySocketServer
        ) {
            SDKAdapter.getInstance().HLDDZ_backTo();
            return;
        } else {
            this.emitUI(UIEventName.MainTaskGuide_Cancel);
        }
        this.closeSelf();
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(this.cbString);
        this.closeSelf();
    }
}
