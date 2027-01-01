import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ServiceName } from '../../Config/Constant';
import type { IJsonService } from '../../Service/JsonService';
import UIAnimationUtil from '../Util/UIAnimationUtil';
import UIUtil from '../Util/UIUtil';

export default class UIMatchPairsRuleNodeUICtrl extends UIComponent {
    private id: number = 0;

    private bgNode!: cc.Node;
    private contentNode!: cc.Node;

    private nameNode!: cc.Node;
    private numNode!: cc.Node;

    onLoad() {
        super.onLoad();

        this.bgNode = this.getChildByUrl('bgNode');
        this.contentNode = this.getChildByUrl('contentNode');

        this.nameNode = this.getChildByUrl('contentNode/name');
        this.numNode = this.getChildByUrl('contentNode/num');
    }

    public initData(data: { id: number }): void {
        this.id = data.id;

        this.updateUI();
    }

    private updateUI(): void {
        const tbLotteryRuleData = ServiceLocator.get<IJsonService>(ServiceName.Json).getTbLotteryRuleData(this.id);
        if (!tbLotteryRuleData) {
            return;
        }

        this.updateName(tbLotteryRuleData.name);
        this.updateNum(tbLotteryRuleData.rule);
    }

    private updateName(name: string): void {
        if (!this.nameNode) {
            return;
        }

        UIUtil.setLabelString(this.nameNode, name);
    }

    private updateNum(num: number): void {
        if (!this.numNode) {
            return;
        }

        UIUtil.setLabelString(this.numNode, `+${num.toString()}`);
    }

    // 播放入场动画
    public playEnterAnimation(animationEnd?: () => void): void {
        const bgAnimation = UIAnimationUtil.playFadeScaleAnimationAsync({
            node: this.bgNode,
            initialScale: 0.7,
            steps: [
                {
                    scale: 1.5,
                    duration: 0.15,
                },
                {
                    scale: 1,
                    duration: 0.15,
                },
                {
                    scale: 1.3,
                    duration: 0.15,
                },
                {
                    scale: 1,
                    duration: 0.2,
                },
                {
                    scale: 1.2,
                    duration: 0.15,
                },
                {
                    scale: 1,
                    duration: 0.15,
                },
                {
                    scale: 1.1,
                    duration: 0.15,
                },
            ],
            delay: 0,
            startOpacity: 0,
            endOpacity: 255,
            fadeDuration: 0.15,
        });

        const contentAnimation = UIAnimationUtil.playFadeScaleAnimationAsync({
            node: this.contentNode,
            initialScale: 2,
            steps: [
                {
                    scale: 0.5,
                    duration: 0.15,
                },
                {
                    scale: 1.2,
                    duration: 0.15,
                },
                {
                    scale: 1.2,
                    duration: 0.15,
                },
                {
                    scale: 1,
                    duration: 0.15,
                },
                {
                    scale: 1.1,
                    duration: 0.15,
                },
            ],
            delay: 0,
            fadeDuration: 0.15,
        });

        Promise.all([bgAnimation, contentAnimation]).then(() => {
            if (!cc.isValid(this.node)) {
                return;
            }

            animationEnd?.();
        });
    }

    protected onDestroy(): void {
        super.onDestroy();

        cc.Tween.stopAllByTarget(this.bgNode);
        cc.Tween.stopAllByTarget(this.contentNode);
    }
}
