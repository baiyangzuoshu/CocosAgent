import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, MainBuildEditType, ModelName, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import MainBuildAccess from '../../Main/MainBuildAccess';
import { UIEventName } from '../../Config/UIEventName';

export default class UIBuildDeleteUICtrl extends UIPop {
    gitemid = 0;

    onLoad() {
        super.onLoad();

        this.init(UIName.UIBuildDelete);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/layout/skipBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/layout/useBtn', this.useBtnEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    initData(data: { gitemid: number }) {
        this.gitemid = data.gitemid;
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(data.gitemid);
        if (!build) return;
        const jsonData = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id);
        if (!jsonData) return;

        this.getChildByUrl('bg/tip/name').getComponent(cc.Label).string = jsonData?.name;
        const jsonData3 = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level,
        );
        const sellItems = jsonData.type === 4 && jsonData3 ? jsonData3.sell : jsonData.sell;
        this.getChildByUrl('bg/tip2/num').getComponent(cc.Label).string = `${sellItems[0]?.num ?? 0}`;

        if (jsonData3) {
            const sprite = this.getChildByUrl('bg/build').getComponent(cc.Sprite);
            const sp1 = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getOverviewSpriteFrameByName(
                `${jsonData3.itemid}`,
            );
            if (!sp1) return;
            sprite.spriteFrame = sp1;
        } else {
            const jsonData1 = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id);
            if (!jsonData1) return;
            const sprite = this.getChildByUrl('bg/build').getComponent(cc.Sprite);
            const sp1 = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getOverviewSpriteFrameByName(
                `${jsonData1.itemid}`,
            );
            if (!sp1) return;
            sprite.spriteFrame = sp1;
        }
    }

    useBtnEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(this.gitemid);
        if (!MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Delete, buildData: build })) {
            MainBuildAccess.showBuildEditLockedTip();
            return;
        }

        mapModel.netDeleteBuilding(this.gitemid);

        this.closeSelf();
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    start() {}

    // update (dt) {}
}
