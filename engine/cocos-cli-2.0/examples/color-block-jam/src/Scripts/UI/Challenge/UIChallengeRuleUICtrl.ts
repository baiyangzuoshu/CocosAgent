import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { NetRequestCode, UIControllerName, SoundID, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import type { ShopItem, chaGuild, ErrorResponse } from '../../types';

export default class UIChallengeRuleUICtrl extends UIPop {
    private animation!: cc.Node;
    private formSting = '';
    private animationChildrenNum = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeRule);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(data: string) {
        this.formSting = data;
        this.AddButtonListener('event', this.onCloseClick, this);
        this.animation = this.getChildByUrl('bg');
        this.schedule(this.animationFun, 0.35);
        HttpManager.Instance.request<ShopItem, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': 1, 'value': 2 },
            },
            this._onChaGuildSuccess.bind(this),
            this._setPlayFailed.bind(this),
        );
    }

    _onChaGuildSuccess() {
        PlayerManager.getInstance().chaGuide = 2;
    }

    //失败
    _setPlayFailed(res: ErrorResponse) {
        util.Log('_setPlayFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }
    animationFun() {
        if (this.animationChildrenNum >= this.animation.children.length) {
            this.unschedule(this.animationFun);
            return;
        }
        this.animationChildrenNum++;
        const thisNode = this.animation.getChildByName(`${this.animationChildrenNum}`);
        thisNode.active = true;
        cc.tween(thisNode).to(0.1, { scale: 0.9 }).to(0.1, { scale: 1.2 }).to(0.2, { scale: 1 }).start();
    }
    onCloseClick() {
        if (this.formSting === 'First') {
            this.emitUI(UIControllerName.UIController_uiChallengeLoading);
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
