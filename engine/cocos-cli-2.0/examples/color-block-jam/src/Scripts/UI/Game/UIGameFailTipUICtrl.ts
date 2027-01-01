import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { GameState, GameType, UIName, SoundID, UIControllerName } from '../../Constant';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import type { WinRequest, WinResponse, ErrorResponse } from '../../types';

export default class UIGameFailTipUICtrl extends UIPop {
    private type = 1;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameFailTip);

        this.AddButtonListener('bg/battleBtn', this.onBattleBtnClick, this);
        this.AddButtonListener('bg/mainBtn', this.onmainBtnClick, this);
        this.AddButtonListener('bg/closeBtn', this.onmainBtnClick, this);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    onBattleBtnClick() {
        //
        GameManager.getInstance().state = GameState.Start;
        this.closeSelf();
    }

    onmainBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (1 === this.type) {
            this.netFail();
        } else if (2 === this.type) {
            const eventName =
                PlayerManager.getInstance().type === GameType.Stage
                    ? UIControllerName.UIController_uiStageFail
                    : UIControllerName.UIController_uiFail;
            this.emitUI(eventName, { type: 1 });
            this.closeSelf();
        }
    }

    netFail() {
        const mapID = PlayerManager.getInstance().getMapID();
        GameManager.getInstance().report.mapID = mapID;
        GameManager.getInstance().report.pass = 3; //1结束且过关，2结束未过关，3未结束主动退出
        GameManager.getInstance().report.gkCount = 1;
        GameManager.getInstance().reportNew.pass = 3;
        GameManager.getInstance().report.time = Math.floor(GameManager.getInstance().time);
        GameManager.getInstance().gameResultReport();

        const val = `${GameManager.getInstance().gameMD5Time}yueli2025`;
        const token = MD5.getMD5(val);

        const params: WinRequest = {
            'win': 0,
            'token': token,
            'move': GameManager.getInstance().reportNew.Resulte4,
            'count': GameManager.getInstance().blockTotalCount,
            'item1': GameManager.getInstance().reportNew.Field3,
            'item2': GameManager.getInstance().reportNew.Field4,
            'item3': GameManager.getInstance().reportNew.Field5,
            'item4': GameManager.getInstance().reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            this._onWinSuccess.bind(this),
            this._onWinFailed.bind(this),
        );
    }

    _onWinSuccess(res: WinResponse) {
        util.Log(res);
        PlayerManager.getInstance().last_win = res['last_win'];
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        //
        this.exit();
    }

    async exit() {
        GameControl.Instance.reset();

        this.emitUI(UIControllerName.UIController_uiMain);
        if (GameManager.getInstance().start_stage > 0) {
            this.emitUI(UIControllerName.UIController_uiChallengeFailMain);
        }
        GameManager.getInstance().start_stage = 0;

        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
    }

    _onWinFailed(response: ErrorResponse) {
        console.error('WinFailed', response);
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }

    initData(data: string) {
        let index = 1;
        switch (data) {
            case '1':
                this.type = 1;
                index = 1;
                break;
            case '2':
                this.type = 1;
                index = 2;
                break;
            case '3':
                this.type = 1;
                index = 3;
                break;
            case '4':
                this.type = 2;
                index = 1;
                break;
            case '5':
                this.type = 2;
                index = 2;
                break;
            case '6':
                this.type = 2;
                index = 3;
                break;
        }
        this.getChildByUrl(`bg/main${index}`).active = true;
        const last_win = PlayerManager.getInstance().getLastWin() > 3 ? 3 : PlayerManager.getInstance().getLastWin();
        this.getChildByUrl('bg/main1/43/1').active = last_win === 1;
        this.getChildByUrl('bg/main1/43/2').active = last_win === 2;
        this.getChildByUrl('bg/main1/43/3').active = last_win === 3;

        this.getChildByUrl('bg/main2/1').active = last_win === 1;
        this.getChildByUrl('bg/main2/2').active = last_win === 2;
        this.getChildByUrl('bg/main2/3').active = last_win === 3;

        this.getChildByUrl('bg/title/1').active = 1 === this.type;
        this.getChildByUrl('bg/title/2').active = 2 === this.type;

        this.getChildByUrl('bg/mainBtn/1').active = 1 === this.type;
        this.getChildByUrl('bg/mainBtn/2').active = 2 === this.type;

        this.getChildByUrl('bg/battleBtn/1').active = 1 === this.type;
        this.getChildByUrl('bg/battleBtn/2').active = 2 === this.type;

        this.getChildByUrl('bg/main1/39/6/lv').getComponent(cc.Label).string =
            `${PlayerManager.getInstance().getLastWin()}`;
    }
}
