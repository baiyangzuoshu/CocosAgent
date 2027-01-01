import { UIComponent } from '../../../FrameWork/ui/UIComponent';

export const CoinRaceRoadNodeStyle = {
    Style1: 1,
    Style2: 2,
};

interface CoinRaceRoadNodeStyleConfig {
    unselected: string;
    selected: string;
}

const RoadNodeStyleConfigMap: { [style: number]: CoinRaceRoadNodeStyleConfig } = {
    [CoinRaceRoadNodeStyle.Style1]: {
        unselected: 'jbjs_icon_gk_m02',
        selected: 'jbjs_icon_gk_m01',
    },
    [CoinRaceRoadNodeStyle.Style2]: {
        unselected: 'jbjs_icon_gk_s02',
        selected: 'jbjs_icon_gk_s01',
    },
};

export default class UICoinRaceRoadNodeUICtrl extends UIComponent {
    private style: number = CoinRaceRoadNodeStyle.Style2;
    private isSelected: boolean = false;
    private isJumpAnimating: boolean = false;

    private roadSprite!: cc.Sprite;
    private roadNode!: cc.Node;
    private spriteFrames!: { [key: string]: cc.SpriteFrame };

    private _isDataReady = false;
    private _isViewReady = false;

    onLoad(): void {
        super.onLoad();

        this.roadSprite = this.getChildByUrl('root/road').getComponent(cc.Sprite);
        this.roadNode = this.getChildByUrl('root/road');

        this._isViewReady = true;
        this.refreshUI();
    }

    public initData(data: {
        style: number;
        isSelected: boolean;
        spriteFrames: { [key: string]: cc.SpriteFrame };
    }): void {
        this.style = data.style;
        this.isSelected = data.isSelected;
        this.spriteFrames = data.spriteFrames;

        this._isDataReady = true;
        this.refreshUI();
    }

    private refreshUI(): void {
        if (!this._isDataReady || !this._isViewReady) {
            return;
        }

        this.updateRoad();
    }

    public updateSelected(isSelected: boolean): void {
        if (this.isSelected === isSelected) {
            return;
        }

        this.isSelected = isSelected;
        this.refreshUI();
    }

    public playJumpAnimation(selectedDelay: number = 0.1, onFinished?: () => void): void {
        if (this.isJumpAnimating) {
            onFinished?.();
            return;
        }

        if (!this.roadNode || !cc.isValid(this.roadNode)) {
            this.updateSelected(true);
            onFinished?.();
            return;
        }

        this.isJumpAnimating = true;
        const updateSelected = () => {
            if (this.node && cc.isValid(this.node)) {
                this.updateSelected(true);
            }
        };
        const delay = Math.max(0, selectedDelay);
        if (delay <= 0) {
            updateSelected();
        } else {
            this.scheduleOnce(updateSelected, delay);
        }

        const scaleX = this.roadNode.scaleX;
        const scaleY = this.roadNode.scaleY;
        cc.Tween.stopAllByTarget(this.roadNode);
        cc.tween(this.roadNode)
            .to(0.1, {
                scaleX: scaleX * 1.2,
                scaleY: scaleY * 0.7,
            })
            .to(0.1, {
                scaleX,
                scaleY,
            })
            .call(() => {
                this.isJumpAnimating = false;
                onFinished?.();
            })
            .start();
    }

    private updateRoad(): void {
        if (!this.roadSprite) {
            return;
        }

        const styleConfig = RoadNodeStyleConfigMap[this.style];
        if (!styleConfig) {
            return;
        }

        const spriteName = this.isSelected ? styleConfig.selected : styleConfig.unselected;
        const spriteFrame = this.spriteFrames?.[spriteName];
        if (spriteFrame) {
            this.roadSprite.spriteFrame = spriteFrame;
        }
    }
}
