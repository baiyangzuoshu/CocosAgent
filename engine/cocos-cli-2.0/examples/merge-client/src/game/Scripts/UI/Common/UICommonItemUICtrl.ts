import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, ItemCate, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName } from '../../Config/UIEventName';
import type { TBItem } from '../../Config/JsonTypes';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UILabelText from '../Util/UILabelText';
import UIUtil from '../Util/UIUtil';

export const UICommonItemStyle = {
    Default: 1,
    SmallBlue: 2,
    NumRight: 3,

    Max: 3,
};

export default class UICommonItemUICtrl extends UIPop {
    private itemData!: TBItem;
    private num = 0;
    private icon!: cc.Sprite;
    private detailsBtn!: cc.Node;

    private style: number = UICommonItemStyle.Default;

    private _isViewReady = false;
    private _isDataReady = false;

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonItem);

        this.icon = this.getChildByUrl('icon').getComponent(cc.Sprite);
        this.detailsBtn = this.getChildByUrl('detailsBtn');

        this.AddButtonListener('detailsBtn', this.onClickDetailsBtn, this);

        this._isViewReady = true;
        this.refreshUI();
    }

    initData(data: { id: number; num: number; style?: number }) {
        this.num = data.num;
        const style = data.style ?? UICommonItemStyle.Default;
        this.style =
            style >= UICommonItemStyle.Default && style <= UICommonItemStyle.Max ? style : UICommonItemStyle.Default;

        // 查询item数据
        const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(data.id);
        if (itemData) {
            this.itemData = itemData;
        }

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        // 更新UI
        this.updateIcon(this.itemData?.res.toString() || '', this.itemData?.document || '');
        this.updateStyle();
        this.updateNum(this.num);
        this.updateDetails();
    }

    onClickDetailsBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIopenDetailTip, { itemid: this.itemData.id });
    }

    private updateIcon(res: string, document: string): void {
        if (this.icon) {
            const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
                res,
                document,
            );
            if (spriteFrame) {
                this.icon.spriteFrame = spriteFrame;
            }
        }
    }

    private updateStyle(): void {
        for (let i = UICommonItemStyle.Default; i <= UICommonItemStyle.Max; i++) {
            const numNode = this.getChildByUrl(`num${i}`);
            if (numNode) {
                numNode.active = i === this.style;
            }
        }
    }

    private isHasDetails(cate: number): boolean {
        if (cate === ItemCate.Generator) {
            return true;
        }
        if (cate === ItemCate.Shears) {
            return true;
        }
        if (cate === ItemCate.UniversalGem) {
            return true;
        }
        if (cate === ItemCate.Sand) {
            return true;
        }
        return false;
    }

    private updateDetails(): void {
        if (this.itemData) {
            const hasDetails = this.isHasDetails(this.itemData.cate);
            this.detailsBtn.active = hasDetails;
        }
    }

    private updateNum(num: number): void {
        const numNode = this.getChildByUrl(`num${this.style}`);
        if (numNode) {
            UIUtil.setLabelString(numNode, UILabelText.formatQuantity(num));
        }
    }
}
