import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, SoundID, UIControllerName, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';

export default class UIChallengeLoadingUICtrl extends UIPop {
    private num = 0;
    private ranNum: number[] = [];
    private animation!: cc.Node;
    private animationChildrenNum = 0;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeLoading);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    async start() {
        this.AddButtonListener('Btn', this.onClick, this);
        this.getChildByUrl('Btn').active = false;
        const time = 0.05;
        this.schedule(this.random, time);
        this.animation = this.getChildByUrl('animation');

        const _node = this.getChildByUrl(`xx`);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_xingxing',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;
        const view = cc.instantiate(prefab);
        const prefab2 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_gang',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab2) return;
        const view2 = cc.instantiate(prefab2);
        view2.parent = _node;
        view.parent = _node;

        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const newNode: cc.Node = new cc.Node();
                const img = newNode.addComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                img.node.width = 112;
                img.node.height = 112;
                img.spriteFrame = spriteFrame;
                this.animation.getChildByName(`1`).addChild(newNode);
            }
        }
        this.animation.children.forEach((v: cc.Node, i: number) => {
            if (v.name === '1') {
                return;
            }
            const newNode: cc.Node = new cc.Node();
            const img = newNode.addComponent(cc.Sprite);
            const headSpriteFrame = PlayerManager.getInstance().getHeadSpriteFrame();
            if (headSpriteFrame[i]) {
                const tex = LoadRemoteManager.getInstance().loadImage(headSpriteFrame[i]);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.sizeMode = cc.Sprite.SizeMode.CUSTOM;
                img.node.width = 82;
                img.node.height = 82;
                img.spriteFrame = spriteFrame;
            }
            v.addChild(newNode);
        });
        this.schedule(this.animationFun, time);
        this.ranNum.length = 0;
        // const anim = animation.children[i].getComponent(cc.Animation);
        // anim.play();
    }

    animationFun() {
        if (this.animationChildrenNum === this.animation.children.length) {
            this.unschedule(this.animationFun);
            return;
        }
        this.animationChildrenNum++;
        const thisNode = this.animation.getChildByName(`${this.animationChildrenNum}`);
        thisNode.active = true;
        const yy = thisNode.y;
        cc.tween(thisNode)
            .to(0.1, { scale: 0.9, y: thisNode.y - 10 })
            .to(0.1, { scale: 1.2, y: thisNode.y + 10 })
            .to(0.2, { scale: 1, y: yy })
            .start();
    }
    async random() {
        if (this.num >= 100) {
            this.unschedule(this.random);
            this.getChildByUrl('Btn').active = true;
            const _node = this.getChildByUrl(`LabelText2`);
            const prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                'Art/prefab/FX_ui_zhaxingxing',
                cc.Prefab,
            )) as cc.Prefab;
            if (!prefab) return;
            const view = cc.instantiate(prefab);
            view.parent = _node;
            return;
        }
        const randomNum = Math.ceil(Math.random() * 10);
        this.num = randomNum + this.num >= 100 ? 100 : randomNum + this.num;
        this.getChildByUrl('LabelText2').getComponent('cc.Label').string = `${this.num}/100`;
    }

    onClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.onCloseClick();
        this.emitUI(UIControllerName.UIController_uiChallenge, 'fromMain');
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }
}
