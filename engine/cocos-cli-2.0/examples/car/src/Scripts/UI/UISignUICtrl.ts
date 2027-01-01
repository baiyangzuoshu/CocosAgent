import { quietLog } from "../../platform/log";
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SoundID, StageType, UIControllerName, UIName } from '../Constant';
import { ConfigCar_Shop, type IConfigCar_Shop } from '../etc/config/ConfigCar_Shop';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import { type TPlay } from '../types';
import UISignRewardShowUICtrl from './UISignRewardShowUICtrl';
// 定义每一天的信息
interface DayInfo {
    day: number; // 日期，如 1, 2, 3...
    weekDay: number; // 对应的星期，如 "星期日"、"星期一" 等
}

export default class UISignUICtrl extends UIComponent {
    private maxNum = 15;
    private rewardState = 0; // 0 为不能领， 1为未领，2已领取
    private FX_ui_xingxing!: cc.Node;
    private showItem = 2502;
    private signDays: number[] = [];
    private rewardInfo = '';

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.FX_ui_xingxing = this.getChildByUrl('FX_ui_xingxing');
        this.FX_ui_xingxing.active = false;

        this.AddButtonListener('closeBtn', this._onBtnQuit, this);
        this.AddButtonListener('battleBtn', this.battleEvent, this);
        this.AddButtonListener('rewardBtn', this.rewardEvent, this);
        this.AddButtonListener('completeSign', this.completeSignEvent, this);
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }
    completeSignEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIControllerName.UIController_UICommonTip, { text: '今日挑战已完成，请明日再来哦！' });
    }

    _onBtnQuit() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UISign);
    }

    playAction(startWorldPos: cc.Vec2) {
        quietLog('GameManager.Instance.signAction=', GameManager.Instance.signAction);
        if (!GameManager.Instance.signAction) return;

        GameManager.Instance.signAction = false;

        this.FX_ui_xingxing.active = true;
        const nodePos = this.FX_ui_xingxing.convertToNodeSpaceAR(startWorldPos);
        this.FX_ui_xingxing.setPosition(nodePos);

        const rewardBtn = this.getChildByUrl('rewardBtn');

        cc.tween(rewardBtn)
            .delay(1.5)
            .repeat(2, cc.tween().to(0.25, { scale: 1.5 }).to(0.25, { scale: 1.0 }))
            .start();

        this.getChildByUrl('rewardBtn/reward/shaodw').getComponent(cc.Sprite).fillRange =
            1 - (this.signDays.length - 1) / this.maxNum;
        cc.tween(this.FX_ui_xingxing)
            .to(2.0, { position: cc.v3(rewardBtn.position.x, rewardBtn.position.y) }, { easing: 'sineInOut' })
            .call(() => {
                this.FX_ui_xingxing.active = false;
                this.getChildByUrl('rewardBtn/reward/shaodw').getComponent(cc.Sprite).fillRange =
                    1 - (this.signDays.length - 0) / this.maxNum;
            })
            .start();
    }

    async rewardEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (1 === this.rewardState) {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.SignReward, token: LoginRequest.token, param: {} },
                this._onSignRewardSuccess.bind(this),
                this._onSignRewardFailed.bind(this),
            );
        } else {
            const txt = `本月完成${this.maxNum}次，即可领取限时大奖 ${this.rewardInfo}`;
            this.emitUI(UIControllerName.UIController_UICommonTip, { text: txt });
        }
    }

    async _onSignRewardSuccess(res: unknown) {
        const responseData: { show: { id: number }[] } = res as { show: { id: number }[] };
        PlayerManager.Instance.ownPictures.push(responseData['show']['0']['id']);
        this.rewardState = 2;

        this.getChildByUrl('rewardBtn/FX_ui_tiaozhan').active = 1 === this.rewardState;
        this.getChildByUrl('shouzhi').active = 1 === this.rewardState;

        const data = (await ConfigCar_Shop.getConfigByID(`${responseData['show']['0']['id']}`)) as IConfigCar_Shop;
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISignRewardShow);
        if (!view) return;
        const ts = view.addComponent(UISignRewardShowUICtrl);
        ts.initData(data);
    }

    _onSignRewardFailed(err: unknown) {
        util.Log('_onSignRewardFailed', err);
    }

    battleEvent() {
        SoundManager.Instance.PlaySound(SoundID.point);
        LoginRequest.requestStart(
            { msgId: NetRequestCode.SignPlay, token: LoginRequest.token, param: {} },
            this._onSignPlaySuccess.bind(this),
            this._onSignPlayFailed.bind(this),
        );
    }

    _onSignPlaySuccess(res: unknown) {
        const responseData: TPlay = res as TPlay;

        for (const k of responseData['map']) {
            if (k['map'] !== '[]' && k['map'] !== '') {
                GameManager.Instance.netChange = k['change'];
                GameManager.Instance.netOdd = k['odd'];
                GameManager.Instance.netGold = k['gold'];
                GameManager.Instance.netDiff = k['diff'];
                GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));

                GameManager.Instance.dayStageID = k['stage_id'];
            }
        }

        PlayerManager.Instance.sign_game = responseData['current_stage'];
        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];
        quietLog('gameADCount=', GameManager.Instance.gameADCount);
        GameManager.Instance.type = StageType.Day;
        PlayerManager.Instance.share_sign = 1;

        UIManager.Instance.DestroyUIView(UIName.UIMain);
        UIManager.Instance.DestroyUIView(UIName.UISign);

        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onSignPlayFailed(err: unknown) {
        util.Log('_onSignPlayFailed', err);
    }

    getMonthDays(currentYear: number, currentMonth: number) {
        const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();

        const calendar: DayInfo[] = [];
        // 遍历当月的每一天
        for (let day = 1; day <= daysInMonth; day++) {
            // 注意：JavaScript 中月份是从 0 开始的，所以传入 month-1
            const date = new Date(currentYear, currentMonth - 1, day);
            const weekDayIndex = date.getDay(); // 0 ~ 6，0表示星期日
            const info: DayInfo = { day, weekDay: weekDayIndex };
            calendar.push(info);
        }

        return calendar;
    }

    async refreshRewardUI() {
        const shaodwNode = this.getChildByUrl('rewardBtn/reward/shaodw');
        const jzNode = this.getChildByUrl('rewardBtn/reward/jz');

        const jsonData = (await ConfigCar_Shop.getConfigByID(`${this.showItem}`)) as IConfigCar_Shop;
        this.rewardInfo = jsonData.name;
        jzNode.getComponent(cc.Sprite).spriteFrame = MapManager.Instance.getSignAtlas(
            `mr_${jsonData['pic']}`,
        ) as cc.SpriteFrame;
        shaodwNode.getComponent(cc.Sprite).spriteFrame = MapManager.Instance.getSignAtlas(
            jsonData['pic'],
        ) as cc.SpriteFrame;
    }

    initData(res: unknown) {
        interface resT {
            show: { day: number }[];
            state: number;
            max_day: number;
            item_id: number;
            time: number;
        }
        const responseData: resT = res as resT;

        this.signDays = [];
        if (responseData['show']) {
            for (const k of responseData['show']) {
                this.signDays.push(k['day']);
            }
        }
        this.rewardState = responseData['state'];
        this.showItem = responseData['item_id'];
        this.maxNum = responseData['max_day'];

        this.refreshRewardUI();
        this.getChildByUrl('rewardBtn/FX_ui_tiaozhan').active = 1 === this.rewardState;

        const szNode = this.getChildByUrl('shouzhi');
        szNode.scale = 0.5;
        szNode.active = 1 === this.rewardState;

        cc.tween(szNode)
            .repeatForever(cc.tween().to(1.0, { scale: 0.8 }).to(1.0, { scale: 0.4 }))
            .start();
        //
        const date = new Date(HttpRequest.time * 1000);
        const currentYear = date.getFullYear();
        const currentMonth = date.getMonth() + 1;
        const currentDay = date.getDate();
        quietLog(currentYear, currentMonth, currentDay);

        let pre_month = currentMonth - 1;
        let pre_year = currentYear;
        let next_month = currentMonth + 1;
        let next_year = currentYear;
        if (pre_month < 1) {
            pre_month = 12;
            pre_year = pre_year - 1;
        }

        if (next_month > 12) {
            next_month = 1;
            next_year = next_year + 1;
        }

        this.getChildByUrl('month').getComponent(cc.Label).string = `${currentMonth}月`;
        this.getChildByUrl('rewardBtn/barNum').getComponent(cc.Label).string = `${this.signDays.length}/${this.maxNum}`;

        this.getChildByUrl('rewardBtn/reward/shaodw').getComponent(cc.Sprite).fillRange =
            1 - this.signDays.length / this.maxNum;

        this.getChildByUrl('completeSign').active = this.signDays.indexOf(currentDay) >= 0;
        // 利用 new Date(year, month, 0) 获取当月的最后一天，从而得到天数
        const pre_calendar: DayInfo[] = this.getMonthDays(pre_year, pre_month);
        const cur_calendar: DayInfo[] = this.getMonthDays(currentYear, currentMonth);
        const next_calendar: DayInfo[] = this.getMonthDays(next_year, next_month);

        const startWeek = cur_calendar[0].weekDay + 1;

        for (let i = 1; i < startWeek; i++) {
            const dayNode = this.getChildByUrl(`day/day1/${i}`);
            dayNode.getChildByName('bg').active = false;

            dayNode.getChildByName('num').color = new cc.Color(240, 235, 195, 255);
            dayNode
                .getChildByName('num')
                .getComponent(cc.Label).string = `${pre_calendar[pre_calendar.length - startWeek + i].day}`;
        }

        let next_index = 0;
        let curIndex = 0;
        quietLog('currentDay=', currentDay, this.signDays, cur_calendar);
        for (let i = startWeek; i < 8; i++) {
            const dayNode = this.getChildByUrl(`day/day1/${i}`);
            dayNode.getChildByName('num').getComponent(cc.Label).string = `${cur_calendar[curIndex].day}`;

            dayNode.getChildByName('bg2').active = currentDay === cur_calendar[curIndex].day;
            dayNode.getChildByName('bg3').active =
                currentDay < cur_calendar[curIndex].day || this.signDays.indexOf(cur_calendar[curIndex].day) >= 0;
            dayNode.getChildByName('finsh').active = this.signDays.indexOf(cur_calendar[curIndex].day) >= 0;

            if (currentDay === cur_calendar[curIndex].day && this.signDays.indexOf(currentDay) >= 0) {
                this.playAction(dayNode.convertToWorldSpaceAR(cc.v2(0, 0)));
            }

            curIndex++;
        }

        let high = 0;
        for (let i = 2; i < 7; i++) {
            if (curIndex >= cur_calendar.length) {
                high += 40;
            }

            for (let j = 1; j < 8; j++) {
                const dayNode = this.getChildByUrl(`day/day${i}/${j}`);
                if (curIndex >= cur_calendar.length) {
                    dayNode.getChildByName('num').color = new cc.Color(240, 235, 195, 255);
                    dayNode.getChildByName('num').getComponent(cc.Label).string = `${next_calendar[next_index].day}`;
                    next_index++;

                    dayNode.active = false;
                } else {
                    dayNode.getChildByName('num').getComponent(cc.Label).string = `${cur_calendar[curIndex].day}`;
                    dayNode.getChildByName('finsh').active = this.signDays.indexOf(cur_calendar[curIndex].day) >= 0;
                    dayNode.getChildByName('bg2').active = currentDay === cur_calendar[curIndex].day;
                    dayNode.getChildByName('bg3').active =
                        currentDay < cur_calendar[curIndex].day ||
                        this.signDays.indexOf(cur_calendar[curIndex].day) >= 0;

                    if (currentDay === cur_calendar[curIndex].day && this.signDays.indexOf(currentDay) >= 0) {
                        this.playAction(dayNode.convertToWorldSpaceAR(cc.v2(0, 0)));
                    }
                }

                curIndex++;
            }
        }

        quietLog('high=', high);

        this.getChildByUrl('day').setPosition(cc.v2(55, 35 - high));
    }

    // update (dt) {}
}
