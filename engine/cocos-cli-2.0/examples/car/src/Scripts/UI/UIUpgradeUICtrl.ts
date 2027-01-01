import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { BundleName, SDKState, ShareType, SoundID, TableName, UIControllerName, UIName } from '../Constant';
import type { IConfigCar_Level } from '../etc/config/ConfigCar_Level';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SDKAdapter from '../SDKAdapter';
import UIGameRankUICtrl from './UIGameRankUICtrl';

export default class UIUpgradeUICtrl extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/shareBtn', this.onshareBtnClick, this);
        this.AddButtonListener('bg/battleBtn', this.onBattleBtnClick, this);
        if (SDKAdapter.getInstance().isAppHarmonyGame()) {
            this.getChildByUrl('bg/shareBtn').active = false;
        }
    }

    protected adaptPC() {
        this.node.scale = 1.0;
        this.getChildByUrl('bg/shareBtn').active = false;
        this.getChildByUrl('bg/battleBtn').setPosition(cc.v3(0, -266));
    }

    onshareBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        util.Log('onshareBtnClick');
        GameManager.Instance.sdkState = SDKState.Share;
        GameManager.Instance.report.shareOpen++;
        SDKAdapter.getInstance().HLDDZ_shareMessage(ShareType.Title, false, (data: number) => {
            GameManager.Instance.sdkState = SDKState.None;
            SoundManager.Instance.ResumeMusic();
            util.Log(data);
            if (0 === data) {
                this.emitUI(UIControllerName.UIController_UIShareTip);
            } else {
                GameManager.Instance.report.shareCount++;
            }
        });
    }

    async onBattleBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameRank);
        if (!view) return;
        view.addComponent(UIGameRankUICtrl);

        UIManager.Instance.DestroyUIView(UIName.UIUpgrade);
    }

    async init() {
        const goldLab = this.getChildByUrl('bg/tip1/num');
        const nameLab = this.getChildByUrl('bg/tip2/num');
        const nameLab3 = this.getChildByUrl('bg/tip3/num');

        this.getChildByUrl('bg/tip2').active = PlayerManager.Instance.getMapID() <= 1000;
        this.getChildByUrl('bg/tip3').active = PlayerManager.Instance.getMapID() > 1000;

        goldLab.getComponent(cc.Label).string = `${PlayerManager.Instance.getMapID() - 1}关`;

        const maps: IConfigCar_Level[] = [];
        const jsonData2 = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_level,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData2.json) {
            maps.push(jsonData2.json[key]);
        }

        maps.sort((a, b) => {
            return Number(a.id) - Number(b.id);
        });

        for (const k of maps) {
            const rank = k.map.split(',');
            if (PlayerManager.Instance.getMapID() - 1 === Number(rank[0])) {
                nameLab.getComponent(cc.Label).string = k.name;
                nameLab3.getComponent(cc.Label).string = k.name;
            }
        }
    }

    // update (dt) {}
}
