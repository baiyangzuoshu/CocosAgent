import { quietLog } from "../../platform/log";
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { GameState, NetRequestCode, SoundID, StageType, UIControllerName, UIEventName, UIName } from '../Constant';
import { ConfigCar_Area, type IConfigCar_Area } from '../etc/config/ConfigCar_Area';
import { ConfigCar_Collection, type IConfigCar_Collection } from '../etc/config/ConfigCar_Collection';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import type { VipData } from '../types';
import UIGameRankUICtrl from './UIGameRankUICtrl';
import UISignUICtrl from './UISignUICtrl';

export default class UIWinUICtrl extends UIComponent {
    private itemInfo!: cc.Node;
    private skillinfo!: cc.Node;

    onLoad() {
        SoundManager.Instance.PlaySound(SoundID.win);
        this.emitUI(UIEventName.UIGame_playBanyunwin);

        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.initUI();

        this.registerTouchEvent();

        this.AddButtonListener('battleBtn', this.onBattleBtnClick, this);
        this.AddButtonListener('mainBtn', this.onBtnClick, this);
        this.AddButtonListener('normal/13', this.onIconBtnClick, this);
        this.AddButtonListener('day/13', this.onSkillBtnClick, this);

        GameManager.Instance.state = GameState.Win;

        LoginRequest.requestStart(
            { msgId: NetRequestCode.VipInfo, token: LoginRequest.token, param: {} },
            this._onVipSuccess.bind(this),
            this._onVipFailed.bind(this),
        );
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }
    _onVipFailed() {
        util.Log('_onVipFailed');
    }

    _onVipSuccess(res: unknown) {
        util.Log(res);

        const responseData: VipData = res as VipData;

        PlayerManager.Instance.resetVip(responseData);

        if (PlayerManager.Instance.vip.remain_time > HttpRequest.time) {
            const diff = PlayerManager.Instance.vip.remain_time - HttpRequest.time;
            const day = Math.floor(diff / (3600 * 24));
            const hours = Math.floor((diff - 3600 * 24 * day) / 3600);

            quietLog('月卡剩余时间:', day, hours);
        }
    }

    async initUI() {
        this.getChildByUrl('battleBtn').active = true;
        this.getChildByUrl('mainBtn').active = false;

        this.itemInfo = this.getChildByUrl('info');
        this.itemInfo.active = false;
        this.skillinfo = this.getChildByUrl('skillinfo');
        this.skillinfo.active = false;

        const stage = PlayerManager.Instance.max_stage;
        let configStage = stage;
        if (configStage > 10000) {
            configStage = 9001 + ((configStage - 10001) % 1000);
        }

        const jsonData: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(`${configStage}`)) as IConfigCar_Map;

        const getNode = this.getChildByUrl('get/num');
        getNode.getComponent(cc.Label).string = `${GameManager.Instance.curGold}`;

        if (GameManager.Instance.type === StageType.Day) {
            this.getChildByUrl('normal').active = false;
            const day = this.getChildByUrl('day');
            day.active = true;

            day.getChildByName('13').getChildByName(`skill${PlayerManager.Instance.sign_game}`).active = true;

            const timeNode = this.getChildByUrl('day/tip/time');
            timeNode.getComponent(cc.Label).string = `${Math.floor(GameManager.Instance.time)}`;
        } else {
            if (stage > 10000) {
                this.getChildByUrl('normal/1').active = false;
                this.getChildByUrl('normal/13').active = false;

                const normal2 = this.getChildByUrl('normal/2');
                const normalTip = this.getChildByUrl('normal/tip');
                const get = this.getChildByUrl('get');
                normal2.setPosition(cc.v3(normal2.position.x, 50, normal2.position.z));
                normalTip.setPosition(cc.v3(normalTip.position.x, 50, normalTip.position.z));
                get.setPosition(cc.v3(get.position.x, -50, get.position.z));
            }

            const timeNode = this.getChildByUrl('normal/tip/time');
            const name = this.getChildByUrl('normal/tip/name');
            name.getComponent(cc.Label).string = '';
            timeNode.getComponent(cc.Label).string = `${Math.floor(GameManager.Instance.time)}`;
            //
            const iconNode = this.getChildByUrl('normal/13/icon');
            const iconSprite = iconNode.getComponent(cc.Sprite);
            const star = this.getChildByUrl('normal/13/star');
            const star2000 = this.getChildByUrl('normal/13/star2000');
            const star3000 = this.getChildByUrl('normal/13/star3000');
            const star4000 = this.getChildByUrl('normal/13/star4000');
            const star5000 = this.getChildByUrl('normal/13/star5000');
            const star6000 = this.getChildByUrl('normal/13/star6000');
            const star7000 = this.getChildByUrl('normal/13/star7000');
            const star8000 = this.getChildByUrl('normal/13/star8000');
            const star9000 = this.getChildByUrl('normal/13/star9000');
            star.active = stage <= 2000;
            star2000.active = stage > 2000 && stage <= 3000;
            star3000.active = stage > 3000 && stage <= 4000;
            star4000.active = stage > 4000 && stage <= 5000;
            star5000.active = stage > 5000 && stage <= 6000;
            star6000.active = stage > 6000 && stage <= 7000;
            star7000.active = stage > 7000 && stage <= 8000;
            star8000.active = stage > 8000 && stage <= 9000;
            star9000.active = stage > 9000 && stage <= 10000;

            iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(`veg_${jsonData['icon']}`) as cc.SpriteFrame;

            for (let i = 1; i <= 5; i++) {
                star.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star2000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star3000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star4000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star5000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star6000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star7000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star8000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star9000.getChildByName(`star${i}`).getChildByName('star2').active = false;
                star.getChildByName(`star${i}`).getChildByName('star3').active = false;
            }

            for (let i = 1; i <= jsonData['level']; i++) {
                star.getChildByName(`star${i}`).getChildByName('star3').active = jsonData['star'] === 2;
            }

            for (let i = 1; i <= jsonData['level']; i++) {
                star.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 1;
            }

            for (let i = 1; i <= jsonData['level']; i++) {
                star2000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 3;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star3000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 4;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star4000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 5;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star5000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 6;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star6000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 7;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star7000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 8;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star8000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 9;
            }
            for (let i = 1; i <= jsonData['level']; i++) {
                star9000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 10;
            }
        }
    }

    onBtnClick() {
        GameControl.Instance.reset();
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIGame);
        UIManager.Instance.DestroyUIView(UIName.UIWin);

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    async onBattleBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (GameManager.Instance.type === StageType.Day) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.SignInfo, token: LoginRequest.token, param: {} },
                this._onSignSuccess.bind(this),
                this._onSignFailed.bind(this),
            );
        } else {
            UIManager.Instance.DestroyUIView(UIName.UIWin);

            const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameRank);
            if (!view) return;
            view.addComponent(UIGameRankUICtrl);
        }
    }

    _onSignSuccess(res: unknown) {
        GameManager.Instance.signAction = true;

        UIManager.Instance.DestroyUIView(UIName.UIGame);
        this.emitUI(UIControllerName.UIController_uiMain);

        cc.tween(this.node)
            .delay(0.5)
            .call(async () => {
                const view = await UIManager.Instance.IE_ShowUIView(UIName.UISign);
                if (!view) return;
                const ts = view.addComponent(UISignUICtrl);
                ts.initData(res);

                UIManager.Instance.DestroyUIView(UIName.UIWin);
            })
            .start();
    }

    _onSignFailed(err: unknown) {
        util.Log('_onSignFailed', err);
    }

    async onIconBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.itemInfo.active = true;
        const jsonData2: IConfigCar_Map = (await ConfigCar_Map.getConfigByID(
            `${PlayerManager.Instance.getMapID() - 1}`,
        )) as IConfigCar_Map;
        const v1: IConfigCar_Collection = (await ConfigCar_Collection.getConfigByID(
            `${jsonData2.icon}`,
        )) as IConfigCar_Collection;

        const iconSprite = this.itemInfo.getChildByName('10').getChildByName('sp').getComponent(cc.Sprite);

        iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(v1['pic'] as string) as cc.SpriteFrame;

        const iconName = this.itemInfo.getChildByName('normal').getChildByName('name').getComponent(cc.Label);
        iconName.string = v1['name'] as string;

        const jsonData = (await ConfigCar_Area.getConfigByID(`${v1['area']}`)) as IConfigCar_Area;

        const area = this.itemInfo.getChildByName('normal').getChildByName('area').getComponent(cc.Label);
        area.string = `${jsonData['name']}地区特产`;

        const info = this.itemInfo.getChildByName('normal').getChildByName('tip').getComponent(cc.Label);
        info.string = v1['recommendation'];

        const lock = this.itemInfo.getChildByName('lock').getChildByName('num').getComponent(cc.Label);
        lock.string = v1['id'] as string;

        this.itemInfo.getChildByName('normal').active = PlayerManager.Instance.isCollection(Number(v1['id']));
        this.itemInfo.getChildByName('lock').active = !PlayerManager.Instance.isCollection(Number(v1['id']));

        this.itemInfo.getChildByName('10').getChildByName('sp').active = PlayerManager.Instance.isCollection(
            Number(v1['id']),
        );
        this.itemInfo.getChildByName('10').getChildByName('lock').active = !PlayerManager.Instance.isCollection(
            Number(v1['id']),
        );
    }

    onSkillBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.skillinfo.active = true;
        const skill = this.getChildByUrl(`skillinfo/10/skill${PlayerManager.Instance.sign_game}`);
        skill.active = true;
    }

    registerTouchEvent(): void {
        this.itemInfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);

        this.skillinfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent2, this);
    }

    nodeTouchStartEvent(): boolean {
        if (!this.itemInfo) return true;

        this.itemInfo.active = false;
        return true;
    }
    nodeTouchStartEvent2(): boolean {
        if (!this.skillinfo) return true;

        this.skillinfo.active = false;
        return true;
    }

    // update (dt) {}
}
