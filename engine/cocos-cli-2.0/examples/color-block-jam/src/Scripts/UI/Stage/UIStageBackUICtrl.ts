import { MD5 } from '../../../FrameWork/Lib/MD5';
import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { GameState, SoundID, UIControllerName, UIName } from '../../Constant';
import GameControl from '../../Manager/GameControl';
import GameManager from '../../Manager/GameManager';
import JsonManager from '../../Manager/JsonManager';
import PlayerManager from '../../Manager/PlayerManager';
import type { ErrorResponse, WinRequest, WinResponse } from '../../types';

export default class UIStageBackUICtrl extends UIPop {
    private readonly globalData = JsonManager.getInstance().getGlobalData();

    onLoad() {
        super.onLoad();
        this.init(UIName.UIStageBack);
        this.setCasualStageTip();

        this.AddButtonListener('bg/mainBtn', this.mainBtn, this);
        this.AddButtonListener('bg/battleBtn', this._onBtnQuit, this);
    }

    private setCasualStageTip(): void {
        const unlockStage = Number(this.globalData[0]?.['unlock_other_mode_free_stage']);
        const currentStageID = PlayerManager.getInstance().getMapID();
        const showLess50 = Number.isFinite(unlockStage) && currentStageID <= unlockStage;
        const less50 = this.getChildByUrl('bg/less50');
        const cake = this.getChildByUrl('bg/cake_1');

        if (less50) less50.active = showLess50;
        if (cake) cake.active = !showLess50;
    }

    private mainBtn(): void {
        if (GameManager.getInstance().state === GameState.Await) {
            this.exit();
            return;
        }

        this.setButtonsEnabled(false);
        this.netFail();
    }

    private netFail(): void {
        const gameManager = GameManager.getInstance();
        const playerManager = PlayerManager.getInstance();
        const mapID = playerManager.getMapID();

        gameManager.report.mapID = mapID;
        gameManager.report.pass = 3;
        gameManager.report.gkCount = 1;
        gameManager.reportNew.pass = 3;
        gameManager.report.time = Math.floor(gameManager.time);
        gameManager.gameResultReport();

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
                msgId: playerManager.getResultRequestCode(),
                param: params,
            },
            this._onWinSuccess.bind(this),
            this._onWinFailed.bind(this),
        );
    }

    private exit(): void {
        this.setButtonsEnabled(false);
        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIGame);
        this.emitUI(UIControllerName.UIController_uiMain);

        if (GameManager.getInstance().start_stage > 0 && GameManager.getInstance().state === GameState.Pause) {
            this.emitUI(UIControllerName.UIController_uiChallengeFailMain);
        }

        GameControl.Instance.reset();
    }

    private _onWinSuccess(res: WinResponse): void {
        util.Log(res);
        GameManager.getInstance().last_lose = res['last_lose'];
        PlayerManager.getInstance().auto_guide = res['auto_guide'] || 0;
        PlayerManager.getInstance().auto_count = res['auto_count'] || 0;
        GameManager.getInstance().godAdd = 0;
        this.exit();
    }

    private _onWinFailed(res: ErrorResponse): void {
        console.error('StageWinFailed', res);
        this.setButtonsEnabled(true);
        this.exit();
    }

    private _onBtnQuit(): void {
        if (GameManager.getInstance().state === GameState.Pause) {
            GameManager.getInstance().state = GameState.Start;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    private setButtonsEnabled(enabled: boolean): void {
        this.getChildByUrl('bg/mainBtn').getComponent(cc.Button).enabled = enabled;
        this.getChildByUrl('bg/battleBtn').getComponent(cc.Button).enabled = enabled;
    }
}
