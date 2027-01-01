import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { ArtPath, BundleName, UIEventName } from '../Constant';
import { BlockManager } from '../Manager/BlockManager';
import PlayerManager from '../Manager/PlayerManager';

export default class GameGuide extends UIComponent {
    newNode!: cc.Node;
    onLoad(): void {
        super.onLoad();
        this.newNode = this.node.getChildByName('new');
        this.newNode.active = false;
        this.addUIEventListener(UIEventName.startGuide, this.startGuide, this);
        this.addUIEventListener(UIEventName.start35Guide, this.start35Guide, this);
    }

    startGuide() {
        if (1 === PlayerManager.getInstance().getMapID() || 5 === PlayerManager.getInstance().getMapID()) {
            this.newNode.active = true;
            const id = 1 === PlayerManager.getInstance().getMapID() ? 0 : 9126;
            const block = BlockManager.getInstance().getBlockByID(id);
            util.Log(id, block);
            if (!block) return;

            this.registerTouchEvent();
            const diff = 1 === PlayerManager.getInstance().getMapID() ? cc.v2(236, 118) : cc.v2(59, -59);
            if (5 === PlayerManager.getInstance().getMapID()) {
                //this.newNode.removeAllChildren();
            }
            this.showGuide(block.convertToWorldSpaceAR(diff));
        }
    }

    start35Guide() {
        if (35 === PlayerManager.getInstance().getMapID()) {
            this.newNode.active = true;
            const id = 2466;
            const block = BlockManager.getInstance().getBlockByID(id);
            util.Log(id, block);
            if (!block) return;

            this.registerTouchEvent();
            const diff = cc.v2(59, -59);

            this.showGuide(block.convertToWorldSpaceAR(diff));
        }
    }

    registerTouchEvent(): void {
        this.newNode.active = true;
        this.newNode.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    nodeTouchStartEvent(): boolean {
        this.newNode.active = false;
        if (this.newNode.getChildByName('FX_ui_shouzhi')) {
            this.newNode.getChildByName('FX_ui_shouzhi').removeFromParent();
        }
        return false;
    }

    showGuide(worldPos: cc.Vec2) {
        this.playFX_ui_shouzhi(worldPos);
    }

    async playFX_ui_shouzhi(worldPos: cc.Vec2) {
        const nodePos = this.newNode.convertToNodeSpaceAR(worldPos);
        const jiantou = this.newNode.getChildByName('jiantou');
        let moveBy = 1 === PlayerManager.getInstance().getMapID() ? cc.v2(0, 236) : cc.v2(118, 0);

        if (1 === PlayerManager.getInstance().getMapID()) {
            this.newNode.getChildByName('tip1').active = true;
            this.newNode.getChildByName('tip5').active = false;
            jiantou.setPosition(cc.v2(nodePos.x, nodePos.y + 118));
        } else if (5 === PlayerManager.getInstance().getMapID()) {
            jiantou.rotation = 90;
            jiantou.scale = 0.7;
            this.newNode.getChildByName('tip1').active = false;
            this.newNode.getChildByName('tip5').active = true;
            jiantou.setPosition(cc.v2(nodePos.x, nodePos.y + 59));
        } else if (35 === PlayerManager.getInstance().getMapID()) {
            this.newNode.getChildByName('tip1').active = false;
            this.newNode.getChildByName('tip5').active = false;
            jiantou.setPosition(cc.v2(nodePos.x, nodePos.y + 118));
            moveBy = cc.v2(0, 118);
        }

        const FX_ui_shouzhi = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_shouzhi,
            cc.Prefab,
        )) as cc.Prefab;
        const fx = cc.instantiate(FX_ui_shouzhi);
        fx.parent = this.newNode;
        fx.setPosition(cc.v2(nodePos.x, nodePos.y));
        fx.getComponent(cc.Animation).play('shouzhi');
        fx.getComponent(cc.Animation).on(
            'finished',
            () => {
                cc.tween(fx)
                    .to(0.8, { position: cc.v3(nodePos.x + moveBy.x, nodePos.y + moveBy.y) })
                    .call(() => {
                        fx.removeFromParent();
                        this.playFX_ui_shouzhi(worldPos);
                    })
                    .start();
            },
            this,
        );
    }
}
