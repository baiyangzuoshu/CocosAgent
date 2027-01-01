import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { ArtPath } from '../../Config/ArtPath';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import PlayerManager from '../../Manager/PlayerManager';
import UIUtil from '../Util/UIUtil';

export default class UICommonTimerUICtrl extends UIPop {
    private timeNode!: cc.Node;
    private effectNode!: cc.Node;

    private _deadline: number = 0;
    private _callBack: string = '';
    private _effect: cc.Node | null = null;
    private effectRequestToken = 0;

    private _isInit = false;

    onLoad() {
        super.onLoad();
        this.init(UIName.UICommonTimer);
        this.addUIEventListener(UIEventName.UIGame_effectModeChanged, this.onEffectModeChanged, this);
    }

    async initData(data: { deadline: number; callBack?: string }) {
        this._deadline = data.deadline;
        this._callBack = data.callBack || '';

        this.node.active = false;

        if (!this._isInit) {
            this._isInit = true;
            await this.initEffect();
        }

        this.node.active = true;
        this.refreshUI();

        // 判断是否有剩余时间
        if (this.getRemainingTime() > 0) {
            this.startTimer();
        }
    }

    private refreshUI(): void {
        this.updateTime();
    }

    private async initEffect() {
        this.effectNode = this.node.getChildByName('timeNode').getChildByName('effectNode');
        if (!this.effectNode || !cc.isValid(this.node, true)) {
            return;
        }

        if (this._effect && cc.isValid(this._effect)) {
            return;
        }
        this._effect = null;

        const token = ++this.effectRequestToken;
        const canAttach = () =>
            token === this.effectRequestToken && cc.isValid(this.node, true) && cc.isValid(this.effectNode, true);
        const effect = await GameBoardEffect.showPooledPrefabEffect({
            parent: this.effectNode,
            prefabPath: ArtPath['FX_zhizhendonghua'].path,
            clipName: ArtPath['FX_zhizhendonghua'].clip,
            restart: true,
            canAttach,
        });
        if (!effect || !canAttach()) return;

        effect.setPosition(0, 0);
        effect.setScale(0.62, 0.62);
        this._effect = effect;
    }

    private onEffectModeChanged(): void {
        void this.initEffect();
    }

    public getRemainingTime(): number {
        return Math.max(0, this._deadline - PlayerManager.getInstance().getCurrentServerTime());
    }

    // 启动倒计时
    startTimer(): void {
        this.schedule(this.updateTime, 1);
    }

    // 停止倒计时
    stopTimer(): void {
        this.unschedule(this.updateTime);
    }

    private updateTime(): void {
        this.timeNode = this.node.getChildByName('timeNode').getChildByName('time');
        if (!this.timeNode) {
            return;
        }

        const remaining = this.getRemainingTime();
        const timeStr = util.formatTimeZ(remaining, false);
        UIUtil.setLabelString(this.timeNode, timeStr);

        if (remaining <= 0) {
            this.emitUI(this._callBack);
            this.stopTimer();
        }
    }

    protected onDestroy(): void {
        this.effectRequestToken++;
        GameBoardEffect.putPooledPrefabEffect(this._effect || undefined);
        this._effect = null;
        super.onDestroy();
        this.stopTimer();
    }
}
