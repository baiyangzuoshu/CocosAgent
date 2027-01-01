import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ServiceName, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import MathUtil from '../../../FrameWork/Utils/mathUtil';
import type { itemsData, orderData } from '../../Config/types';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import UIPop from '../../../FrameWork/ui/UIPop';

type LineOrderInitData = { itemsData?: itemsData[]; orderData?: orderData; status: boolean };

/** 三选一道具弹窗：展示候选道具，记录玩家选择，并把选择结果回传给指定 UI 事件。 */
export default class UILineOrderUICtrl extends UIPop {
    /** 配表：道具（tbItem），包含等级/图集/价格等 */
    private TbItem = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemsData(); //道具表

    onLoad() {
        super.onLoad();
        this.init(UIName.UILineOrder);
        this.AddButtonListener('bg/layout/useBtn', this.onskipBtnClick, this);
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);

        this.AddButtonListener('bg2/layout/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg2/btn_close', this.onuseBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.UILineOrder_ConfirmClosed, this.onConfirmClosed, this);
    }

    /** 初始化三个候选道具图标，并记录外部传入的回调配置。 */
    initData(data: LineOrderInitData) {
        const { status } = data;
        const itemsData = MathUtil.reduceItem((data.orderData?.['show_reward'] || data.itemsData || []).slice(), 'num');
        itemsData.sort((a, b) => a['id'] - b['id']);
        itemsData.forEach((element, i) => {
            if (i === 3) {
                return;
            }
            const document = this.TbItem.get(element['id'])?.document;
            const atlas = this.getItemAtlas(document);
            if (atlas) {
                this.getChildByUrl(`bg/Node/icon${i + 1}/icon`).getComponent(cc.Sprite).spriteFrame =
                    atlas.getSpriteFrame(`${element['id']}`);
                this.getChildByUrl(`bg2/Node/icon${i + 1}/icon`).getComponent(cc.Sprite).spriteFrame =
                    atlas.getSpriteFrame(`${element['id']}`);
            }
            this.getChildByUrl(`bg/Node/icon${i + 1}/num`).getComponent(cc.Label).string = element['num'].toString();
            this.getChildByUrl(`bg2/Node/icon${i + 1}/num`).getComponent(cc.Label).string = element['num'].toString();
        });
        if (status) {
            this.getChildByUrl('bg2').active = true;
            this.getChildByUrl('bg').active = false;
        } else {
            this.getChildByUrl('bg').active = true;
            this.getChildByUrl('bg2').active = false;
        }
    }

    /** 根据道具配置里的 document 字段获取对应图集，缺省使用 synitem1。 */
    private getItemAtlas(document?: string): Pick<cc.SpriteAtlas, 'getSpriteFrame'> | undefined {
        return ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getItemAtlas(document);
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    /** 取消选择并关闭弹窗。 */
    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    /** 关闭确认弹窗后再请求地图信息，触发回主界面的完成建筑表现。 */
    onConfirmClosed() {
        const mapData = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        if (mapData) {
            mapData.netbuildInfoForLineOrderCompletion();
        }
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf(UIEventName.UILineOrder_ConfirmClosed);
    }
}
