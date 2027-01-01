import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, SoundID, UIEventName, UIName } from '../../Constant';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { dailyresult } from '../../types';

export default class UIChallengeRewardUICtrl extends UIPop {
    private imgPrefab!: cc.Node;
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIChallengeReward);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    async initData(data: dailyresult) {
        this.AddButtonListener('Btn', this.onCloseClick, this);
        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = this.getChildByUrl('myImg/myImg').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
            }
        }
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

        this.getChildByUrl('goldNode/New Label').getComponent(cc.Label).string = `x${data['show'][0]['num']}`;
        this.getChildByUrl('LabelText').getComponent(cc.Label).string =
            `您与另外${data['member']}名获胜者一起分享最终奖励！`;
        this.imgPrefab = this.getChildByUrl('mainNode/item');
        this.getChildByUrl('mainNode').removeAllChildren();
        if (data['member'] > 0) {
            for (let i = 30; i < data['member'] + 30; i++) {
                const newNode = cc.instantiate(this.imgPrefab);
                const headSpriteFrame = PlayerManager.getInstance().getHeadSpriteFrame();
                if (headSpriteFrame[i]) {
                    const tex = LoadRemoteManager.getInstance().loadImage(headSpriteFrame[i]);
                    const img = newNode.getChildByName('item').getComponent(cc.Sprite);
                    const spriteFrame = new cc.SpriteFrame(tex);
                    img.spriteFrame = spriteFrame;
                }
                this.getChildByUrl('mainNode').addChild(newNode);
            }
        }
    }

    generateUniqueRandomByShuffle(count: number, min: number, max: number) {
        // 1. 创建包含min到max所有数字的数组
        const allNumbers = Array.from({ length: max - min + 1 }, (_, index) => index + min);

        // 2. 使用Fisher-Yates算法洗牌
        for (let i = allNumbers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allNumbers[i], allNumbers[j]] = [allNumbers[j], allNumbers[i]]; // 交换元素
        }

        // 3. 返回前count个数字
        return allNumbers.slice(0, count);
    }
    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.emitUI(UIEventName.UIWin_nextMap);
        this.closeSelf();
        UIManager.Instance.DestroyUIView(UIName.UIChallenge);
    }
}
