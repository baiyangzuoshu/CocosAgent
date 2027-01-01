import { UIEventName } from '../../Config/UIEventName';
import { EventManager } from '../../../FrameWork/manager/EventManager';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ServiceName } from '../../Config/Constant';
import UIUtil from '../Util/UIUtil';
import type { default as RedPointManager, RedPointChangeData } from '../../../FrameWork/manager/RedPointManager';

export default class RedPointBadgeUICtrl extends cc.Component {
    private redPointKey: string = '';
    private baseScale = 1;
    private baseScaleInitialized = false;
    private readonly onRedPointChangedBound = this.onRedPointChanged.bind(this);

    public static regist(root: cc.Node, name: string): void {
        let redPointCtrl = root.getComponent(RedPointBadgeUICtrl);
        if (!redPointCtrl) {
            redPointCtrl = root.addComponent(RedPointBadgeUICtrl);
        }

        redPointCtrl.setRedPointKey(name);
    }

    onLoad(): void {
        EventManager.getInstance().on(UIEventName.RedPointChanged, this.onRedPointChangedBound, this);
    }

    onDestroy(): void {
        EventManager.getInstance().off(UIEventName.RedPointChanged, this.onRedPointChangedBound, this);
        UIUtil.stopRedJumpAnimation(this.node);
    }

    private setRedPointKey(key: string): void {
        this.ensureBaseScale();
        this.redPointKey = key || '';
        this.refresh();
    }

    private ensureBaseScale(): void {
        if (this.baseScaleInitialized) {
            return;
        }

        this.baseScale = this.node.scale;
        this.baseScaleInitialized = true;
    }

    public refresh(): void {
        if (!cc.isValid(this.node)) {
            return;
        }

        const value = this.redPointKey
            ? ServiceLocator.get<RedPointManager>(ServiceName.RedPoint).getValue(this.redPointKey)
            : 0;
        const numLabel = this.node.getChildByName('num')?.getComponent(cc.Label);
        if (numLabel) {
            numLabel.string = value.toString();
        }

        const show = value > 0;
        if (show) {
            this.node.active = true;
            UIUtil.playRedJumpAnimation(this.node, this.baseScale);
        } else {
            UIUtil.stopRedJumpAnimation(this.node);
            this.node.active = false;
        }
    }

    private onRedPointChanged(data: RedPointChangeData): void {
        if (!data || data.key !== this.redPointKey) {
            return;
        }

        this.refresh();
    }
}
