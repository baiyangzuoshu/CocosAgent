import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIName } from '../../Config/UIName';
import { ServiceName, LayerZIndex } from '../../Config/Constant';
import MainAsset from '../../Main/MainAsset';
import MainTaskGuide from '../../Main/MainTaskGuide';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';
import UIUtil from '../../UI/Util/UIUtil';

const IdleGuideDelay = 3;

export default class TimeGuide extends cc.Component {
    private idleTime = 0;
    private loadToken = 0;
    private fingerRoot: cc.Node | null = null;
    private arrowRoot: cc.Node | null = null;
    private isGuideVisible = false;
    private playerManager: PlayerManager | null = null;

    protected onLoad(): void {
        this.playerManager = PlayerManager.getInstance();
        this.node.on(cc.Node.EventType.TOUCH_START, this.onUserOperation, this, true);
    }

    protected update(dt: number): void {
        if (!this.canShowGuide()) {
            if (this.idleTime > 0 || this.isGuideVisible) {
                this.resetGuide();
            }
            return;
        }

        if (this.isGuideVisible) {
            return;
        }

        this.idleTime += dt;
        if (this.idleTime >= IdleGuideDelay) {
            void this.showGuide();
        }
    }

    private onUserOperation(): void {
        this.resetGuide();
    }

    private canShowGuide(): boolean {
        const uiManager = UIManager.Instance;
        if (!uiManager || uiManager.hasPendingPopup()) {
            return false;
        }

        const guideOffLevel = Number(ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData()?.guideoff || 0);
        const playerLevel = Number(this.playerManager?.level || 0);
        if (guideOffLevel > 0 && playerLevel > guideOffLevel) {
            return false;
        }

        const mainTaskGuide = this.node.getComponent(MainTaskGuide);
        const upgradeTip = this.getNodeByPath('bottom/upgradeTip');
        return (
            UIUtil.isOnlyUIView(UIName.UIMain) &&
            !upgradeTip?.activeInHierarchy &&
            !UIManager.Instance.GetUIView(UIName.UIMainGuide) &&
            !UIManager.Instance.GetUIView(UIName.UIGuideCommon) &&
            !mainTaskGuide?.isGuideActive()
        );
    }

    private async showGuide(): Promise<void> {
        this.isGuideVisible = true;
        const token = ++this.loadToken;
        const target = this.getGuideTarget();
        if (!target) {
            this.resetGuide();
            return;
        }

        const isGameBtnTarget = target === this.getNodeByPath('bottom/gameBtn');
        let guideNode = isGameBtnTarget ? this.arrowRoot : this.fingerRoot;
        if (!guideNode || !cc.isValid(guideNode)) {
            guideNode = await this.loadGuideNode(
                isGameBtnTarget ? UIName.UIMainGuide : UIName.UIGuideCommon,
                isGameBtnTarget ? ['overlay', 'jiantou'] : ['fingerRoot'],
                isGameBtnTarget ? 'TimeGuideArrow' : 'TimeGuideFinger',
            );
            if (isGameBtnTarget) {
                this.arrowRoot = guideNode;
            } else {
                this.fingerRoot = guideNode;
            }
        }

        if (!guideNode || token !== this.loadToken || !this.canShowGuide() || !cc.isValid(target)) {
            if (token === this.loadToken) {
                this.resetGuide();
            }
            return;
        }

        const worldPos = target.convertToWorldSpaceAR(cc.v2(0, 0));
        const targetPos = this.node.convertToNodeSpaceAR(worldPos);
        guideNode.stopAllActions();
        cc.Tween.stopAllByTarget(guideNode);
        guideNode.active = true;
        if (isGameBtnTarget) {
            guideNode.scale = 0.9;
            guideNode.setPosition(targetPos.x - 120, targetPos.y + 120);
            cc.tween(guideNode)
                .repeatForever(cc.tween().by(0.55, { x: 40, y: -40 }).by(0.55, { x: -40, y: 40 }).delay(0.15))
                .start();
            return;
        }

        guideNode.setPosition(targetPos);
        UIUtil.playShouzhiScaleTween(guideNode.getChildByName('shouzhi'));
        UIUtil.playShouzhiLightQuanTween(guideNode.getChildByName('quan'));
    }

    private async loadGuideNode(prefabPath: string, nodePath: string[], nodeName: string): Promise<cc.Node | null> {
        const token = this.loadToken;
        const mainAsset = this.node.getComponent(MainAsset);
        const prefab = await mainAsset?.getPrefab(prefabPath);
        if (token !== this.loadToken || !prefab || !cc.isValid(this.node)) {
            return null;
        }

        const guideTemplate = cc.instantiate(prefab);
        let guideNode: cc.Node | null = guideTemplate;
        for (const name of nodePath) {
            guideNode = guideNode?.getChildByName(name) || null;
        }
        if (!guideNode) {
            guideTemplate.destroy();
            return null;
        }

        guideNode.removeFromParent(false);
        guideNode.parent = this.node;
        guideNode.name = nodeName;
        guideNode.zIndex = LayerZIndex.Max;
        guideTemplate.destroy();
        return guideNode;
    }

    private getGuideTarget(): cc.Node | null {
        const mainTaskBtn = this.getNodeByPath('bottom/main/mainTaskBtn');
        const red = mainTaskBtn?.getChildByName('red');
        if (mainTaskBtn?.activeInHierarchy && red?.activeInHierarchy) {
            return mainTaskBtn;
        }

        return this.getNodeByPath('bottom/gameBtn');
    }

    private getNodeByPath(path: string): cc.Node | null {
        let target: cc.Node | null = this.node;
        for (const name of path.split('/')) {
            target = target?.getChildByName(name) || null;
        }
        return target;
    }

    private resetGuide(): void {
        this.idleTime = 0;
        this.isGuideVisible = false;
        this.loadToken++;

        if (this.fingerRoot && cc.isValid(this.fingerRoot)) {
            UIUtil.stopShouzhiScaleTween(this.fingerRoot.getChildByName('shouzhi'));
            UIUtil.stopShouzhiLightQuanTween(this.fingerRoot.getChildByName('quan'));
            this.fingerRoot.active = false;
        }
        if (this.arrowRoot && cc.isValid(this.arrowRoot)) {
            this.arrowRoot.stopAllActions();
            cc.Tween.stopAllByTarget(this.arrowRoot);
            this.arrowRoot.active = false;
        }
    }

    protected onDestroy(): void {
        this.node.off(cc.Node.EventType.TOUCH_START, this.onUserOperation, this, true);
        this.loadToken++;
        if (this.fingerRoot && cc.isValid(this.fingerRoot)) {
            this.fingerRoot.destroy();
        }
        this.fingerRoot = null;
        if (this.arrowRoot && cc.isValid(this.arrowRoot)) {
            this.arrowRoot.destroy();
        }
        this.arrowRoot = null;
    }
}
