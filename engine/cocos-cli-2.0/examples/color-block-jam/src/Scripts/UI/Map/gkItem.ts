import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { GameType, SoundID, UIControllerName, Items, SeverIPs, NetRequestCode, UIName } from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import type { PlayTestRequest, PlayResponse, ErrorResponse, RankStageResponse, RankStageRequest } from '../../types';

export default class GKItem extends UIComponent {
    private id = 0;

    setData(id: number) {
        this.id = id;
        super.onLoad();
        if (this.getChildByUrl('complete/10')) {
            this.AddButtonListener('complete/10', this.onClickComplete, this);
        }
        if (this.getChildByUrl('select/event')) {
            this.AddButtonListener('select/event', this.onClickSelect, this);
        }
    }

    onClickSelect() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (GameManager.getInstance().maxMapID <= PlayerManager.getInstance().getCurrentPassStage()) {
            this.emitUI(UIControllerName.UIController_uiCommon, {
                type: 1,
                texts: ['全部通关', '敬请期待后续关卡更新'],
            });
            return;
        }
        if (PlayerManager.getInstance().type === GameType.Stage) {
            const player = PlayerManager.getInstance();
            if (!player.hasCasualCake()) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '蛋糕不足!' });
                this.emitUI(UIControllerName.UIController_UICake);
                return;
            }
            this.netPlay();
            return;
        }
        const power = PlayerManager.getInstance().getItemNum(Items.Power) + PlayerManager.getInstance().item;
        const powerTime = PlayerManager.getInstance().getItemNum(Items.PowerM);
        const curTime = PlayerManager.getInstance().getServerTime();
        if (power <= 0 && curTime >= powerTime) {
            this.emitUI(UIControllerName.UIController_UITipPower);
            return;
        }
        this.emitUI(UIControllerName.UIController_UIGameBagSelect, { type: 0 });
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

    onClickComplete() {
        SoundManager.Instance.PlaySound(SoundID.point);
        HttpManager.Instance.request<RankStageResponse, RankStageRequest>(
            { msgId: NetRequestCode.RankStage, param: { 'id': this.id } },
            this._onRankStageSuccess.bind(this),
            this._onRankStageFailed.bind(this),
        );
    }

    _onRankStageSuccess(res: RankStageResponse) {
        util.Log('UIMainUICtrl _onRankStageSuccess', res['ranks']);
        const ranks = res['ranks'];
        this.emitUI(UIControllerName.UIController_uiFirst, { ranks, id: this.id });
    }

    _onRankStageFailed(res: ErrorResponse) {
        console.error('UIMainUICtrl _onRankStageFailed', res);
    }
}
