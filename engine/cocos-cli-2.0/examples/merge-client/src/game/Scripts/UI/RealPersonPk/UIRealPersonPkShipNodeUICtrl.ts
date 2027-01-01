import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { ArtPath } from '../../Config/ArtPath';
import { ModelName, SoundID } from '../../Config/Constant';
import type RealPersonPkDataModel from '../../DataModel/RealPersonPkDataModel';
import MainAsset from '../../Main/MainAsset';
import DataManager from '../../Manager/DataManager';
import UIUtil from '../Util/UIUtil';

export const RealPersonPkShipPrefabPath = {
    Self: ArtPath['Shuita_play'].path,
    Other: ArtPath['Shuita_npc'].path,
};

export const RealPersonPkShipEffectPath = {
    IdleWave: ArtPath['FX_sdjs4_sbw'].path,
    MoveToEndWave: ArtPath['FX_sdjs4_lhd'].path,
    ArriveEnd: ArtPath['FX_sdjs4_zdg'].path,
    MoveWave: ArtPath['FX_sdjs4_lhx'].path,
};

export interface RealPersonPkShipResources {
    selfShipPrefab?: cc.Prefab;
    otherShipPrefab?: cc.Prefab;
    idleWavePrefab?: cc.Prefab;
    moveWavePrefab?: cc.Prefab;
    moveToEndWavePrefab?: cc.Prefab;
    arriveEndPrefab?: cc.Prefab;
}

// 枚举状态
const ShipNodeState = {
    Idle: 0,
    Move: 1,
    MoveToEnd: 2,
};

export default class UIRealPersonPkShipNodeUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<RealPersonPkDataModel>(
        ModelName.RealPersonPkData,
    ) as RealPersonPkDataModel;
    private id: number = 0;
    private curScore: number = 0;
    private maxScore: number = 0;

    private scoreRootNode!: cc.Node;
    private scoreNode!: cc.Node;
    private otherScoreRootNode!: cc.Node;
    private myScoreRootNode!: cc.Node;

    private otherShipPrefab!: cc.Prefab;
    private selfShipPrefab!: cc.Prefab;
    private shipNode!: cc.Node;
    private roleRoot!: cc.Node;

    private moveToEndWavePrefab!: cc.Prefab;
    private moveToEndWaveNode!: cc.Node;
    private bigWaveRoot!: cc.Node;

    private moveWavePrefab!: cc.Prefab;
    private moveWaveNode!: cc.Node;
    private smallWaveRoot!: cc.Node;

    private arriveEndPrefab!: cc.Prefab;
    private arriveEndNode!: cc.Node;
    private arriveEndRoot!: cc.Node;

    private idleWavePrefab!: cc.Prefab;
    private idleWaveNode!: cc.Node;
    private bgWaveRoot!: cc.Node;

    private scoreTweenState: { ratio: number } | null = null;

    private readonly trackYBottom: number = -254.5;
    private readonly trackYTop: number = 128;
    private readonly reachEndBounceOffset: number = 18;
    private readonly reachEndBounceDuration: number = 0.12;

    private totalMoveTime: number = 1.5;

    private _isInit: boolean = false;

    private mainAsset!: MainAsset;
    private resources: RealPersonPkShipResources = {};
    private currentState: number = ShipNodeState.Idle;
    private moveWavePromise?: Promise<void>;
    private moveToEndWavePromise?: Promise<void>;
    private arriveEndPromise?: Promise<void>;

    onLoad() {
        super.onLoad();

        this.roleRoot = this.getChildByUrl('roleNode');
        this.bgWaveRoot = this.getChildByUrl('bgWaveNode');
        this.bigWaveRoot = this.getChildByUrl('bigWaveNode');
        this.smallWaveRoot = this.getChildByUrl('smallWaveNode');

        this.otherScoreRootNode = this.getChildByUrl('otherScoreNode');
        this.myScoreRootNode = this.getChildByUrl('myScoreNode');

        this.arriveEndRoot = this.getChildByUrl('arriveEndRoot');
    }

    public async initData(data: {
        id: number;
        curScore: number;
        maxScore: number;
        mainAsset?: MainAsset;
        resources?: RealPersonPkShipResources;
    }) {
        this.id = data.id;
        this.maxScore = data.maxScore;
        this.curScore = Math.min(data.curScore, this.maxScore);
        this.mainAsset = data.mainAsset || this.node.getComponent(MainAsset) || this.node.addComponent(MainAsset);
        this.resources = data.resources || {};

        if (!this._isInit) {
            this._isInit = true;
            this.node.scale = 0;
            await this.initUI();
            this.updateScore();
            this.node.y = this.scoreToY(this.curScore, this.maxScore);
            this.node.scale = 1;
        }
    }

    private async initUI() {
        await this.ensureCorePrefabs();
        if (!cc.isValid(this.node)) {
            return;
        }
        this.initScore();
        this.initShip();
        this.initMoveWave();
        this.initIdleWave();

        this.updateShipState(ShipNodeState.Idle);
    }

    private initMoveToEndWave() {
        if (this.moveToEndWaveNode || !this.moveToEndWavePrefab) {
            return;
        }

        const moveToEndWaveNode = cc.instantiate(this.moveToEndWavePrefab);
        if (moveToEndWaveNode) {
            this.moveToEndWaveNode = moveToEndWaveNode;
            moveToEndWaveNode.parent = this.bigWaveRoot;
            this.moveToEndWaveNode?.getComponent(cc.Animation)?.play(ArtPath['FX_sdjs4_lhd'].path);
            this.refreshEffectVisibility();
        }
    }

    private initMoveWave() {
        if (this.moveWaveNode || !this.moveWavePrefab) {
            return;
        }

        const moveWaveNode = cc.instantiate(this.moveWavePrefab);
        if (moveWaveNode) {
            this.moveWaveNode = moveWaveNode;
            moveWaveNode.parent = this.smallWaveRoot;
            moveWaveNode.getComponent(cc.Animation)?.play(ArtPath['FX_sdjs4_lhx'].clip);
            this.refreshEffectVisibility();
        }
    }

    private initIdleWave() {
        if (this.idleWaveNode || !this.idleWavePrefab) {
            return;
        }

        const idleWaveNode = cc.instantiate(this.idleWavePrefab);
        if (idleWaveNode) {
            this.idleWaveNode = idleWaveNode;
            idleWaveNode.parent = this.bgWaveRoot;
            idleWaveNode.getComponent(cc.Animation)?.play(ArtPath['FX_sdjs4_sbw'].clip);
            this.refreshEffectVisibility();
        }
    }

    private initShip() {
        this.roleRoot.removeAllChildren();
        const shipPrefab = this.isSelf() ? this.selfShipPrefab : this.otherShipPrefab;
        if (!shipPrefab) {
            return;
        }

        const ship = cc.instantiate(shipPrefab);
        if (ship) {
            ship.parent = this.roleRoot;
            this.shipNode = ship;
        }
    }

    private updateShipState(state: number) {
        this.currentState = state;
        if (state === ShipNodeState.Move || state === ShipNodeState.MoveToEnd) {
            void this.ensureMoveWave();
        }
        if (state === ShipNodeState.MoveToEnd) {
            void this.ensureMoveToEndWave();
        }

        switch (state) {
            case ShipNodeState.Idle:
                this.playShipIdleAnimation();
                break;
            case ShipNodeState.Move:
                this.playShipMoveAnimation();
                break;
            case ShipNodeState.MoveToEnd:
                this.playShipMoveAnimation();
                break;
        }
        this.refreshEffectVisibility();
    }

    private refreshEffectVisibility(): void {
        if (this.idleWaveNode && cc.isValid(this.idleWaveNode)) {
            this.idleWaveNode.active = this.currentState === ShipNodeState.Idle;
        }
        if (this.moveWaveNode && cc.isValid(this.moveWaveNode)) {
            this.moveWaveNode.active =
                this.currentState === ShipNodeState.Move || this.currentState === ShipNodeState.MoveToEnd;
        }
        if (this.moveToEndWaveNode && cc.isValid(this.moveToEndWaveNode)) {
            this.moveToEndWaveNode.active = this.currentState === ShipNodeState.MoveToEnd;
        }
    }

    private updateScore() {
        UIUtil.setLabelString(this.scoreNode, this.curScore.toString());
    }

    public playEnterAnimation(endCallback?: () => void): void {
        if (!this.node || !cc.isValid(this.node)) {
            endCallback?.();
            return;
        }

        if (this.scoreRootNode) {
            this.scoreRootNode.scale = 0;
        }

        const originY = this.node.y;
        cc.Tween.stopAllByTarget(this.node);
        this.node.y = originY;
        cc.tween(this.node)
            .call(() => {
                this.updateShipState(ShipNodeState.Move);
            })
            .to(0.2, { y: originY - 120 }, { easing: 'sineOut' })
            .to(0.2, { y: originY }, { easing: 'sineOut' })
            .call(() => {
                this.updateShipState(ShipNodeState.Idle);
                this.playScoreEnterAnimation(endCallback);
            })
            .start();
    }

    private playScoreEnterAnimation(endCallback?: () => void): void {
        if (!this.scoreRootNode || !cc.isValid(this.scoreRootNode)) {
            endCallback?.();
            return;
        }

        cc.Tween.stopAllByTarget(this.scoreRootNode);
        cc.tween(this.scoreRootNode)
            .delay(0.1)
            .to(0.2, { scale: 1 }, { easing: 'backOut' })
            .call(() => {
                endCallback?.();
            })
            .start();
    }

    private getCurrentLabelScore(): number {
        const label = this.scoreNode?.getComponent(cc.Label) || (this.scoreNode?.getComponent(cc.Label) as cc.Label);
        const labelScore = label ? parseInt(label.string, 10) : NaN;
        return isNaN(labelScore) ? this.curScore : labelScore;
    }

    // 播放ship待机动画
    private playShipIdleAnimation() {
        this.shipNode?.getComponent(cc.Animation)?.play('stdj');
    }

    // 播放ship移动动画
    private playShipMoveAnimation() {
        this.shipNode?.getComponent(cc.Animation)?.play('styy');
    }

    private initScore() {
        const isSelf = this.isSelf();
        this.otherScoreRootNode.active = !isSelf;
        this.myScoreRootNode.active = isSelf;

        this.scoreRootNode = isSelf ? this.myScoreRootNode : this.otherScoreRootNode;
        this.scoreNode = this.getChildByUrl(isSelf ? 'myScoreNode/score' : 'otherScoreNode/score');
    }

    private async ensureCorePrefabs(): Promise<void> {
        const [otherShipPrefab, selfShipPrefab, moveWavePrefab, idleWavePrefab] = await Promise.all([
            this.resources.otherShipPrefab || this.mainAsset.getPrefab(RealPersonPkShipPrefabPath.Other),
            this.resources.selfShipPrefab || this.mainAsset.getPrefab(RealPersonPkShipPrefabPath.Self),
            this.resources.moveWavePrefab || this.mainAsset.getPrefab(RealPersonPkShipEffectPath.MoveWave),
            this.resources.idleWavePrefab || this.mainAsset.getPrefab(RealPersonPkShipEffectPath.IdleWave),
        ]);

        if (otherShipPrefab) {
            this.otherShipPrefab = otherShipPrefab;
        }
        if (selfShipPrefab) {
            this.selfShipPrefab = selfShipPrefab;
        }
        if (moveWavePrefab) {
            this.moveWavePrefab = moveWavePrefab;
        }
        if (idleWavePrefab) {
            this.idleWavePrefab = idleWavePrefab;
        }
    }

    private ensureMoveWave(): Promise<void> {
        if (this.moveWaveNode) {
            return Promise.resolve();
        }
        if (!this.moveWavePromise) {
            this.moveWavePromise = this.ensureEffectPrefab('moveWavePrefab', RealPersonPkShipEffectPath.MoveWave, () =>
                this.initMoveWave(),
            );
        }
        return this.moveWavePromise;
    }

    private ensureMoveToEndWave(): Promise<void> {
        if (this.moveToEndWaveNode) {
            return Promise.resolve();
        }
        if (!this.moveToEndWavePromise) {
            this.moveToEndWavePromise = this.ensureEffectPrefab(
                'moveToEndWavePrefab',
                RealPersonPkShipEffectPath.MoveToEndWave,
                () => this.initMoveToEndWave(),
            );
        }
        return this.moveToEndWavePromise;
    }

    private ensureArriveEnd(): Promise<void> {
        if (this.arriveEndPrefab) {
            return Promise.resolve();
        }
        if (!this.arriveEndPromise) {
            this.arriveEndPromise = this.ensureEffectPrefab(
                'arriveEndPrefab',
                RealPersonPkShipEffectPath.ArriveEnd,
                () => undefined,
            );
        }
        return this.arriveEndPromise;
    }

    private async ensureEffectPrefab(
        key: 'moveWavePrefab' | 'moveToEndWavePrefab' | 'arriveEndPrefab',
        path: string,
        onReady: () => void,
    ): Promise<void> {
        const prefab = this.resources[key] || (await this.mainAsset.getPrefab(path));
        if (!prefab || !cc.isValid(this.node)) {
            return;
        }

        this[key] = prefab;
        onReady();
    }

    private isSelf(): boolean {
        return this.id > 0 && this.id === this.model.getMyRoleId();
    }

    public _resetEffectParticles(node: cc.Node): void {
        node.getComponentsInChildren(cc.ParticleSystem).forEach(ps => {
            ps.stopSystem();
            ps.resetSystem();
        });
    }

    private scoreToY(score: number, maxScore: number): number {
        const t = maxScore <= 0 ? 0 : Math.min(1, Math.max(0, score / maxScore));
        return this.trackYBottom + t * (this.trackYTop - this.trackYBottom);
    }

    private stopScoreTweens(): void {
        if (this.scoreTweenState) {
            cc.Tween.stopAllByTarget(this.scoreTweenState);
            this.scoreTweenState = null;
        }
        cc.Tween.stopAllByTarget(this.node);
    }

    public playScoreAnimation(score: number, endCallback?: () => void) {
        score = Math.max(0, Math.min(score, this.maxScore));
        const startScore = this.getCurrentLabelScore();

        this.stopScoreTweens();

        if (startScore === score) {
            this.curScore = score;
            this.node.y = this.scoreToY(score, this.maxScore);
            UIUtil.setLabelString(this.scoreNode, score.toString());
            endCallback?.();
            return;
        }

        const isMoveToEnd = score >= this.maxScore;
        this.updateShipState(isMoveToEnd ? ShipNodeState.MoveToEnd : ShipNodeState.Move);
        if (this.isSelf() && score > startScore) {
            SoundManager.Instance.PlaySound(SoundID.waterMove);
        }

        const duration = (this.totalMoveTime * Math.abs(startScore - score)) / this.maxScore;

        // 计算坐标
        const y = this.scoreToY(score, this.maxScore);
        const tween = cc.tween(this.node).to(duration, { y });

        if (isMoveToEnd) {
            const bounceY = Math.max(this.trackYBottom, y + this.reachEndBounceOffset);
            tween
                .call(() => {
                    this.playArriveEndAnimation();
                })
                .to(this.reachEndBounceDuration, { y: bounceY })
                .to(this.reachEndBounceDuration, { y });
        }

        this.scoreTweenState = { ratio: 0 };
        cc.tween(this.scoreTweenState)
            .to(
                duration,
                { ratio: 1 },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const nextRatio = start + (end - start) * ratio;
                        const currentScore = Math.round(startScore + (score - startScore) * nextRatio);
                        UIUtil.setLabelString(this.scoreNode, currentScore.toString());
                        return nextRatio;
                    },
                },
            )
            .call(() => {
                UIUtil.setLabelString(this.scoreNode, score.toString());
                this.scoreTweenState = null;
            })
            .start();

        tween
            .call(() => {
                this.curScore = score;
                this.updateShipState(ShipNodeState.Idle);
            })
            .call(() => {
                endCallback?.();
            })
            .start();
    }

    private async playArriveEndAnimation() {
        if (this.isSelf()) {
            SoundManager.Instance.PlaySound(SoundID.waterSplash);
            SoundManager.Instance.PlaySound(SoundID.waterFinishShort);
        }
        await this.ensureArriveEnd();
        if (!cc.isValid(this.node)) {
            return;
        }
        if (!this.arriveEndPrefab) {
            return;
        }

        if (!this.arriveEndNode) {
            const arriveEndNode = cc.instantiate(this.arriveEndPrefab);
            if (arriveEndNode) {
                this.arriveEndNode = arriveEndNode;
                arriveEndNode.parent = this.arriveEndRoot;
                arriveEndNode.getComponent(cc.Animation)?.play(ArtPath['FX_sdjs4_zdg'].clip);
            }
        }

        this.arriveEndNode.getComponent(cc.Animation)?.play(ArtPath['FX_sdjs4_zdg'].clip);
    }

    protected onDestroy(): void {
        this.stopScoreTweens();
        super.onDestroy();
    }
}
