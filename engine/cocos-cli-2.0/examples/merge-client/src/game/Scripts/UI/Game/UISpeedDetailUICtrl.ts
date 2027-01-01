import HttpManager from '../../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceName, SoundID, GameNextTimes, Items, NetRequestCode } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName, UIControllerName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import { type speedResponse, type ErrorResponse } from '../../Config/types';
import { NetRequestEvent } from '../../ServerProxy/NetRequestCode';
import { ArtPath } from '../../Config/ArtPath';

export interface UISpeedDetailData {
    speed?: 1 | 2 | 4 | 8;
    showClose?: boolean;
    enableBtnClose?: boolean;
    guidePreview?: boolean;
    onClose?: () => void;
}

/** 倍速详情弹窗：展示当前倍速说明，并请求切换到下一档可用倍速。 */
export default class UISpeedDetailUICtrl extends UIComponent {
    /** 玩家基础数据，读取等级、体力和当前倍速。 */
    private playerManager = PlayerManager.getInstance();
    private readonly switchSuccessEffectPath = ArtPath['FX_tongyonganniuguang'].path;
    private switchSuccessEffectNode?: cc.Node;
    private initSpeed?: 1 | 2 | 4 | 8;
    private showClose = false;
    private enableBtnClose = true;
    private guidePreview = false;
    private guidePreviewAdvanced = false;
    private closeCallback?: () => void;
    private closed = false;
    private isEnterActionFinished = false;
    private TbSpeed = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbSpeed(); //倍速表

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction(() => {
            this.isEnterActionFinished = true;
        });
        this.AddButtonListener('bg/btn_close', this.onskipBtnClick, this);
        this.AddButtonListener('bg/btnGroup/useBtn', this.onuseBtnClick, this);
        this.AddButtonListener('bg/close/closeBtn', this.onCloseBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.refreshCloseNode();
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }

    protected onDestroy(): void {
        this.clearSwitchSuccessEffect();
        super.onDestroy();
    }

    start() {
        this.init();
    }

    initData(data?: UISpeedDetailData) {
        this.initSpeed = data?.speed;
        this.showClose = !!data?.showClose;
        this.enableBtnClose = data?.enableBtnClose !== false;
        this.guidePreview = data?.guidePreview === true;
        this.guidePreviewAdvanced = false;
        this.closeCallback = data?.onClose;
        this.refreshCloseNode();
        this.init();
    }

    /** 根据当前倍速刷新说明文本和按钮文案。 */
    init() {
        const time = this.getDisplaySpeed();
        this.refreshSpeedNodes(time);
        this.getChildByUrl(`bg/btnGroup/useBtn/New Node`).getComponent(cc.Label).string = `x${time}`;
        this.refreshCloseNode();
    }

    private refreshSpeedNodes(time: 1 | 2 | 4 | 8) {
        this.getChildByUrl('bg/hide').children.forEach(child => {
            child.active = false;
        });
        this.getChildByUrl(`bg/hide/text${time}`).active = true;
        this.getChildByUrl(`bg/hide/icon${time}`).active = true;
        this.getChildByUrl(`bg/hide/bg${time}`).active = true;
        this.getChildByUrl(`bg/hide/btnicon${time}`).active = true;
    }

    /** 关闭倍速详情弹窗。 */
    private getDisplaySpeed() {
        return this.initSpeed || this.playerManager.time;
    }

    private refreshCloseNode() {
        const btnClose = this.getChildByUrl('bg/btn_close')?.getComponent(cc.Button);
        if (btnClose) {
            btnClose.enabled = this.enableBtnClose;
        }
        const closeNode = this.getChildByUrl('bg/close');
        if (closeNode) {
            closeNode.active = this.showClose;
        }
        const btnGroup = this.getChildByUrl('bg/btnGroup');
        if (btnGroup) {
            btnGroup.active = !this.showClose;
        }
    }

    public isGuideTargetReady() {
        return this.isEnterActionFinished;
    }

    private closeDetail(runCallback: boolean) {
        if (this.closed) {
            return;
        }
        this.closed = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UISpeedDetail);
            if (runCallback) {
                this.closeCallback?.();
            }
        });
    }

    onCloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeDetail(true);
    }

    onskipBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (!this.enableBtnClose) {
            return;
        }
        this.closeDetail(true);
    }

    public closeFromGuide() {
        this.closeDetail(false);
    }

    public async requestSpeed(level: 1 | 2 | 4 | 8) {
        this.guidePreview = false;
        this.initSpeed = undefined;
        await this.requestTimes(level);
    }

    /** 尝试切换到下一档倍速：等级和体力满足配置后向服务器提交。 */
    async onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.guidePreview) {
            if (this.guidePreviewAdvanced) {
                return;
            }
            this.guidePreviewAdvanced = true;
            this.refreshSpeedNodes(2);
            this.getChildByUrl('bg/btnGroup/useBtn/New Node').getComponent(cc.Label).string = 'x2';
            this.emitUI(UIEventName.UIGameGuide_GuideTriggerNext);
            return;
        }

        const mylevel = this.playerManager.level;
        const time = this.playerManager.time;
        const nextRule = this.TbSpeed.get(GameNextTimes[time]);
        const myPower = this.playerManager.getItemNum(Items.Power);
        let level = 1;
        if (nextRule) {
            if (mylevel >= nextRule?.level && myPower >= nextRule.energy) {
                level = GameNextTimes[time];
            }
            if (level === time) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '等级不足，无法切换倍速' });
                return;
            }
            await this.requestTimes(level as 1 | 2 | 4 | 8);
        }
    }

    private async requestTimes(level: 1 | 2 | 4 | 8) {
        await HttpManager.Instance.request<speedResponse, { level: number }>(
            {
                msgId: NetRequestCode.times,
                param: { 'level': level },
            },
            this._onTimesSuccess.bind(this),
            this._httpFailed.bind(this),
        );
    }
    /** 切换倍速成功：更新 UI 并落到 `PlayerManager.time` */
    _onTimesSuccess(data: speedResponse) {
        this.playerManager.time = data['level'] as 1 | 2 | 4 | 8;
        this.init();
        this.playSwitchSuccessEffect();
        this.emitUI(UIEventName.UIGame_setSpeedBack);
    }

    private clearSwitchSuccessEffect() {
        GameBoardEffect.putPooledPrefabEffect(this.switchSuccessEffectNode);
        this.switchSuccessEffectNode = undefined;
    }

    private playSwitchSuccessEffect() {
        const effectRoot = this.getChildByUrl('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        effectRoot.active = true;

        this.clearSwitchSuccessEffect();
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: this.switchSuccessEffectPath,
            onFinished: () => {
                this.switchSuccessEffectNode = undefined;
            },
            fallbackDuration: 1,
            onNodeReady: effectNode => {
                effectNode.setPosition(0, 0);
                effectNode.setSiblingIndex(effectRoot.children.length - 1);
                this.switchSuccessEffectNode = effectNode;
            },
        });
    }

    /** 通用失败回调：记录错误并清理部分中间态 */
    _httpFailed(response: ErrorResponse) {
        console.error('stageOp failed=', response);
        this.emitUI(UIEventName.UIGame_setSpeedFailed);
        this.emitUI(NetRequestEvent._httpFailed, response);
    }
}
