import { gameStorage } from '@cocos/runtime/web'
import HttpManager from '../../FrameWork/manager/HttpManager';
import { GuideType, ModelEvent, NetRequestCode, SeverIPs, UIControllerName, UIEventName } from '../Constant';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import type { chaGuild, ErrorResponse, PlayResponse, PlayTestRequest, StageModeRequest } from '../types';
import { IDataModel } from './IDataModel';

export default class GameData extends IDataModel {
    private readonly pendingModeGuideReports = new Set<number>();
    private readonly pendingModeSwitches = new Set<number>();

    private oldPlayerGuideKey(roleId: number): string {
        return `colorblockjam_oldPlayerModeGuide_${roleId}`;
    }

    shouldShowOldPlayerModeGuide(): boolean {
        const player = PlayerManager.getInstance();
        if (!player.isModeGuideEnabledFor(0) || !player.canSwitchGameType(player.unlock_other_mode_stage)) return false;
        if (this.pendingModeGuideReports.has(player.loginSequence)) return false;
        const shown = player.guideIDs.get(GuideType.OldPlayerModeSwitch);
        // 旧版登录回包没有 guide11 时，使用本设备上该角色的上报记录。
        return shown === undefined ? gameStorage().getItem(this.oldPlayerGuideKey(player.role_id)) !== '1' : shown === 0;
    }

    markOldPlayerModeGuideShown(): void {
        if (!this.shouldShowOldPlayerModeGuide()) return;
        const player = PlayerManager.getInstance();
        const roleId = player.role_id;
        const login = player.loginSequence;
        const needsLocalRecord = !player.guideIDs.has(GuideType.OldPlayerModeSwitch);
        this.pendingModeGuideReports.add(login);
        HttpManager.Instance.request<{ value: number }, chaGuild>(
            {
                msgId: NetRequestCode.Guild,
                param: { 'guild': GuideType.OldPlayerModeSwitch, 'value': 1 },
            },
            response => {
                this.pendingModeGuideReports.delete(login);
                if (player.loginSequence !== login || response?.['value'] !== 1) return;
                if (needsLocalRecord) gameStorage().setItem(this.oldPlayerGuideKey(roleId), '1');
                player.guideIDs.set(GuideType.OldPlayerModeSwitch, 1);
            },
            response => {
                this.pendingModeGuideReports.delete(login);
                console.error('OldPlayerModeGuideFailed', response);
            },
            // 心跳等接口会保存整个角色，需要与这一次引导写入错开。
            'exclusive',
        );
    }

    netEliminate() {
        HttpManager.Instance.request<unknown, Record<string, never>>(
            {
                msgId: NetRequestCode.stageEliminate,
                param: {},
            },
            () => {},
            response => console.error('StageEliminateFailed', response),
        );
    }

    netStageMode(type: number) {
        const player = PlayerManager.getInstance();
        const login = player.loginSequence;
        if (this.pendingModeSwitches.has(login)) return;
        this.pendingModeSwitches.add(login);
        const params: StageModeRequest = { 'type': type };
        HttpManager.Instance.request<{ mode_type?: number }, StageModeRequest>(
            {
                msgId: NetRequestCode.stageMode,
                param: params,
            },
            response => {
                this.pendingModeSwitches.delete(login);
                if (player.loginSequence !== login) return;
                player.type = response?.['mode_type'] ?? type;
                this.emitUI(UIEventName.UIMain_switchGameType, true);
                this.emitUI(ModelEvent.StageModeSuccess);
            },
            response => {
                this.pendingModeSwitches.delete(login);
                if (player.loginSequence === login) this._onStageModeFailed(response);
            },
        );
    }

    private _onStageModeFailed(response: ErrorResponse) {
        console.error('StageModeFailed', response);
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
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
    }

    _onPlayFailed(response: ErrorResponse) {
        console.error('PlayFailed', response);
        if (response['code'] > 70000) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: response['msg'] });
            SpriteAtlasManager.getInstance().netRoleInfo();
        } else {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '网络异常，请检查网络！' });
        }
    }
}
