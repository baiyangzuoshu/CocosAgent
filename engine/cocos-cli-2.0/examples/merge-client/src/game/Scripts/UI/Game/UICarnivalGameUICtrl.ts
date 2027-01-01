import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { Items, SoundID, ModelName } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import { UIEventName } from '../../Config/UIEventName';
import DataManager from '../../Manager/DataManager';
import type GameDataModel from '../../DataModel/GameDataModel';
import GameBoardEffect from '../../Game/GameBoardEffect';
import UIFeedEffectUICtrl from './UIFeedEffectUICtrl';
import { ArtPath } from '../../Config/ArtPath';

/** 空投详情弹窗：展示空投积分进度、倒计时，并在满足条件时领取空投奖励。 */
export default class UICarnivalGameUICtrl extends UIComponent {
    private static readonly BgEffectPath = ArtPath['FX_tongyongguang'].path;
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private bgEffectNode?: cc.Node;
    private closing = false;
    private skipCloseEffect = false;
    callBack?: string;
    onLoad() {
        super.onLoad();
        this.adaptUI();
        this.playEnterAction();
        this.getChildByUrl('mask').on(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.addUIEventListener(UIEventName.UIGame_carnivalTime, this._carnivalTime, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
        this.playBgEffect();
    }

    protected onDestroy(): void {
        this.getChildByUrl('mask')?.off(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.clearBgEffect();
        super.onDestroy();
    }

    initData(data?: { skipCloseEffect?: boolean; callBack?: string }) {
        this.skipCloseEffect = !!data?.skipCloseEffect;
        this.callBack = data?.callBack;
    }

    start() {
        const carnivalTime = this.gameModel.carnivalTimes;
        const currTime = this.gameModel.playerManager.getCurrentServerTime();
        const time = carnivalTime - currTime;
        this.getChildByUrl('time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
    }

    /** 体力狂欢倒计时回调：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _carnivalTime(data: { deadline: number; remaining: number }) {
        const timeData = this.gameModel.playerManager.idTimestamp;
        const timestampIds = timeData[data.deadline];
        if (!timestampIds) {
            return;
        }
        const carnivalTimerId = this.gameModel.playerManager.getItemTimerId(Items.Carnival);
        timestampIds.slice().forEach((element: string) => {
            if (element === carnivalTimerId) {
                const time = Math.ceil(data.remaining);
                this.getChildByUrl('time').getComponent(cc.Label).string = util.formatTimeZ(time, false);
                if (time === 0) {
                    this.gameModel.playerManager.clearIdTimestamp([carnivalTimerId]);
                    this.onskipBtnClick();
                }
            }
        });
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private clearBgEffect() {
        GameBoardEffect.putPooledPrefabEffect(this.bgEffectNode);
        this.bgEffectNode = undefined;
    }

    private playBgEffect() {
        const effectRoot = this.getChildByUrl('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            return;
        }
        effectRoot.active = true;

        this.clearBgEffect();
        const canAttach = () => cc.isValid(this.node) && cc.isValid(effectRoot);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: UICarnivalGameUICtrl.BgEffectPath,
            restart: true,
            canAttach,
        }).then(effectNode => {
            if (!effectNode) {
                return;
            }
            if (!canAttach()) {
                GameBoardEffect.putPooledPrefabEffect(effectNode);
                return;
            }
            effectNode.setPosition(0, 0);
            effectNode.setSiblingIndex(effectRoot.children.length - 1);
            this.bgEffectNode = effectNode;
        });
    }

    private getChildByPath(root: cc.Node | undefined, path: string) {
        if (!root || !cc.isValid(root)) {
            return undefined;
        }
        return path.split('/').reduce((node: cc.Node | undefined, name: string) => {
            if (!node || !cc.isValid(node)) {
                return undefined;
            }
            return node.getChildByName(name) || undefined;
        }, root);
    }

    private getOrderPowerRewardTargets() {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getChildByPath(gameView, 'orderScroll/view/content/orderGroup');
        if (!orderGroup || !cc.isValid(orderGroup)) {
            return [] as cc.Node[];
        }
        return orderGroup.children
            .map(orderNode => this.getChildByPath(orderNode, 'rewardNode/rewardTili'))
            .filter(node => !!node && cc.isValid(node) && node.activeInHierarchy) as cc.Node[];
    }

    private getCenterInNode(parent: cc.Node) {
        const worldPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        return parent.convertToNodeSpaceAR(worldPos);
    }

    private playClosePowerRewardFlyEffect() {
        const parent = UIManager.Instance.uiRoot;
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        const targets = this.getOrderPowerRewardTargets();
        if (targets.length <= 0) {
            return;
        }
        UIFeedEffectUICtrl.play(parent, {
            targets,
            flyEffectPath: ArtPath['FX_ssjg'].path,
            startPos: this.getCenterInNode(parent),
            flySoundId: SoundID.goHouse,
            targetHitSoundId: SoundID.shouqian,
        });
    }

    /** 关闭体力狂欢详情弹窗。 */
    onskipBtnClick() {
        if (this.closing) {
            return;
        }
        this.closing = true;
        SoundManager.Instance.PlaySound(SoundID.point);
        this.playCloseScaleAction(() => {
            if (!this.skipCloseEffect) {
                this.playClosePowerRewardFlyEffect();
            }
            if (this.callBack) {
                this.emitUI(this.callBack);
            }
            UIManager.Instance.DestroyUIView(UIName.UICarnivalGame);
        });
    }
}
