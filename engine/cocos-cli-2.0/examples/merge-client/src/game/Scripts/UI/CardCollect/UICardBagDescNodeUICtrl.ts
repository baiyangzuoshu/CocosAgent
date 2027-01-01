import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { PlistConfig } from '../../Config/PlistConfig';
import { ServiceName } from '../../Config/Constant';
import type { IJsonService } from '../../Service/JsonService';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UILabelText from '../Util/UILabelText';
import UIUtil from '../Util/UIUtil';

export default class UICardBagDescNodeUICtrl extends UIComponent {
    private cardBag!: cc.Sprite;
    private numLabelNode!: cc.Node;
    private descLabelNode!: cc.Node;
    private starNode!: cc.Node;

    onLoad() {
        super.onLoad();

        this.cardBag = this.getChildByUrl('cardBag').getComponent(cc.Sprite);
        this.numLabelNode = this.getChildByUrl('numNode/num');
        this.descLabelNode = this.getChildByUrl('desc');
        this.starNode = this.getChildByUrl('starNode');
    }

    public initData(data: { id: number }): void {
        const cfg = ServiceLocator.get<IJsonService>(ServiceName.Json).getTBCardRuleData(data.id);
        if (cfg) {
            this.updateCardBag(cfg.res);
            this.updateNum(cfg.count);

            const fixReward = cfg.fix_reward[0];
            if (fixReward) {
                this.updateDesc(fixReward.num);
                this.updateStar(fixReward.id);
            }
        }
    }

    private updateCardBag(res: string): void {
        if (!this.cardBag || !cc.isValid(this.cardBag)) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            res,
            PlistConfig.cardCollectBag.name,
        );
        if (spriteFrame) {
            this.cardBag.spriteFrame = spriteFrame;
        }
    }

    private updateNum(num: number): void {
        if (!this.numLabelNode || !cc.isValid(this.numLabelNode)) {
            return;
        }

        UIUtil.setLabelString(this.numLabelNode, UILabelText.formatQuantity(num));
    }

    private updateDesc(num: number): void {
        if (!this.descLabelNode || !cc.isValid(this.descLabelNode)) {
            return;
        }

        UIUtil.setLabelString(this.descLabelNode, `至少包含${num}张此等级的卡：`);
    }

    private updateStar(star: number): void {
        if (!this.starNode || !cc.isValid(this.starNode)) {
            return;
        }

        const children = this.starNode.children;

        for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (!child || !cc.isValid(child)) {
                continue;
            }
            child.active = i < star;
        }
    }
}
