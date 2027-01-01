import HttpManager from '../../../FrameWork/manager/HttpManager';
import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, NetRequestCode, UIControllerName, SoundID, UIName, UIEventName, Items } from '../../Constant';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { dailyshowResponse, dailyresult, ItemUseResponse, ErrorResponse } from '../../types';

export default class UIChallengeUICtrl extends UIComponent {
    private player = PlayerManager.getInstance();

    private showData!: dailyshowResponse;
    challangeTime!: number;
    countDownChallangeLabel!: cc.Label;
    difftime!: number;
    challangeDiffDays!: number;
    passnum!: number;
    private FormData = '';
    reward = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    async initData(data?: string) {
        this.FormData = data || '';
        const globalData = JsonManager.getInstance().getGlobalData();
        this.showData = this.player.getDailyshow();
        this.AddButtonListener('top/backBtn', this.onCloseClick, this);
        this.AddButtonListener('useBtn', this.onStartClick, this);
        this.AddButtonListener('top/tipBtn', this.onRuleClick, this);
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        console.warn('realSize.height <= designHeight', realSize.height, designHeight);
        if (realSize.height <= designHeight) {
            this.getChildByUrl('useBtn').active = false;
            this.getChildByUrl('useBtn').setPosition(cc.v2(0, -500));
        }

        //this.AddButtonListener("Btn", this.onCloseClick, this);
        const passNum = this.player.pass_stage + 1 - this.showData['start_stage'];
        this.passnum = passNum > 7 ? 7 : passNum < 0 ? 0 : passNum;
        this.getChildByUrl('bg/mu/num').getComponent(cc.Label).string = globalData[0]['coins'].toString();
        this.getChildByUrl(`main`).children.forEach(element => {
            element.on('click', this.onclickTips, this);
        });
        const _node2 = this.getChildByUrl(`bg`);
        const prefab2 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_chuanlizi',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab2) return;
        const view2 = cc.instantiate(prefab2);
        view2.parent = _node2;
        //this.getChildByUrl(`main/${this.passnum}/tips`).active = true;

        if (data && data === 'fromMain') {
            const _node = this.getChildByUrl(`main/${this.passnum}/item`);
            const prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                'Art/prefab/FX_tiaotai_1',
                cc.Prefab,
            )) as cc.Prefab;
            if (!prefab) return;
            const view = cc.instantiate(prefab);

            // 加载头像图片（如果不是 Web 游戏）
            if (!SDKAdapter.getInstance().isWebGame()) {
                const tex = LoadRemoteManager.getInstance().loadImage(
                    util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
                );
                if (tex) {
                    const img = view.getChildByName('me').getChildByName('img').addComponent(cc.Sprite);
                    const spriteFrame = new cc.SpriteFrame(tex);
                    img.spriteFrame = spriteFrame;
                    img.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                    img.node.width = 158;
                    img.node.height = 158;
                }
            }

            view.parent = _node;
            if (this.showData['reward_tag'] === 1) {
                this.getChildByUrl('useBtn').active = false;
                this.HTTPreward();
            }
            this.scheduleOnce(() => {
                this.getChildByUrl('useBtn').active = true;
            }, 2);
        } else {
            this.HTTPcountDownChallenge();
        }
        this.challengeShow();
    }
    HTTPreward() {
        HttpManager.Instance.request<dailyresult, ItemUseResponse>(
            { msgId: NetRequestCode.dailyresult, param: { 'id': 0 } },
            this.successDailyresult.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
    }

    successDailyresult(data: dailyresult) {
        this.reward = 1;
        this.HTTPcountDownChallenge();
        this.scheduleOnce(() => {
            this.emitUI(UIControllerName.UIController_uiChallengeReward, data);
        }, 1.5);
    }
    onclickTips(node: { node: cc.Node }) {
        this.getChildByUrl(`main`).children.forEach(element => {
            element.getChildByName('tips').active = false;
        });
        node['node'].getChildByName('tips').active = true;
        cc.tween(node['node'].getChildByName('tips'))
            .to(0.1, { scale: 0.1 })
            .to(0.1, { scale: 1.1 })
            .to(0.2, { scale: 1 })
            .start();
        this.scheduleOnce(() => {
            node['node'].getChildByName('tips').active = false;
        }, 2);
    }

    challengeShow() {
        this.showData = this.player.getDailyshow();
        this.getChildByUrl('top/LevelLabel').getComponent(cc.Label).string = `${this.passnum}/7`;
        this.getChildByUrl('top/pvpLabel').getComponent(cc.Label).string = `${this.showData['members'] + 1}/100`;
        const tomorrowZeroTimestamp = new Date(new Date().setDate(new Date().getDate() + 1)).setHours(0, 0, 0, 0);
        this.challangeTime = tomorrowZeroTimestamp / 1000;
        this.countDownChallangeLabel = this.getChildByUrl('top/countDown').getComponent(cc.Label);
        const serverTime = PlayerManager.getInstance().getServerTime();
        this.difftime = PlayerManager.getInstance().getDiffTime();
        this.challangeDiffDays = this.challangeTime - serverTime - 1;
        if (typeof this.challangeDiffDays === 'number' && this.challangeDiffDays > 0) {
            this.unschedule(this.countdownChallenge);
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.challangeDiffDays);
            this.schedule(this.countdownChallenge, 1);
        } else {
            this.scheduleOnce(() => {
                this.HTTPcountDownChallenge();
            }, 1);
        }
    }

    private countdownChallenge() {
        if (typeof this.challangeDiffDays === 'number' && this.challangeDiffDays > 0) {
            const currentTime = Math.ceil(Date.now() / 1000 + this.difftime);
            this.challangeDiffDays = this.challangeTime - currentTime;
            this.countDownChallangeLabel.string = util.timestampToDateTime(this.challangeDiffDays);
        } else {
            this.unschedule(this.countdownChallenge);
            this.HTTPcountDownChallenge();
        }
    }

    HTTPcountDownChallenge() {
        HttpManager.Instance.request<dailyshowResponse, ItemUseResponse>(
            { msgId: NetRequestCode.dailyshow, param: { 'id': 0 } },
            this.successCountdownChallenge.bind(this),
            this._onMapPlayRewardFailed.bind(this),
        );
    }

    async successCountdownChallenge(data: dailyshowResponse) {
        PlayerManager.getInstance().setReset_time(data['reset_time']);
        PlayerManager.getInstance().setDailyshow(data);
        if (this.reward === 1) {
            return;
        }
        this.challengeShow();
        const _node = this.getChildByUrl(`main/${this.passnum - 1}/item`);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tiaotai_1',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;
        const view = cc.instantiate(prefab);
        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = view.getChildByName('me').getChildByName('img').addComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                img.node.width = 158;
                img.node.height = 158;
            }
        }
        view.parent = _node;
        view.getComponent(cc.Animation).play();
        if (this.showData['reward_tag'] === 1) {
            this.getChildByUrl('useBtn').active = false;
            this.HTTPreward();
        } else {
            this.scheduleOnce(() => {
                this.getChildByUrl('useBtn').active = true;
            }, 1.5);
        }
    }

    _onMapPlayRewardFailed(res: ErrorResponse) {
        util.Log('MapPlayRewardFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    onRuleClick() {
        this.emitUI(UIControllerName.UIController_uiChallageRule, '');
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.FormData === 'fromMain') {
            UIManager.Instance.DestroyUIView(UIName.UIChallenge);
        } else {
            this.emitUI(UIEventName.UIWin_nextMap);
            UIManager.Instance.DestroyUIView(UIName.UIChallenge);
        }
    }

    onStartClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        if (this.FormData === 'fromMain') {
            if (GameManager.getInstance().maxMapID <= PlayerManager.getInstance().pass_stage) {
                this.emitUI(UIControllerName.UIController_uiCommon, {
                    type: 1,
                    texts: ['全部通关', '敬请期待后续关卡更新'],
                });
                UIManager.Instance.DestroyUIView(UIName.UIChallenge);
                return;
            }
            const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
            const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
            const curTime = PlayerManager.getInstance().getServerTime();
            if (power <= 0 && curTime >= powerTime) {
                this.emitUI(UIControllerName.UIController_UITipPower);
                UIManager.Instance.DestroyUIView(UIName.UIChallenge);
                return;
            }
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 0 });
            UIManager.Instance.DestroyUIView(UIName.UIChallenge);
        } else {
            this.emitUI(UIEventName.UIWin_nextMap);
            UIManager.Instance.DestroyUIView(UIName.UIChallenge);
        }
    }
}
