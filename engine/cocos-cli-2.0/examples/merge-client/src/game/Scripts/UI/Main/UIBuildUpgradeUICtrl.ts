import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import {
    ServiceName,
    Items,
    MainBuildEditType,
    MainTaskType,
    ModelName,
    SoundID,
    TipText,
} from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIControllerName, UIEventName } from '../../Config/UIEventName';
import type MapDataModel from '../../DataModel/MapDataModel';
import DataManager from '../../Manager/DataManager';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import MainBuildAccess from '../../Main/MainBuildAccess';

export default class UIBuildUpgradeUICtrl extends UIPop {
    gitemid = 0;
    needCount = 0;

    onLoad() {
        super.onLoad();
        this.init(UIName.UIBuildUpgrade);

        this.AddButtonListener('bg/btn_close', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/useBtn', this.useBtnEvent, this);
        this.AddButtonListener('bg/useBtn/btn_gray', this.btn_grayEvent, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    btn_grayEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UICommonActionTip, {
            text: TipText.mainTaskCoinGetByOrder,
            confirmText: '去完成',
            confirmCallBack: UIEventName.gotoGame,
            cancelText: '取消',
        });
    }

    initData(data: { gitemid: number }) {
        this.gitemid = data.gitemid;
        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(data.gitemid);
        if (!build) return;
        const jsonData1 = ServiceLocator.get<IJsonService>(ServiceName.Json).getBuildingById(build.id);
        if (!jsonData1) {
            return;
        }

        const jsonData2 = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level + 1,
        );
        if (!jsonData2) {
            return;
        }

        const jsonData3 = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbBuildingLevelByBuildId(
            build.id,
            build.level + 0,
        );
        if (jsonData3) {
            this.getChildByUrl('bg/1/lv/lv/num').getComponent(cc.Label).string = `${build.level}级`;
            this.getChildByUrl('bg/1/score/score/num').getComponent(cc.Label).string = `${jsonData3.prosperity}`;
        } else {
            this.getChildByUrl('bg/1/lv/lv/num').getComponent(cc.Label).string = `${build.level}级`;
            this.getChildByUrl('bg/1/score/score/num').getComponent(cc.Label).string = `${jsonData1.prosperity}`;
        }

        this.getChildByUrl('bg/2/lv/lv/num').getComponent(cc.Label).string = `${build.level + 1}级`;
        this.getChildByUrl('bg/2/score/score/num').getComponent(cc.Label).string = `${jsonData2.prosperity}`;
        const sprite2 = this.getChildByUrl('bg/build').getComponent(cc.Sprite);
        const sp2 = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getOverviewSpriteFrameByName(
            `${jsonData2.itemid}`,
        );
        if (!sp2) return;
        sprite2.spriteFrame = sp2;

        const num = jsonData2.coin[0].num;
        const taskID = MainBuildAccess.getCurrentLinearTaskIdForBuildAction({
            buildingID: build.id,
            x: build.x,
            y: build.y,
            categories: [MainTaskType.UpgradeBuild, MainTaskType.HaveBuild],
            level: build.level,
        });
        const change = taskID ? 0 : PlayerManager.getInstance().getItemNum(Items.Change);
        const diff = Math.max(num - change, 0);
        const coinNode = this.getChildByUrl('bg/useBtn/coin');
        const changeNode = this.getChildByUrl('bg/useBtn/change');
        coinNode.active = true;
        changeNode.active = true;
        if (num === diff) {
            coinNode.setPosition(cc.v2(0, -80));
            changeNode.active = false;
        } else if (0 === diff) {
            changeNode.setPosition(cc.v2(0, -80));
            coinNode.active = false;
        }
        this.getChildByUrl('bg/useBtn/coin/num').getComponent(cc.Label).string = `${diff}`;
        this.getChildByUrl('bg/useBtn/change/num').getComponent(cc.Label).string = `${num - diff}`;

        this.needCount = diff;

        const playerCoin = PlayerManager.getInstance().getItemNum(Items.Coin);
        this.getChildByUrl('bg/useBtn/btn_gray').active = this.needCount > playerCoin;
    }

    useBtnEvent(): boolean {
        if (this.isClosing) {
            return false;
        }

        SoundManager.Instance.PlaySound(SoundID.point);

        const mapModel = DataManager.getInstance().getModel(ModelName.MapData) as MapDataModel;
        const build = mapModel.getBuildDataByUid(this.gitemid);
        if (!MainBuildAccess.canEditBuildOperation({ mapModel, action: MainBuildEditType.Upgrade, buildData: build })) {
            MainBuildAccess.showBuildEditLockedTip();
            return false;
        }

        const playerCoin = PlayerManager.getInstance().getItemNum(Items.Coin);
        if (this.needCount > playerCoin) {
            this.emitUI(UIControllerName.UIController_UICommonActionTip, {
                text: TipText.mainTaskCoinGetByOrder,
                confirmText: '去完成',
                confirmCallBack: UIEventName.gotoGame,
                cancelText: '取消',
            });
            return false;
        }

        const useButton = this.getChildByUrl('bg/useBtn').getComponent(cc.Button);
        if (useButton) {
            useButton.interactable = false;
        }
        const taskID = build
            ? MainBuildAccess.getCurrentLinearTaskIdForBuildAction({
                  buildingID: build.id,
                  x: build.x,
                  y: build.y,
                  categories: [MainTaskType.UpgradeBuild, MainTaskType.HaveBuild],
                  level: build.level,
              })
            : 0;
        mapModel.netBuildUpgrade(this.gitemid, taskID || undefined);

        UIManager.Instance.DestroyUIView(UIName.UIBuildInfo);
        this.closeSelf();
        return true;
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.MainTaskGuide_Cancel);
        UIManager.Instance.DestroyUIView(UIName.UIBuildInfo);
        this.closeSelf();
    }
}
