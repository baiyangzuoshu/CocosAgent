import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { SoundID, UIControllerName, Items, ModelLevel, SeverIPs, UIName } from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import type { PlayTestRequest, PlayResponse, ErrorResponse } from '../../types';

export default class UIGodMainUICtrl extends UIComponent {
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/startBtn', this.clickStartBtn, this);
        this.AddButtonListener('bg/closeBtn', this.onCloseClick, this);
        this.AddButtonListener('bg/tips', this.ontipsClick, this);

        const num = PlayerManager.getInstance().auto_count > 10 ? 10 : PlayerManager.getInstance().auto_count;
        const progressBar = this.getChildByUrl('bg/New ProgressBar');
        progressBar.getComponent(cc.ProgressBar).progress = num / 10; // 初始化进度条
        const percent = this.getChildByUrl('bg/percent');
        percent.getComponent(cc.Label).string = `${num}/10`;

        this.getChildByUrl('bg/tips/guide').active = PlayerManager.getInstance().auto_guide === 1;

        this.getChildByUrl('bg/percent').active = num < 10;
        this.getChildByUrl('bg/tip2').active = num < 10;
        this.getChildByUrl('bg/acitve').active = num >= 10;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    ontipsClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.getChildByUrl('bg/tips/guide').active = false;
        this.emitUI(UIControllerName.UIController_UIGodRule);
    }

    clickStartBtn() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.getInstance().maxMapID <= PlayerManager.getInstance().getCurrentPassStage()) {
            this.emitUI(UIControllerName.UIController_uiCommon, {
                type: 1,
                texts: ['全部通关', '敬请期待后续关卡更新'],
            });
            return;
        }
        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        if (power <= 0 && curTime >= powerTime) {
            this.emitUI(UIControllerName.UIController_UITipPower);
            return;
        }
        if (PlayerManager.getInstance().getMapID() >= ModelLevel.OutTime) {
            this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 0 });
        } else {
            this.netPlay();
        }
    }

    netPlay() {
        const params: PlayTestRequest = {
            'id': PlayerManager.getInstance().getMapID(),
        };

        const msgId = PlayerManager.getInstance().getPlayRequestCode(SeverIPs.official === HttpManager.address);

        HttpManager.Instance.request<PlayResponse, PlayTestRequest>(
            {
                msgId,
                param: params,
            },
            this._onPlaySuccess.bind(this),
            this._onPlayFailed.bind(this),
        );
    }

    _onPlaySuccess(response: PlayResponse) {
        GameManager.getInstance().setDataMap(response);
        UIManager.Instance.DestroyUIView(UIName.UIMain);
        UIManager.Instance.DestroyUIView(UIName.UIGodMain);
        this.emitUI(UIControllerName.UIController_uiGame);
    }

    _onPlayFailed(response: ErrorResponse) {
        console.error('PlayFailed', response);
        if (response.code > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response.msg });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIGodMain);
    }
}
