import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, SoundID } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import { UIName } from '../../Config/UIName';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';

export type UIChooseTipData = {
    itemId1: number;
    itemId2: number;
    itemId3: number;
    callBack?: string;
    argument?: string;
    type7BoxInfo?: boolean;
};

/** 三选一道具弹窗：展示候选道具，记录玩家选择，并把选择结果回传给指定 UI 事件。 */
export default class UIChooseTipUICtrl extends UIComponent {
    /** 选择完成后需要派发的 UI 事件名。 */
    private callBack!: string;
    /** 回调时透传的位置或业务参数。 */
    private argument!: string;
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表
    /** 当前选中的道具 id，点击确认时随回调发出。 */
    private itemId: number = 0;
    private type7BoxInfo = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.AddButtonListener('bg/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
        this.AddButtonListener('bg/Node/icon1', this.onChosseItem, this);
        this.AddButtonListener('bg/Node/icon2', this.onChosseItem, this);
        this.AddButtonListener('bg/Node/icon3', this.onChosseItem, this);
    }

    /** 初始化三个候选道具图标，并记录外部传入的回调配置。 */
    initData(data: UIChooseTipData) {
        this.type7BoxInfo = data.type7BoxInfo === true;
        const document1 = this.TbItem.get(data.itemId1)?.document;
        const atlas1 = this.getItemAtlas(document1);
        if (atlas1) {
            this.getChildByUrl('bg/Node/icon1/icon').getComponent(cc.Sprite).spriteFrame = atlas1.getSpriteFrame(
                `${data.itemId1}`,
            );
            this.getChildByUrl('bg/Node/icon1/icon').name = `itemIcon_${data.itemId1}`;
        }
        const document2 = this.TbItem.get(data.itemId2)?.document;
        const atlas2 = this.getItemAtlas(document2);
        if (atlas2) {
            this.getChildByUrl('bg/Node/icon2/icon').getComponent(cc.Sprite).spriteFrame = atlas2.getSpriteFrame(
                `${data.itemId2}`,
            );
            this.getChildByUrl('bg/Node/icon2/icon').name = `itemIcon_${data.itemId2}`;
        }
        const document3 = this.TbItem.get(data.itemId3)?.document;
        const atlas3 = this.getItemAtlas(document3);
        if (atlas3) {
            this.getChildByUrl('bg/Node/icon3/icon').getComponent(cc.Sprite).spriteFrame = atlas3.getSpriteFrame(
                `${data.itemId3}`,
            );
            this.getChildByUrl('bg/Node/icon3/icon').name = `itemIcon_${data.itemId3}`;
        }
        if (data.callBack) {
            this.callBack = data.callBack;
        }

        if (data.argument) {
            this.argument = data.argument;
        }
    }

    protected onDestroy(): void {
        if (this.type7BoxInfo) {
            this.emitUI(UIEventName.UIChooseTip_Closed);
        }
        super.onDestroy();
    }

    /** 根据道具配置里的 document 字段获取对应图集，缺省使用 synitem1。 */
    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 点击候选道具：刷新选中框并记录 itemId。 */
    onChosseItem(node: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (node.node) {
            const thisNode = node.node;
            this.getChildByUrl('bg/Node/icon1/txx_pic_iconbg_on').active = false;
            this.getChildByUrl('bg/Node/icon2/txx_pic_iconbg_on').active = false;
            this.getChildByUrl('bg/Node/icon3/txx_pic_iconbg_on').active = false;
            thisNode.getChildByName('txx_pic_iconbg_on').active = true;
            const iconNode = thisNode.children.find(v => v.name.includes('itemIcon_'));
            if (iconNode) {
                this.itemId = Number(iconNode.name.split('_')[1]);
                this.getChildByUrl('bg/layout/useBtn').active = true;
            }
        }
    }

    /** 取消选择并关闭弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIChooseTip);
        });
    }

    /** 确认选择：关闭弹窗后把 itemId 和透传参数发给调用方。 */
    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIChooseTip);
            if (this.callBack) {
                this.emitUI(this.callBack, { pos: this.argument, itemId: this.itemId });
            }
        });
    }
}
