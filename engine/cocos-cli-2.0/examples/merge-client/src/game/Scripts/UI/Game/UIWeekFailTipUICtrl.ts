import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundID } from '../../Config/Constant';
import { ArtPath } from '../../Config/ArtPath';
import { UIName } from '../../Config/UIName';
import GameBoardEffect from '../../Game/GameBoardEffect';
import { UIEventName } from '../../Config/UIEventName';

/** 道具/棋子详情弹窗：展示同系列等级、来源生成器、可产出物和新解锁内容。 */
export default class UIWeekFailTipUICtrl extends UIComponent {
    private static readonly FailEffectPath = ArtPath['FX_zhuazi'].path;
    private static readonly FailEffectClip = ArtPath['FX_zhuazi'].clip;
    private closing = false;

    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.playFailEffect();
    }

    protected onDestroy(): void {
        this.getChildByUrl('mask')?.off(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.closing = true;
        this.stopFailEffect();
        super.onDestroy();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private playFailEffect() {
        const effectRoot = this.getChildByUrl('bg/effect');
        GameBoardEffect.playPooledPrefabAnimation({
            owner: this,
            parent: effectRoot,
            prefabPath: UIWeekFailTipUICtrl.FailEffectPath,
            clipName: UIWeekFailTipUICtrl.FailEffectClip,
            onFinished: () => this.closePopup(),
            fallbackDuration: 1.2,
            speed: 1,
            canPlay: () => !this.closing && cc.isValid(this.node) && !!effectRoot && cc.isValid(effectRoot),
            retainInAllModes: true,
        });
    }

    private stopFailEffect() {
        GameBoardEffect.stopPooledPrefabAnimation(this.getChildByUrl('bg/effect'), UIWeekFailTipUICtrl.FailEffectPath);
    }

    private closePopup() {
        if (this.closing || !cc.isValid(this.node)) {
            return;
        }
        this.closing = true;
        this.stopFailEffect();
        const closeNode = this.node;
        cc.Tween.stopAllByTarget(closeNode);
        this.playCloseScaleAction(() => {
            UIManager.Instance.DestroyUIView(UIName.UIWeekFailTip);
            if (cc.isValid(closeNode)) {
                closeNode.destroy();
            }
        }, closeNode);
    }

    /** 关闭详情弹窗并销毁节点。 */
    onskipBtnClick() {
        if (this.closing) {
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closePopup();
    }
}
