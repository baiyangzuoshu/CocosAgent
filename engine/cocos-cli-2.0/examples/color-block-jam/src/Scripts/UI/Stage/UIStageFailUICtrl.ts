import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { GameState, UIControllerName, UIEventName, UIName } from '../../Constant';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SpriteAtlasManager from '../../Manager/SpriteAtlasManager';
import type { ErrorResponse, WinRequest, WinResponse } from '../../types';

export default class UIStageFailUICtrl extends UIPop {
    private btnAwaitTime = 0;
    private type = 1;

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIStageFail);

        this.AddButtonListener('bg/useBtn', this.onBattleBtnClick, this);
        this.AddButtonListener('bg/skipBtn', this.onmainBtnClick, this);

        const gameManager = GameManager.getInstance();
        gameManager.state = GameState.Fail;
        gameManager.restartCount = 0;

        const mapID = PlayerManager.getInstance().getMapID();
        gameManager.report.mapID = mapID;
        gameManager.report.pass = 2;
        gameManager.report.gkCount = 1;
        gameManager.reportNew.pass = 2;
        gameManager.report.time = Math.floor(gameManager.time);
        gameManager.gameResultReport();
        gameManager.godAdd = 0;

        this.requestFail(this._onRestartSuccess.bind(this));
    }

    initData(data?: { type: number }): void {
        data = data || { type: 1 };
        this.type = data.type;
        this.getChildByUrl('bg/skipBtn/1').active = this.type === 1;
        this.getChildByUrl('bg/skipBtn/2').active = this.type === 2;
        this.getChildByUrl('bg/useBtn/1').active = this.type === 1;
        this.getChildByUrl('bg/useBtn/2').active = this.type === 2;
    }

    private onBattleBtnClick(): void {
        const gameManager = GameManager.getInstance();
        gameManager.reportNew.Resulte1++;
        this.emitUI(UIEventName.UIGame_AmazingTip);
        PlayerManager.getInstance().auto_count = 0;
        this.emitUI(UIEventName.GameRestart);
        this.closeSelf();
    }

    private onmainBtnClick(): void {
        if (this.btnAwaitTime > 0) return;
        this.exit();
    }

    private requestFail(success: (res: WinResponse) => void): void {
        const gameManager = GameManager.getInstance();
        const token = MD5.getMD5(`${gameManager.gameMD5Time}yueli2025`);
        const params: WinRequest = {
            'win': 0,
            'token': token,
            'move': gameManager.reportNew.Resulte4,
            'count': gameManager.blockTotalCount,
            'item1': gameManager.reportNew.Field3,
            'item2': gameManager.reportNew.Field4,
            'item3': gameManager.reportNew.Field5,
            'item4': gameManager.reportNew.Field6,
        };

        HttpManager.Instance.request<WinResponse, WinRequest>(
            {
                msgId: PlayerManager.getInstance().getResultRequestCode(),
                param: params,
            },
            success,
            this._onWinFailed.bind(this),
        );
    }

    private _onRestartSuccess(res: WinResponse): void {
        this.updateFailResult(res);
    }

    private updateFailResult(res: WinResponse): void {
        util.Log(res);
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
    }

    private exit(): void {
        GameControl.Instance.reset();
        PlayerManager.getInstance().auto_count = 0;
        this.emitUI(UIControllerName.UIController_uiMain);
        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
    }

    private _onWinFailed(response: ErrorResponse): void {
        console.error('StageWinFailed', response);
        this.btnAwaitTime = 0;
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
            return;
        }
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
    }

    protected start(): void {
        this.emitUI(UIEventName.UIGame_refreshBagVisible, { isActive: false });
    }

    protected adaptPC(): void {
        this.node.scale = 1.15;
    }

    update(dt: number): void {
        super.update(dt);
        this.btnAwaitTime -= dt;
    }
}
