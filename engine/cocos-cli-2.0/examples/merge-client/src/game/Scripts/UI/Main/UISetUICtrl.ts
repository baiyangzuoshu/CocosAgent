import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { AppLevel, GameVersion, HapticStyle, ModelName, SeverIPs, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import PlayerManager from '../../Manager/PlayerManager';
import DataManager from '../../Manager/DataManager';
import type LoginDataModel from '../../DataModel/LoginDataModel';
import SDKAdapter from '../../SDKAdapter';

import UIAdminUICtrl from '../UIAdminUICtrl';
import HttpManager from '../../../FrameWork/manager/HttpManager';

export default class UISetUICtrl extends UIPop {
    private static readonly VfxOptionSpacing = 80;
    private soundState = false;
    private musicState = false;
    private shakeState = false;
    private smartAntiStutterState = true;
    private vfxState = AppLevel.High;
    private vfxExpanded = false;
    private vfxModeSavePending = false;

    onLoad() {
        super.onLoad();
        this.init(UIName.UISet);

        cc.audioEngine.setMusicVolume(1);
        cc.audioEngine.setEffectsVolume(1);
        this.getChildByUrl('bg').active = true;
        this.getChildByUrl('bg/test').active = HttpManager.address !== SeverIPs.official;
        const fpsButton = this.getChildByUrl('bg/test/fpsBtn');
        if (fpsButton) fpsButton.active = false;
        this.getChildByUrl('bg/test/subscribeBtn').active = !SDKAdapter.getInstance().isApp();
        this.getChildByUrl('bg/version').getComponent(cc.Label).string = `app.${GameVersion}`;
        this.getChildByUrl('bg/tfversion').getComponent(cc.Label).string = `${PlayerManager.getInstance().tfversion}`;
        this.musicState = SoundManager.Instance.GetMusicMute();
        this.soundState = SoundManager.Instance.GetSoundMute();
        this.shakeState = SoundManager.Instance.GetShakeMute();
        this.smartAntiStutterState = PlayerManager.getInstance().getSmartAntiStutterEnabled();
        this.vfxState = PlayerManager.getInstance().gettexiao();

        this._refreshStates();
        this._refreshSmartAntiStutterState();
        this._addEventListeners();
        this._refreshVfxState();
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this._onEffectModeChanged, this);

        this.getChildByUrl('bg/test/id/num').getComponent(cc.Label).string = `${PlayerManager.getInstance().role_id}`;
    }

    initData(type = 0) {
        this.getChildByUrl('bg/version').active = 0 === type;
        this.getChildByUrl('bg/test/userid').getComponent(cc.Label).string =
            PlayerManager.getInstance().HLDDZ_user.userid;
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private _refreshStates(): void {
        this._refreshMusicState();
        this._refreshSoundState();
        this._refreshShakeState();
    }

    private _refreshVfxState(): void {
        const modes = [AppLevel.High, AppLevel.Middle, AppLevel.Low];
        const displayModes = modes
            .slice()
            .sort((left, right) => Math.abs(left - this.vfxState) - Math.abs(right - this.vfxState) || left - right);
        for (const mode of modes) {
            const switchNode = this.getChildByUrl(`bg/vfx/switch/${mode}`);
            const showNode = this.getChildByUrl(`bg/vfx/show/${mode}`);
            const displayIndex = displayModes.indexOf(mode);
            switchNode.active = this.vfxExpanded && mode !== this.vfxState;
            switchNode.setPosition(0, -displayIndex * UISetUICtrl.VfxOptionSpacing);
            showNode.active = mode === this.vfxState;
            showNode.setPosition(0, 0);
        }
        this.getChildByUrl('bg/vfx/sz_btn_arrowup').active = this.vfxExpanded;
        this.getChildByUrl('bg/vfx/sz_btn_arrowdown').active = !this.vfxExpanded;
    }

    private _refreshMusicState(): void {
        this.getChildByUrl('bg/music/on').active = this.musicState;
        this.getChildByUrl('bg/music/off').active = !this.musicState;
    }

    private _refreshSoundState(): void {
        this.getChildByUrl('bg/effect/on').active = this.soundState;
        this.getChildByUrl('bg/effect/off').active = !this.soundState;
    }

    private _refreshShakeState(): void {
        this.getChildByUrl('bg/shake/on').active = this.shakeState;
        this.getChildByUrl('bg/shake/off').active = !this.shakeState;
    }

    private _refreshSmartAntiStutterState(): void {
        this.getChildByUrl('bg/auto/on').active = this.smartAntiStutterState;
        this.getChildByUrl('bg/auto/off').active = !this.smartAntiStutterState;
    }

    private _addEventListeners(): void {
        this.AddButtonListener('bg/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg/music/event', this._onToggleMusic, this);
        this.AddButtonListener('bg/effect/event', this._onToggleSound, this);
        this.AddButtonListener('bg/shake/event', this._onToggleShake, this);
        this.AddButtonListener('bg/auto/event', this._onToggleSmartAntiStutter, this);
        this.AddButtonListener('bg/vfx/event', this._onToggleVfx, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
        for (const mode of [AppLevel.High, AppLevel.Middle, AppLevel.Low]) {
            this.getChildByUrl(`bg/vfx/switch/${mode}`).on(cc.Node.EventType.TOUCH_END, this._onVfxModeSelected, this);
        }
        this.AddButtonListener('bg/test/subscribeBtn', this._onTestSubscribe, this);
    }

    protected onDestroy(): void {
        for (const mode of [AppLevel.High, AppLevel.Middle, AppLevel.Low]) {
            const node = this.getChildByUrl(`bg/vfx/switch/${mode}`);
            if (node && cc.isValid(node, true)) {
                node.off(cc.Node.EventType.TOUCH_END, this._onVfxModeSelected, this);
            }
        }
        super.onDestroy();
    }

    async _onAdminQuit() {
        const prefab = await UIManager.Instance.IE_ShowUIView(UIName.UIAdmin);
        prefab?.addComponent(UIAdminUICtrl);
    }

    OnKeyCodeBackPop(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.closeSelf();
    }

    private _onToggleMusic(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.musicState = !this.musicState;

        this._refreshMusicState();

        SDKAdapter.getInstance().HLDDZ_SetMusicMute(this.musicState);
    }

    private _onToggleSound(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.soundState = !this.soundState;

        this._refreshSoundState();

        SoundManager.Instance.SetSoundMute(this.soundState);
    }

    private _onToggleShake(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.shakeState = !this.shakeState;

        this._refreshShakeState();

        SoundManager.Instance.SetShakeMute(this.shakeState);
        if (this.shakeState) {
            DataManager.getInstance().playVibrateShort(HapticStyle.Light);
        }
    }

    private _onToggleSmartAntiStutter(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        const playerManager = PlayerManager.getInstance();
        playerManager.setSmartAntiStutterEnabled(!playerManager.getSmartAntiStutterEnabled());
        this.smartAntiStutterState = playerManager.getSmartAntiStutterEnabled();
        this._refreshSmartAntiStutterState();
    }

    private _onToggleVfx(): void {
        SoundManager.Instance.PlaySound(SoundID.point);

        this.vfxExpanded = !this.vfxExpanded;
        this._refreshVfxState();
    }

    private _onVfxModeSelected(event: cc.Event.EventTouch): void {
        const target = event.currentTarget as cc.Node;
        const mode = Number(target.name);
        if (this.vfxModeSavePending || (mode !== AppLevel.High && mode !== AppLevel.Middle && mode !== AppLevel.Low)) {
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.point);
        const loginDataModel = DataManager.getInstance().getModel<LoginDataModel>(ModelName.LoginData);
        if (!loginDataModel) {
            return;
        }
        this.vfxModeSavePending = true;
        void this.saveVfxMode(mode, loginDataModel);
    }

    private async saveVfxMode(mode: number, loginDataModel: LoginDataModel): Promise<void> {
        try {
            await loginDataModel.netSetEffectMode(mode);
            if (!cc.isValid(this.node, true)) {
                return;
            }
            this.vfxExpanded = false;
        } catch {
            // LoginDataModel reports request errors through the existing common-tip route.
        } finally {
            this.vfxModeSavePending = false;
            if (cc.isValid(this.node, true)) {
                this.vfxState = PlayerManager.getInstance().gettexiao();
                this._refreshVfxState();
            }
        }
    }

    private _onEffectModeChanged(data?: { mode?: number }): void {
        this.vfxState = data?.mode ?? PlayerManager.getInstance().gettexiao();
        this._refreshVfxState();
    }

    private _onTestSubscribe(): void {
        if (SDKAdapter.getInstance().isApp()) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        SDKAdapter.getInstance().HLDDZ_requestStaminaRestoredSubscribe(result => {
            console.warn('[UISet] 体力恢复订阅请求结果：', result);
            this.emitUI(UIEventName.GameData_testStaminaRestoredSubscribeResult, result);
            SDKAdapter.getInstance().HLDDZ_getStaminaRestoredSubscribeSetting(settings => {
                console.warn('[UISet] 体力恢复订阅设置：', settings);
            });
        });
    }
}
