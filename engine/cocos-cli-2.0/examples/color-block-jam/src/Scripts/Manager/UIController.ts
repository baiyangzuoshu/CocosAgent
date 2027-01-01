import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { GameType, GuideType, PowerDiamondID, UIControllerName, UIName } from '../Constant';
import type { dailyresult } from '../types';
import UIChallengeFailMainUICtrl from '../UI/Challenge/UIChallengeFailMainUICtrl';
import UIChallengeFailUICtrl from '../UI/Challenge/UIChallengeFailUICtrl';
import UIChallengeLoadingUICtrl from '../UI/Challenge/UIChallengeLoadingUICtrl';
import UIChallengeRegUICtrl from '../UI/Challenge/UIChallengeRegUICtrl';
import UIChallengeRewardUICtrl from '../UI/Challenge/UIChallengeRewardUICtrl';
import UIChallengeRuleUICtrl from '../UI/Challenge/UIChallengeRuleUICtrl';
import UIChallengeUICtrl from '../UI/Challenge/UIChallengeUICtrl';
import UICommonSkinUICtrl from '../UI/Common/UICommonSkinUICtrl';
import UICommonTipUICtrl from '../UI/Common/UICommonTipUICtrl';
import UICommonUICtrl from '../UI/Common/UICommonUICtrl';
import UIDataExceptionUICtrl from '../UI/Common/UIDataExceptionUICtrl';
import UINetMaskCtrl from '../UI/Common/UINetMaskCtrl';
import UIBagTipUICtrl from '../UI/Game/UIBagTipUICtrl';
import UIFailUICtrl from '../UI/Game/UIFailUICtrl';
import UIGameAmazingTipUICtrl from '../UI/Game/UIGameAmazingTipUICtrl';
import UIGameBagBuyUICtrl from '../UI/Game/UIGameBagBuyUICtrl';
import UIGameBagSelectUICtrl from '../UI/Game/UIGameBagSelectUICtrl';
import UIGameBlockUnlockUICtrl from '../UI/Game/UIGameBlockUnlockUICtrl';
import UIGameFailTipUICtrl from '../UI/Game/UIGameFailTipUICtrl';
import UIGameUnlockUICtrl from '../UI/Game/UIGameUnlockUICtrl';
import UIJIZHIUnlockUICtrl from '../UI/Game/UIJIZHIUnlockUICtrl';
import UIRestartUICtrl from '../UI/Game/UIRestartUICtrl';
import UIWinUICtrl from '../UI/Game/UIWinUICtrl';
import UIBackUICtrl from '../UI/Main/UIBackUICtrl';
import UIBoxInfoUICtrl from '../UI/Main/UIBoxInfoUICtrl';
import UICakeUICtrl from '../UI/Main/UICakeUICtrl';
import UICakeRewardUICtrl from '../UI/Main/UICakeRewardUICtrl';
import UIFirstUICtrl from '../UI/Main/UIFirstUICtrl';
import UIGodMainUICtrl from '../UI/Main/UIGodMainUICtrl';
import UIGodRuleUICtrl from '../UI/Main/UIGodRuleUICtrl';
import UILianShengRuleUICtrl from '../UI/Main/UILianShengRuleUICtrl';
import UINotCoinTipUICtrl from '../UI/Main/UINotCoinTipUICtrl';
import UINoticeUICtrl from '../UI/Main/UINoticeUICtrl';
import UIRankUICtrl from '../UI/Main/UIRankUICtrl';
import UIRewardCommonUICtrl from '../UI/Main/UIRewardCommonUICtrl';
import UIRewardInfoCtrl from '../UI/Main/UIRewardInfoUICtrl';
import UISetUICtrl from '../UI/Main/UISetUICtrl';
import UISwitchUICtrl from '../UI/Main/UISwitchUICtrl';
import UIBattleRuleUICtrl from '../UI/Main/UIBattleRuleUICtrl';
import UIStageBackUICtrl from '../UI/Stage/UIStageBackUICtrl';
import UIStageFailUICtrl from '../UI/Stage/UIStageFailUICtrl';
import UIStageRestartUICtrl from '../UI/Stage/UIStageRestartUICtrl';
import UIStageRuleUICtrl from '../UI/Stage/UIStageRuleUICtrl';
import UICakeInfoUICtrl from '../UI/Stage/UICakeInfoUICtrl';
import UIDiamondBuyUICtrl from '../UI/Pay/UIDiamondBuyUICtrl';
import UIDiamondTipUICtrl from '../UI/Pay/UIDiamondTipUICtrl';
import UIPaySuccessCtrl from '../UI/Pay/UIPaySuccessCtrl';
import UIPayTipUICtrl from '../UI/Pay/UIPayUICtrl';
import UIShareRewardUICtrl from '../UI/Share/UIShareRewardUICtrl';
import UIShareTipUICtrl from '../UI/Share/UIShareTipUICtrl';
import UIShareWinUICtrl from '../UI/Share/UIShareWinUICtrl';
import UIGiftPowerUICtrl from '../UI/Shop/UIGiftPowerUICtrl';
import UIPowerBuyUICtrl from '../UI/Shop/UIPowerBuyUICtrl';
import UIPowerTipUICtrl from '../UI/Shop/UIPowerTipUICtrl';
import UIShopLayerUICtrl from '../UI/Shop/UIShopLayerUICtrl';
import UIShopRewardGoldUICtrl from '../UI/Shop/UIShopRewardGoldUICtrl';
import UIShopUICtrl from '../UI/Shop/UIShopUICtrl';
import UIGameUICtrl from '../UI/UIGameUICtrl';
import UIMainUICtrl from '../UI/UIMainUICtrl';

import PlayerManager from './PlayerManager';
import UIStageWinUICtrl from '../UI/Stage/UIStageWinUICtrl';
import UIStageSkillUICtrl from '../UI/Stage/UIStageSkillUICtrl';
export default class UIController extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        this.addUIEventListener(UIControllerName.UIController_uiMain, this.uiMain, this);
        this.addUIEventListener(UIControllerName.UIController_uiGame, this.uiGame, this);
        this.addUIEventListener(UIControllerName.UIController_uiSet, this.uiSet, this);
        this.addUIEventListener(UIControllerName.UIController_uiWin, this.uiWin, this);
        this.addUIEventListener(UIControllerName.UIController_uiStageWin, this.uiStageWin, this);
        this.addUIEventListener(UIControllerName.UIController_uiBag, this.uiBag, this);
        this.addUIEventListener(UIControllerName.UIController_uiRestart, this.uiRestart, this);
        this.addUIEventListener(UIControllerName.UIController_uiStageRestart, this.uiStageRestart, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonTip, this.uiCommonTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiRank, this.uiRank, this);
        this.addUIEventListener(UIControllerName.UIController_uiShop, this.uiShop, this);
        this.addUIEventListener(UIControllerName.UIController_UIPayTip, this.UIPayTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIPaySuccess, this.UIPaySuccess, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondBuy, this.UIDiamondBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UIDiamondTip, this.UIDiamondTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIRewardInfo, this.UIRewardInfo, this);
        this.addUIEventListener(UIControllerName.UIController_uiShareReward, this.uiShareReward, this);
        this.addUIEventListener(UIControllerName.UIController_uiShareWin, this.uiShareWin, this);
        this.addUIEventListener(UIControllerName.UIController_uiShareTip, this.uiShareTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiFirst, this.uiFirst, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommon, this.uiCommon, this);
        this.addUIEventListener(UIControllerName.UIController_uiPowerTip, this.uiPowerTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiNotCoinTip, this.uiNotCoinTip, this);
        this.addUIEventListener(UIControllerName.UIController_uiShopLayer, this.uiShopLayer, this);
        this.addUIEventListener(UIControllerName.UIController_uiCommonSkin, this.uiCommonSkin, this);
        this.addUIEventListener(UIControllerName.UIController_uiFail, this.uiFail, this);
        this.addUIEventListener(UIControllerName.UIController_uiStageFail, this.uiStageFail, this);
        this.addUIEventListener(UIControllerName.UIController_UIGameBagSelect, this.UIGameBagSelect, this);
        this.addUIEventListener(UIControllerName.UIController_UIGameBagBuy, this.UIGameBagBuy, this);
        this.addUIEventListener(UIControllerName.UIController_UIGameUnlock, this.UIGameUnlock, this);
        this.addUIEventListener(UIControllerName.UIController_UIBoxInfo, this.UIBoxInfo, this); //宝箱弹窗
        this.addUIEventListener(UIControllerName.UIController_UICake, this.UICake, this); //蛋糕弹窗
        this.addUIEventListener(UIControllerName.UIController_UICakeInfo, this.UICakeInfo, this); //蛋糕说明弹窗
        this.addUIEventListener(UIControllerName.UIController_UICakeReward, this.UICakeReward, this); //蛋糕奖励弹窗
        //连胜挑战
        this.addUIEventListener(UIControllerName.UIController_uiChallenge, this.uiChallenge, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallengeReg, this.uiChallengeReg, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallengeFail, this.uiChallengeFail, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallengeLoading, this.uiChallengeLoading, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallengeFailMain, this.uiChallengeFailMain, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallengeReward, this.uiChallengeReward, this);

        this.addUIEventListener(UIControllerName.UIController_uiPowerBuy, this.uiPowerBuy, this);

        this.addUIEventListener(UIControllerName.UIController_uiJIZHIUnlock, this.uiJIZHIUnlock, this);
        this.addUIEventListener(UIControllerName.UIController_uiChallageRule, this.uiChallageRule, this);
        this.addUIEventListener(UIControllerName.UIController_UIGameBlockUnlock, this.UIGameBlockUnlock, this);
        this.addUIEventListener(UIControllerName.UIController_UIShopRewardGold, this.UIShopRewardGold, this);

        this.addUIEventListener(UIControllerName.UIController_UIGameFailTip, this.UIGameFailTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIGameAmazingTip, this.UIGameAmazingTip, this);
        this.addUIEventListener(UIControllerName.UIController_UIGiftPower, this.UIGiftPower, this);
        this.addUIEventListener(UIControllerName.UIController_UITipPower, this.UITipPower, this);

        this.addUIEventListener(UIControllerName.UIController_UILianshengRule, this.UILianshengRule, this);
        this.addUIEventListener(UIControllerName.UIController_UIGodRule, this.UIGodRule, this);
        this.addUIEventListener(UIControllerName.UIController_UIGodMain, this.UIGodMain, this);
        this.addUIEventListener(UIControllerName.UIController_UINotice, this.UINotice, this);
        this.addUIEventListener(UIControllerName.UIController_UIKeyExit, this.UIKeyExit, this);
        this.addUIEventListener(UIControllerName.UIController_UIRewardCommon, this.UIRewardCommon, this);
        this.addUIEventListener(UIControllerName.UIController_UINetMaskShow, this.UINetMaskShow, this);
        this.addUIEventListener(UIControllerName.UIController_UINetMaskHide, this.UINetMaskHide, this);
        this.addUIEventListener(UIControllerName.UIController_UISwitch, this.UISwitch, this);
        this.addUIEventListener(UIControllerName.UIController_UIStageSkill, this.UIStageSkill, this);
        this.addUIEventListener(UIControllerName.UIController_UIStageBack, this.UIStageBack, this);
        this.addUIEventListener(UIControllerName.UIController_UIBattleRule, this.UIBattleRule, this);
        this.addUIEventListener(UIControllerName.UIController_UIStageRule, this.UIStageRule, this);
    }
    async UIRewardCommon(data: { type: number; arr: { id: number; num: number }[] }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRewardCommon);
        if (!view) return;
        view.addComponent(UIRewardCommonUICtrl).initData(data);
    }
    /*
    新增能力：终端安卓返回键。
     适用玩法：终端cocos引擎做的玩法：连连看，华容道。
     对应效果： 参考菜王来对标吧。

    1、如果此时没有弹窗，点击安卓返回键，等价于点击界面左上角返回键。
    2、如果此时有弹窗，点击安卓返回键，等价于关闭弹窗。
    */
    async UIKeyExit() {
        const arr = [
            UIName.UITip,
            UIName.UIRank,
            UIName.UIBoxInfo,
            UIName.UICake,
            UIName.UICakeReward,
            UIName.UIShop,
            UIName.UISet,
            UIName.UIBack,
            UIName.UIRewardInfo,
            UIName.UIRewardCommon,
            UIName.UIShareReward,
            UIName.UIShareWin,
            UIName.UIShareTip,
            UIName.UIFirst,
            UIName.UIPowerTip,
            UIName.UINotCoinTip,
            UIName.UIShopLayer,
            UIName.UIChallenge,
            UIName.UIChallengeFail,
            UIName.UIGameBagSelect,
            UIName.UIGameBagBuy,
            UIName.UIGameUnlock,
            UIName.UIChallengeFailMain,
            UIName.UIChallengeReward,
            UIName.UIpowerBuy,
            UIName.UIGameJIZHIUnlock,
            UIName.UIChallengeRule,
            UIName.UIGameBlockUnlock,
            UIName.UIShopRewardGold,
            UIName.UIGameFailTip,
            UIName.UIGameAmazingTip,
            UIName.UIGiftPower,
            UIName.UILianshengRuleUI,
            UIName.UIGodRule,
            UIName.UIGodMain,
            UIName.UINotice,
            UIName.UIBattleRule,
            UIName.UIStageRule,
        ];
        for (const name of arr) {
            const isView = UIManager.Instance.isUiMapHas(name);
            if (isView) {
                UIManager.Instance.DestroyUIView(name);
                return;
            }
        }

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBack);
        if (!view) return;
        view.addComponent(UIBackUICtrl);
    }

    async UINotice() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UINotice);
        if (!view) return;
        view.addComponent(UINoticeUICtrl);
    }

    UITipPower(data?: string) {
        if (PlayerManager.getInstance().type === GameType.Stage) {
            this.emitUI(UIControllerName.UIController_UICake);
            return;
        }

        if (data !== 'fromMain') {
            if (PlayerManager.getInstance().guideIDs.get(GuideType.FirstPower) === 0) {
                this.emitUI(UIControllerName.UIController_UIGiftPower, { type: 0 });
                return;
            }
            const powerItem = PlayerManager.getInstance().getShopDataItem(10014);
            if (
                PlayerManager.getInstance().guideIDs.get(GuideType.FirstDayPower) === 0 &&
                powerItem &&
                powerItem['count'] >= 5
            ) {
                this.emitUI(UIControllerName.UIController_UIGiftPower, { type: 1 });
                return;
            }

            const powerXSItem = PlayerManager.getInstance().getShopDataItem(10028); //惊喜礼物礼包id
            if (
                powerItem &&
                powerItem['count'] >= powerItem['max'] &&
                powerXSItem &&
                powerXSItem['count'] < powerXSItem['max']
            ) {
                this.emitUI(UIControllerName.UIController_UIGiftPower, { type: -1 });
                return;
            }
        }

        let index = 0;
        for (const id of PowerDiamondID) {
            const shopItem = PlayerManager.getInstance().getShopDataItem(id);
            if (!shopItem || shopItem['count'] >= shopItem['max']) {
                index++;
                continue;
            }
            this.emitUI(UIControllerName.UIController_uiPowerTip, { type: index });
            return;
        }

        this.emitUI(UIControllerName.UIController_uiPowerTip, { type: -1 });
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '当前体力不足！' });
    }

    async UIGiftPower(data: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGiftPower);
        if (!view) return;
        view.addComponent(UIGiftPowerUICtrl).initData(data.type);
    }
    async UIBoxInfo() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBoxInfo);
        if (!view) return;
        view.addComponent(UIBoxInfoUICtrl);
    }
    async UICake() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICake);
        if (!view) return;
        view.addComponent(UICakeUICtrl);
    }
    async UICakeInfo() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICakeInfo);
        if (!view) return;
        view.addComponent(UICakeInfoUICtrl);
    }
    async UICakeReward(data: { add: number; fromData?: string }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICakeReward);
        if (!view) return;
        view.addComponent(UICakeRewardUICtrl).initData(data);
    }
    async UIGameUnlock() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameUnlock);
        if (!view) return;
        view.addComponent(UIGameUnlockUICtrl);
    }
    async UIGameBlockUnlock(data: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameBlockUnlock);
        if (!view) return;
        view.addComponent(UIGameBlockUnlockUICtrl).initData(data);
    }
    async UIGameBagBuy(data: { itemType: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameBagBuy);
        if (!view) return;
        const ts = view.addComponent(UIGameBagBuyUICtrl);
        ts.initData(data);
    }
    async UIGameBagSelect(data: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameBagSelect);
        if (!view) return;
        view.addComponent(UIGameBagSelectUICtrl).initData(data);
    }
    async uiFail(data?: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIFail);
        if (!view) return;
        view.addComponent(UIFailUICtrl).initData(data);
    }

    async uiStageFail(data?: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageFail);
        if (!view) return;
        view.addComponent(UIStageFailUICtrl).initData(data);
    }

    async uiCommon(data: { type: number; texts: string[]; fromData: string }) {
        if ((data.fromData === 'dataCheat' || data.fromData === 'stageOpNetworkError') && UIManager.Instance.GetUIView(UIName.UICommon)) {
            UIManager.Instance.DestroyUIView(UIName.UICommon);
        }
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICommon);
        if (!view) return;
        if (data.fromData === 'dataCheat' || data.fromData === 'stageOpNetworkError') {
            view.zIndex = 9999;
            const controller = view.addComponent(UIDataExceptionUICtrl);
            if (data.fromData === 'stageOpNetworkError') controller.showNetworkError();
            return;
        }
        const ts = view.addComponent(UICommonUICtrl);
        ts.initData(data);
    }

    async uiCommonSkin(data: { type: number; shop_id: number; texts: string[]; callBack?: string }) {
        util.Log(data);
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICommonSkin);
        if (!view) return;
        const ts = view.addComponent(UICommonSkinUICtrl);
        ts.initData(data);
    }

    async uiFirst(data: {
        ranks: {
            avatar: string;
            name: string;
            stage_time: number;
        }[];
        id: number;
    }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIFirst);
        if (!view) return;
        const ts = view.addComponent(UIFirstUICtrl);
        ts.initData(data);
    }

    async uiShareTip() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShareTip);
        if (!view) return;
        view.addComponent(UIShareTipUICtrl);
    }

    async uiShareWin() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShareWin);
        if (!view) return;
        view.addComponent(UIShareWinUICtrl);
    }

    async uiShareReward(data: { add: number; fromData: string }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShareReward);
        if (!view) return;
        const ts = view.addComponent(UIShareRewardUICtrl);
        ts.initData(data);
    }

    async UIRewardInfo() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRewardInfo);
        if (!view) return;
        view.addComponent(UIRewardInfoCtrl);
    }

    async UIPaySuccess(res: unknown) {
        const data: { type: number } = res as { type: number };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIPaySuccess);
        if (!view) return;
        const ts = view.addComponent(UIPaySuccessCtrl);
        ts.initData(data['type']);
    }

    async UIPayTip(res: unknown) {
        const data: { type: number } = res as { type: number };
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIPayTip);
        if (!view) return;
        const ts = view.addComponent(UIPayTipUICtrl);
        ts.initData(data['type']);
    }

    /**
     *
     * @param num 花费的钻石数量
     * @param callBack 回调函数
     * @returns
     */
    async UIDiamondBuy(num?: number) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIDiamondBuy);
        if (!view) return;
        const ts = view.addComponent(UIDiamondBuyUICtrl);
        ts.initData(num);
    }

    async UIDiamondTip() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIDiamondTip);
        if (!view) return;
        view.addComponent(UIDiamondTipUICtrl);
    }

    async uiRank() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRank);
        if (!view) return;
        view.addComponent(UIRankUICtrl);
    }

    async uiShop() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShop);
        if (!view) return;
        view.addComponent(UIShopUICtrl);
    }

    async uiCommonTip(data: { text: string }) {
        util.Log('uiCommonTip', data);

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICommonTip);
        if (!view) return;
        view.zIndex = 9999;
        view.addComponent(UICommonTipUICtrl).initText(data.text);
    }

    async uiRestart() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIRestart);
        if (!view) return;
        view.addComponent(UIRestartUICtrl);
    }

    async uiStageRestart() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageRestart);
        if (!view) return;
        view.addComponent(UIStageRestartUICtrl);
    }

    async uiGame() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGame);
        if (!view) return;
        view.addComponent(UIGameUICtrl);
    }

    async uiSet(data: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISet);
        if (!view) return;
        view.addComponent(UISetUICtrl).initData(data.type);
    }

    async uiMain(data?: { showModeGuide: boolean }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIMain);
        if (!view) return;
        const ctrl = view.addComponent(UIMainUICtrl);
        ctrl.showModeSwitchGuide(data?.showModeGuide === true);
    }

    async uiWin() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIWin);
        if (!view) return;
        view.addComponent(UIWinUICtrl);
    }

    async uiStageWin() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageWin);
        if (!view) return;
        view.addComponent(UIStageWinUICtrl);
    }

    async uiBag(data: { type: number }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBagTip);
        if (!view) return;
        view.addComponent(UIBagTipUICtrl).initData(data.type);
    }

    async uiPowerTip(data: { type: number; fromData: string }) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIPowerTip);
        if (!view) return;
        view.addComponent(UIPowerTipUICtrl).initData(data.type, data.fromData);
    }

    async uiNotCoinTip() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UINotCoinTip);
        if (!view) return;
        view.addComponent(UINotCoinTipUICtrl);
    }

    async uiShopLayer() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShopLayer);
        if (!view) return;
        view.addComponent(UIShopLayerUICtrl);
    }
    async uiChallenge(data?: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallenge);
        if (!view) return;
        view.addComponent(UIChallengeUICtrl).initData(data);
    }
    async uiChallengeReg() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeReg);
        if (!view) return;
        view.addComponent(UIChallengeRegUICtrl);
    }
    async uiChallengeFail() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeFail);
        if (!view) return;
        view.addComponent(UIChallengeFailUICtrl);
    }

    async uiChallengeLoading() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeLoading);
        if (!view) return;
        view.addComponent(UIChallengeLoadingUICtrl);
    }

    async uiChallengeFailMain() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeFailMain);
        if (!view) return;
        view.addComponent(UIChallengeFailMainUICtrl);
    }

    async uiChallengeReward(data: dailyresult) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeReward);
        if (!view) return;
        view.addComponent(UIChallengeRewardUICtrl).initData(data);
    }

    async uiPowerBuy() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIpowerBuy);
        if (!view) return;
        view.addComponent(UIPowerBuyUICtrl);
    }
    async uiJIZHIUnlock(data: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameJIZHIUnlock);
        if (!view) return;
        view.addComponent(UIJIZHIUnlockUICtrl).initData(data);
    }

    async uiChallageRule(data: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIChallengeRule);
        if (!view) return;
        view.addComponent(UIChallengeRuleUICtrl).initData(data);
    }

    async UIShopRewardGold(data: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIShopRewardGold);
        if (!view) return;
        view.addComponent(UIShopRewardGoldUICtrl).initData(data);
    }

    async UIGameFailTip(data: string) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameFailTip);
        if (!view) return;
        view.addComponent(UIGameFailTipUICtrl).initData(data);
    }

    async UIGameAmazingTip(type: number) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGameAmazingTip);
        if (!view) return;
        view.addComponent(UIGameAmazingTipUICtrl).initData(type);
    }

    async UILianshengRule() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UILianshengRuleUI);
        if (!view) return;
        view.addComponent(UILianShengRuleUICtrl);
    }

    async UIGodRule() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGodRule);
        if (!view) return;
        view.addComponent(UIGodRuleUICtrl);
    }

    async UIBattleRule() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIBattleRule);
        if (!view) return;
        view.addComponent(UIBattleRuleUICtrl);
    }

    async UIStageRule() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageRule);
        if (!view) return;
        view.addComponent(UIStageRuleUICtrl);
    }

    async UIGodMain() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIGodMain);
        if (!view) return;
        view.addComponent(UIGodMainUICtrl);
    }

    // 模式切换确认弹窗（type 为 GameType）
    async UISwitch(type: number) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UISwitch);
        if (!view) return;
        view.addComponent(UISwitchUICtrl).initData(type);
    }

    // 休闲模式道具弹窗（type 为 GameMagic.StageRocket/StageClean/StageColor）
    async UIStageSkill(type: number) {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageSkill);
        if (!view) return;
        view.addComponent(UIStageSkillUICtrl).initData(type);
    }

    async UIStageBack() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UIStageBack);
        if (!view) return;
        view.addComponent(UIStageBackUICtrl);
    }

    // ---- costdiamond 扣钻请求遮罩：UINetMask ----
    async UINetMaskShow() {
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UINetMask);
        if (!view) return;
        view.addComponent(UINetMaskCtrl);
    }

    UINetMaskHide() {
        UIManager.Instance.DestroyUIView(UIName.UINetMask);
    }
    // update (dt) {}
}
