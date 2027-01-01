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

type OrderCardRewardNode = cc.Node & {
    __orderViewportBusinessActive?: boolean;
};

type WalletFrenzyCardRewardTarget = {
    target: cc.Node;
    num: cc.Node;
    numScale: cc.Vec2;
    revealed: boolean;
};

export default class UIWalletFrenzyGame extends UIComponent {
    private static readonly BgEffectPath = ArtPath['FX_tongyongguang'].path;
    private static readonly RewardNumScaleDuration = 0.2;
    /** 倒计时/定时器管理（泡泡到期等） */
    /** 游戏运行数据，包含当前空投积分、空投档位等。 */
    gameModel: GameDataModel = DataManager.getInstance().getModel(ModelName.GameData) as GameDataModel;
    private bgEffectNode?: cc.Node;
    private closing = false;
    private skipCloseEffect = false;

    onLoad() {
        try {
            super.onLoad();
            const mask = this.getChildByUrl('mask');
            if (!mask || !this.getChildByUrl('time')?.getComponent(cc.Label)) {
                throw new Error('[UIWalletFrenzyGame] required mask node or time label is missing');
            }
            this.adaptUI();
            this.playEnterAction();
            mask.on(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
            this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.onskipBtnClick, this);
            this.addUIEventListener(UIEventName.UIGame_cardCarnivalTime, this._cardCarnivalTime, this);
            this.playBgEffect();
        } catch (error) {
            this.closeOnFailure(error);
        }
    }

    protected onDestroy(): void {
        this.getChildByUrl('mask')?.off(cc.Node.EventType.TOUCH_END, this.onskipBtnClick, this);
        this.clearBgEffect();
        super.onDestroy();
    }

    initData(data?: { skipCloseEffect?: boolean }) {
        this.skipCloseEffect = !!data?.skipCloseEffect;
    }

    start() {
        try {
            const carnivalTime = this.gameModel.cardCarnivalTimes;
            const currTime = this.gameModel.playerManager.getCurrentServerTime();
            const timeLabel = this.getChildByUrl('time')?.getComponent(cc.Label);
            if (!timeLabel) {
                throw new Error('[UIWalletFrenzyGame] time label became unavailable');
            }
            timeLabel.string = util.formatTimeZ(carnivalTime - currTime, false);
        } catch (error) {
            this.closeOnFailure(error);
        }
    }

    /** 卡包欢倒计时回调：更新剩余时间，到期后清理定时器并关闭弹窗。 */
    _cardCarnivalTime(data: { deadline: number; remaining: number }) {
        try {
            const timeData = this.gameModel.playerManager.idTimestamp;
            const timestampIds = timeData[data.deadline];
            if (!timestampIds) {
                return;
            }
            const cardTimerId = this.gameModel.playerManager.getItemTimerId(Items.CardCarnival);
            timestampIds.slice().forEach((element: string) => {
                if (element === cardTimerId) {
                    const time = Math.ceil(data.remaining);
                    const timeLabel = this.getChildByUrl('time')?.getComponent(cc.Label);
                    if (!timeLabel) {
                        throw new Error('[UIWalletFrenzyGame] time label became unavailable');
                    }
                    timeLabel.string = util.formatTimeZ(time, false);
                    if (time === 0) {
                        this.gameModel.playerManager.clearIdTimestamp([cardTimerId]);
                        this.onskipBtnClick();
                    }
                }
            });
        } catch (error) {
            this.closeOnFailure(error);
        }
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    private clearBgEffect() {
        GameBoardEffect.putPooledPrefabEffect(this.bgEffectNode);
        this.bgEffectNode = undefined;
    }

    private closeOnFailure(error: unknown) {
        console.error('[UIWalletFrenzyGame] closing after failure:', error);
        this.closing = true;
        if (UIManager.Instance.GetUIView(UIName.UIWalletFrenzyGame) === this.node) {
            UIManager.Instance.DestroyUIView(UIName.UIWalletFrenzyGame);
        }
    }

    private playBgEffect() {
        const effectRoot = this.getChildByUrl('effect');
        if (!effectRoot || !cc.isValid(effectRoot)) {
            throw new Error('[UIWalletFrenzyGame] background effect node is missing');
        }
        effectRoot.active = true;

        this.clearBgEffect();
        const canAttach = () => cc.isValid(this.node) && cc.isValid(effectRoot);
        GameBoardEffect.showPooledPrefabEffect({
            parent: effectRoot,
            prefabPath: UIWalletFrenzyGame.BgEffectPath,
            restart: true,
            canAttach,
        })
            .then(effectNode => {
                if (!effectNode) {
                    if (canAttach() && !GameBoardEffect.isPrefabEffectDisabled()) {
                        this.closeOnFailure(new Error('[UIWalletFrenzyGame] background effect could not be loaded'));
                    }
                    return;
                }
                if (!canAttach()) {
                    GameBoardEffect.putPooledPrefabEffect(effectNode);
                    return;
                }
                effectNode.setPosition(0, 0);
                effectNode.setSiblingIndex(effectRoot.children.length - 1);
                this.bgEffectNode = effectNode;
            })
            .catch(error => this.closeOnFailure(error));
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

    private getOrderCardRewardTargets() {
        const gameView = UIManager.Instance.GetUIView(UIName.UIGame);
        const orderGroup = this.getChildByPath(gameView, 'orderScroll/view/content/orderGroup');
        if (!orderGroup || !cc.isValid(orderGroup)) {
            return [] as WalletFrenzyCardRewardTarget[];
        }

        const targets: WalletFrenzyCardRewardTarget[] = [];
        orderGroup.children.forEach(orderNode => {
            const rewardCard = orderNode.getChildByName('rewardCard') as OrderCardRewardNode | null;
            if (!rewardCard || !cc.isValid(rewardCard)) {
                return;
            }
            const businessActive = rewardCard.__orderViewportBusinessActive ?? rewardCard.active;
            const target = rewardCard.getChildByName('icon');
            const num = rewardCard.getChildByName('num');
            if (!businessActive || !target || !num || !cc.isValid(target) || !cc.isValid(num)) {
                return;
            }
            const numScale = cc.v2(num.scaleX, num.scaleY);
            targets.push({ target, num, numScale, revealed: false });
        });
        return targets;
    }

    private getCenterInNode(parent: cc.Node) {
        const worldPos = this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        return parent.convertToNodeSpaceAR(worldPos);
    }

    private playCloseCardRewardFlyEffect() {
        const parent = UIManager.Instance.uiRoot;
        if (!parent || !cc.isValid(parent)) {
            return;
        }
        const targets = this.getOrderCardRewardTargets();
        if (targets.length <= 0) {
            return;
        }

        const revealRewardNum = (rewardTarget: WalletFrenzyCardRewardTarget) => {
            if (rewardTarget.revealed || !cc.isValid(rewardTarget.num, true)) {
                return;
            }
            rewardTarget.revealed = true;
            rewardTarget.num.active = true;
            cc.Tween.stopAllByTarget(rewardTarget.num);
            if (GameBoardEffect.isEffectDisabled()) {
                rewardTarget.num.setScale(rewardTarget.numScale.x, rewardTarget.numScale.y);
                return;
            }
            rewardTarget.num.setScale(0, 0);
            cc.tween(rewardTarget.num)
                .to(
                    UIWalletFrenzyGame.RewardNumScaleDuration,
                    {
                        scaleX: rewardTarget.numScale.x,
                        scaleY: rewardTarget.numScale.y,
                    },
                    { easing: 'backOut' },
                )
                .start();
        };
        const revealRemainingRewardNums = () => {
            targets.forEach(revealRewardNum);
        };

        try {
            const startPos = this.getCenterInNode(parent);
            targets.forEach(({ num, numScale }) => {
                cc.Tween.stopAllByTarget(num);
                num.active = false;
                num.setScale(numScale.x, numScale.y);
            });
            void UIFeedEffectUICtrl.play(parent, {
                targets: targets.map(item => item.target),
                flyEffectPath: ArtPath['FX_ssjg'].path,
                targetHitEffectPath: ArtPath['FX_tongyongtw'].path,
                startPos,
                flySoundId: SoundID.goHouse,
                targetHitSoundId: SoundID.shouqian,
                onTargetArrived: target => {
                    const rewardTarget = targets.find(item => item.target === target);
                    if (rewardTarget) {
                        revealRewardNum(rewardTarget);
                    }
                },
                onFinished: revealRemainingRewardNums,
            }).catch(error => {
                console.error('[UIWalletFrenzyGame] reward effect load failed:', error);
                revealRemainingRewardNums();
            });
        } catch (error) {
            revealRemainingRewardNums();
            throw error;
        }
    }

    /** 关闭卡包狂欢详情弹窗。 */
    onskipBtnClick() {
        if (this.closing) {
            return;
        }
        this.closing = true;
        try {
            SoundManager.Instance.PlaySound(SoundID.point);
            cc.Tween.stopAllByTarget(this.node);
            this.playCloseScaleAction(() => {
                try {
                    if (!this.skipCloseEffect) {
                        this.playCloseCardRewardFlyEffect();
                    }
                } catch (error) {
                    console.error('[UIWalletFrenzyGame] reward flight failed:', error);
                } finally {
                    UIManager.Instance.DestroyUIView(UIName.UIWalletFrenzyGame);
                }
            });
        } catch (error) {
            this.closeOnFailure(error);
        }
    }
}
