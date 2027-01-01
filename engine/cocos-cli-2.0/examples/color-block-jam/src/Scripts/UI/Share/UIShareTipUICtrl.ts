import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import {
    AccountType,
    GameType,
    Items,
    ModelEvent,
    ModelName,
    SoundID,
    SDKState,
    ShareType,
    UIControllerName,
    UIEventName,
    UIName,
} from '../../Constant';
import type CasualData from '../../DataModel/CasualData';
import DataManager from '../../Manager/DataManager';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { ShareResponse, ShareRequest, ErrorResponse } from '../../types';

export default class UIShareTipUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIShareTip);
        const accountType = PlayerManager.getInstance().HLDDZ_user.accountType;
        this.getChildByUrl('bg/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('bg/shareBtn/wx').active = accountType === AccountType.WeChat;
        this.addUIEventListener(ModelEvent.CasualShareSuccess, this.onCasualShareSuccess, this);
        this.addUIEventListener(ModelEvent.CasualShareFail, this.onCasualShareFailed, this);

        const tt = this.getChildByUrl('bg/tt');
        const day = new Date().getDate();
        const month = new Date().getMonth() + 1;
        tt.getComponent(cc.Label).string =
            `【${month}月${day}日】华容道限时福利！每天都可通过分享领取奖励，每日0点重置`;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    start() {
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/shareBtn', this.onShareClick, this);
    }

    onShareClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        GameManager.getInstance().sdkState = SDKState.Share;
        GameManager.getInstance().report.shareOpen++;
        const realShare = false;
        const day = new Date().getDate();
        const month = new Date().getMonth() + 1;
        SDKAdapter.getInstance().HLDDZ_shareMessage2({
            id: ShareType.First,
            realShare,
            extraStr: `${PlayerManager.getInstance().role_id}`,
            shareParams: `${month}$${day}`,
            cb: (data: number) => {
                const shareId = util.clamp(Math.random() * 3, 2, 3);
                GameManager.getInstance().sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                if (1 === data) {
                    if (PlayerManager.getInstance().type === GameType.Stage) {
                        const casualData = DataManager.getInstance().getModel(ModelName.CasualData) as CasualData;
                        casualData.netShare(shareId);
                    } else {
                        HttpManager.Instance.request<ShareResponse, ShareRequest>(
                            {
                                msgId: PlayerManager.getInstance().getShareRewardRequestCode(),
                                param: { 'cate': shareId },
                            },
                            this._onShareSuccess.bind(this),
                            this._onShareFailed.bind(this),
                        );
                    }
                } else if (0 === data) {
                    this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请分享' });
                }
            },
        });
    }

    _onShareSuccess(response: ShareResponse) {
        const res: ShareResponse = response;
        util.Log(res);
        let add = res['remain_item'] || 0;
        PlayerManager.getInstance().share_game = res['share_game'];
        PlayerManager.getInstance().item = res['item']; //限时体力
        if (res['show']) {
            for (const v of res['show']) {
                if (v['id'] === 10010) {
                    add = 4;
                    response['item'] = 4;
                } else if (v['id'] === 10008) {
                    response['item'] = v['num'];
                }
            }
        }
        this.emitUI(UIEventName.UIMain_setPower);
        this.scheduleOnce(() => {
            this.emitUI(UIControllerName.UIController_uiShareReward, { 'add': add });
            this.emitUI(UIEventName.UIMain_refreshShareBtn);
            this.node.active = false;
            this.closeSelf();
        }, 0.5);
    }

    _onShareFailed(response: ErrorResponse) {
        console.error('_onShareFailed', response);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '分享失败，请重新分享' });
    }

    private onCasualShareSuccess(response: ShareResponse) {
        const rewards = response['show']?.length ? response['show'] : response['items'];
        const cake = rewards?.find(item => item['id'] === Items.Cake);
        if (!cake) {
            this.onCasualShareFailed({ msgId: '', msg: '分享奖励数据异常', code: 0 });
            return;
        }
        this.scheduleOnce(() => {
            this.emitUI(UIControllerName.UIController_UICakeReward, { add: cake['num'] });
            this.emitUI(UIEventName.UIMain_refreshShareBtn);
            this.node.active = false;
            this.closeSelf();
        }, 0.5);
    }

    private onCasualShareFailed(response: ErrorResponse) {
        console.error('CasualShareFailed', response);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '分享失败，请重新分享' });
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
