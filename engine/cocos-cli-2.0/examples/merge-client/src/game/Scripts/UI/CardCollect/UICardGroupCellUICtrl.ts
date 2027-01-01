import { ServiceName, ModelName } from '../../Config/Constant';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { UIControllerName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { ISpriteAtlasService } from '../../Service/SpriteAtlasService';
import UICommonNewUICtrl from '../Common/UICommonNewUICtrl';
import DataManager from '../../Manager/DataManager';
import type CardCollectDataModel from '../../DataModel/CardCollectDataModel';
import UIUtil from '../Util/UIUtil';

export const enum UICardGroupCellStyle {
    Default = 0,
    Detail = 1,
    Reward = 2,
}

interface UICardGroupCellStyleConfig {
    nameColor: string;
    nameBgPosition: { x: number; y: number };
    namePosition: { x: number; y: number };
}

const UICardGroupCellStyleConfigMap: { [style: number]: UICardGroupCellStyleConfig } = {
    [UICardGroupCellStyle.Default]: {
        nameColor: '#C77945',
        nameBgPosition: { x: 1, y: -81.5 },
        namePosition: { x: 1, y: -76.5 },
    },
    [UICardGroupCellStyle.Detail]: {
        nameColor: '#885631',
        nameBgPosition: { x: 1, y: -92 },
        namePosition: { x: 1, y: -87 },
    },
    [UICardGroupCellStyle.Reward]: {
        nameColor: '#C77945',
        nameBgPosition: { x: 1, y: -90.5 },
        namePosition: { x: 1, y: -85.5 },
    },
};

export default class UICardGroupCellUICtrl extends UIComponent {
    private model = DataManager.getInstance().getModel<CardCollectDataModel>(
        ModelName.CardCollectData,
    ) as CardCollectDataModel;

    private bgNode!: cc.Node;
    private iconNode!: cc.Node;
    private nameBg!: cc.Sprite;
    private nameNode!: cc.Node;
    private newNode!: cc.Node;
    private completeNode!: cc.Node;

    private progressNode!: cc.Node;
    private progressBar!: cc.Sprite;
    private progressLabelNode!: cc.Node;

    private _groupId = 0;
    private _isNew = false;
    private _isComplete = false;
    private _cur = 0;
    private _max = 0;

    private _isViewReady = false;
    private _isDataReady = false;

    private progressTween?: cc.Tween;
    private moveTween?: cc.Tween;

    private _style: UICardGroupCellStyle = UICardGroupCellStyle.Default;
    private buttonBound = false;
    private readonly pressedColor = new cc.Color().fromHEX('#BCBCBC');

    onLoad() {
        super.onLoad();

        this.bgNode = this.getChildByUrl('bg');
        this.iconNode = this.getChildByUrl('icon');
        this.nameBg = this.getChildByUrl('nameBg').getComponent(cc.Sprite);
        this.nameNode = this.getChildByUrl('name');
        this.newNode = this.getChildByUrl('newNode');
        this.completeNode = this.getChildByUrl('complete');

        this.progressNode = this.getChildByUrl('progressNode');
        this.progressBar = this.getChildByUrl('progressNode/progressBar').getComponent(cc.Sprite);
        this.progressLabelNode = this.getChildByUrl('progressNode/progress');

        this._isViewReady = true;
        this.refreshUI();
    }

    public get groupId(): number {
        return this._groupId;
    }

    public async initData(data: {
        id: number;
        isNew?: boolean;
        isComplete?: boolean;
        cur?: number;
        max?: number;
        style?: UICardGroupCellStyle;
    }) {
        this.restoreTouchColor();
        this._groupId = data.id;
        this._style = data.style ?? UICardGroupCellStyle.Default;
        this._isNew = data.isNew ?? false;
        this._isComplete = data.isComplete ?? false;
        this._cur = data.cur ?? 0;
        this._max = data.max ?? 0;
        this.configureButton();

        this._isDataReady = true;
        this.refreshUI();
    }

    private configureButton(): void {
        const button = this.node.getComponent(cc.Button);
        if (!button) return;

        button.enabled = this._style === UICardGroupCellStyle.Default && this._groupId > 0;
        if (!button.enabled || this.buttonBound) return;

        this.buttonBound = true;
        this.view[''] = this.node;
        this.AddButtonListener('', this.onClickGroup, this);
        this.node.on(cc.Node.EventType.TOUCH_START, this.onGroupTouchStart, this);
        this.node.on(cc.Node.EventType.TOUCH_END, this.restoreTouchColor, this);
        this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.restoreTouchColor, this);

        if (util.isAppPCGame()) {
            const { scaleX, scaleY } = this.node;
            const normalColor = this.node.color.clone();
            // 公共按钮的 PC 反馈使用绝对缩放，这里保留卡组实例的原始尺寸和颜色。
            this.node.on(cc.Node.EventType.MOUSE_ENTER, () => this.node.setScale(scaleX, scaleY), this);
            this.node.on(
                cc.Node.EventType.MOUSE_DOWN,
                () => {
                    this.node.color = normalColor;
                    this.onGroupTouchStart();
                },
                this,
            );
            this.node.on(cc.Node.EventType.MOUSE_UP, this.restoreTouchColor, this);
            this.node.on(
                cc.Node.EventType.MOUSE_LEAVE,
                () => {
                    this.node.setScale(scaleX, scaleY);
                    this.restoreTouchColor();
                    this.node.color = normalColor;
                },
                this,
            );
        }
    }

    private onClickGroup(): void {
        if (this._style !== UICardGroupCellStyle.Default || this._groupId <= 0) return;

        this.restoreTouchColor();
        this.emitUI(UIControllerName.UIController_UICardCollectGroup, { groupId: this._groupId });
    }

    private onGroupTouchStart(): void {
        if (this._style !== UICardGroupCellStyle.Default) return;
        UIUtil.setNodeTemporaryColor(this.node, this.pressedColor);
    }

    private restoreTouchColor(): void {
        UIUtil.restoreNodeColor(this.node);
    }

    protected onDisable(): void {
        this.restoreTouchColor();
    }

    private refreshUI(): void {
        if (!this._isViewReady || !this._isDataReady) {
            return;
        }

        const cfg = this.model.getCardGroupRuntimeConfig(this._groupId);
        if (cfg) {
            this.updateIcon(cfg.res, cfg.document);
            this.updateName(cfg.name);
        }

        this.updateStyle();
        this.updateNew(this._isNew);
        this.updateComplete(this._isComplete);
        this.updateProgress(this._cur ?? 0, this._max ?? 0);
    }

    public playEnterAnimation(delay: number, onComplete?: () => void): void {
        const progress = { per: 0 };
        this.progressTween = cc
            .tween(progress)
            .call(() => {
                UIUtil.setNodeOpacity(this.node, 0);
            })
            .delay(delay)
            .to(
                0.2,
                { per: 1 },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const v = start + (end - start) * ratio;
                        UIUtil.setNodeOpacity(this.node, 255 * v);
                        return v;
                    },
                },
            )
            .start();

        // 移动动画
        const offsetY = -10;
        const nodeConfigs = [
            {
                node: this.bgNode,
                posY: this.bgNode.y,
            },
            {
                node: this.iconNode,
                posY: this.iconNode.y,
            },
            {
                node: this.nameBg.node,
                posY: this.nameBg.node.y,
            },
            {
                node: this.nameNode,
                posY: this.nameNode.y,
            },
            {
                node: this.completeNode,
                posY: this.completeNode.y,
            },
        ];

        const move = { posY: offsetY };
        this.moveTween = cc
            .tween(move)
            .call(() => {
                for (const config of nodeConfigs) {
                    const node = config.node;
                    if (node) {
                        node.y = config.posY + offsetY;
                    }
                }
            })
            .delay(delay)
            .to(
                0.2,
                { posY: 0 },
                {
                    progress: (...data: [number, number, number, number]) => {
                        const [start, end, _current, ratio] = data;
                        const v = start + (end - start) * ratio;
                        for (const config of nodeConfigs) {
                            const node = config.node;
                            if (node) {
                                node.y = config.posY + v;
                            }
                        }
                        return v;
                    },
                },
            )
            .call(() => onComplete?.())
            .start();

        if (this._isNew) {
            this.playNewAnimation(delay);
        }
    }

    private playNewAnimation(delay: number): void {
        const newNode = this.getChildByUrl('newNode');
        if (!newNode) {
            return;
        }

        const ctrl = newNode.getComponent(UICommonNewUICtrl) || newNode.addComponent(UICommonNewUICtrl);
        if (ctrl) {
            ctrl.playJumpAnimation(delay);
        }
    }

    private updateName(name: string): void {
        if (!this.nameNode || !cc.isValid(this.nameNode)) {
            return;
        }

        UIUtil.setLabelString(this.nameNode, name);
    }

    private updateStyle(): void {
        if (!this.nameNode || !cc.isValid(this.nameNode) || !this.nameBg || !cc.isValid(this.nameBg.node)) {
            return;
        }

        const styleConfig =
            UICardGroupCellStyleConfigMap[this._style] || UICardGroupCellStyleConfigMap[UICardGroupCellStyle.Default];
        this.updateNameColor(new cc.Color().fromHEX(styleConfig.nameColor));
        this.nameBg.node.setPosition(styleConfig.nameBgPosition.x, styleConfig.nameBgPosition.y);
        this.nameNode.setPosition(styleConfig.namePosition.x, styleConfig.namePosition.y);
    }

    public updateNameColor(color: cc.Color) {
        if (!this.nameNode || !cc.isValid(this.nameNode)) {
            return;
        }

        UIUtil.setNodeColor(this.nameNode, color);
    }

    private updateIcon(res: string, document: string): void {
        if (!this.iconNode || !cc.isValid(this.iconNode)) {
            return;
        }

        const iconSp = this.iconNode.getComponent(cc.Sprite);
        if (!iconSp) {
            return;
        }

        const spriteFrame = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas).getSpriteFrame(
            res,
            document,
        );
        if (spriteFrame) {
            iconSp.spriteFrame = spriteFrame;
        }
    }

    public refreshGroupIcon(): void {
        const cfg = this.model.getCardGroupRuntimeConfig(this._groupId);
        if (cfg) {
            this.updateIcon(cfg.res, cfg.document);
        }
    }

    private updateNew(isNew: boolean): void {
        if (!this.newNode || !cc.isValid(this.newNode)) {
            return;
        }

        this.newNode.active = isNew;
    }

    private updateComplete(isComplete: boolean): void {
        if (!this.completeNode || !cc.isValid(this.completeNode)) {
            return;
        }

        this.completeNode.active = isComplete;
    }

    private updateProgress(cur: number, max: number): void {
        if (!this.progressNode || !cc.isValid(this.progressNode)) {
            return;
        }

        const isShow = cur >= 0 && max > 0;
        this.progressNode.active = isShow;
        if (!isShow) {
            return;
        }

        this.progressBar.fillRange = Math.max(Math.min(cur / max, 1), 0);
        UIUtil.setLabelString(this.progressLabelNode, `${cur}/${max}`);
    }

    protected onDestroy(): void {
        this.restoreTouchColor();
        this.node.targetOff(this);
        super.onDestroy();

        // 释放动画
        if (this.progressTween) {
            this.progressTween.stop();
            this.progressTween = undefined;
        }

        if (this.moveTween) {
            this.moveTween.stop();
            this.moveTween = undefined;
        }
    }
}
