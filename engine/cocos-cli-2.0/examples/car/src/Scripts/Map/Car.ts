import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { CarColor, CarState, CarType, ColorCar } from '../Constant';
import { ConfigCar_Spriteone, type IConfigCar_Spriteone } from '../etc/config/ConfigCar_Spriteone';
import { ConfigCar_Spritetwo, type IConfigCar_Spritetwo } from '../etc/config/ConfigCar_Spritetwo';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';

export default class Car extends UIComponent {
    private static Pass: number[] = [4, 6, 10, 0, 0, 0];
    private static ScaleX: number[] = [1, 0.8, 1.1, 1, 1, 1];
    private static ScaleShadow: number[] = [1, 0.75, 1.05, 1, 1, 1];

    protected hideNode!: cc.Node;
    protected pointNode!: cc.Node;
    protected grayNode!: cc.Node;
    protected levelNode!: cc.Node;
    protected parkNode!: cc.Node;
    protected openNode!: cc.Node;
    protected passNode!: cc.Node;
    protected weiqiNode!: cc.Node;
    protected iceNode!: cc.Node;
    protected helpNode!: cc.Node;
    protected shadowNode!: cc.Node;
    private pengzhuangNode!: cc.Node;
    private FX_manzaiNode!: cc.Node;
    protected spNode!: cc.Node;
    private FX_shouzhi!: cc.Node;
    private iceLevelNode!: cc.Node;

    protected id = 0;
    protected parentID = 0;
    protected frontID = 0;
    protected type: number = CarType.None;
    protected level = 0;
    protected state: number = CarState.None;
    protected animate = 0;
    protected curPass = 0;
    protected maxPass = 0;
    protected color: number = CarColor.blue;
    protected parkIndex = -1;
    protected isShake = false;
    private passes: number[] = [];
    protected isLock = false;
    protected isAction = false;
    protected iceState = false;
    protected iceLevel = 0;
    public curFront = -1;
    public frontPos!: cc.Vec3;
    public isConveyorCar = false;
    private hideDir = false;
    private hideColor = false;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        this.state = CarState.Idle;

        this.shadowNode = this.getChildByUrl('sp/shadow');
        this.iceNode = this.getChildByUrl('sp/ice');
        this.helpNode = this.getChildByUrl('sp/help');
        this.spNode = this.getChildByUrl('sp');
        this.levelNode = this.getChildByUrl('level');
        this.hideNode = this.getChildByUrl('sp/hide');
        this.pointNode = this.getChildByUrl('point');
        this.grayNode = this.getChildByUrl('gray');
        this.openNode = this.getChildByUrl('color/open');
        this.passNode = this.getChildByUrl('passNode');
        this.weiqiNode = this.getChildByUrl('FX_weiqi');
        this.pengzhuangNode = this.getChildByUrl('FX_pengzhuang');
        this.FX_manzaiNode = this.getChildByUrl('FX_manzai');
        this.FX_shouzhi = this.getChildByUrl('FX_shouzhi');

        this.hideNode.active = false;
        this.grayNode.active = false;
        this.levelNode.active = false;
        this.openNode.active = false;
        this.weiqiNode.active = false;
        this.pengzhuangNode.active = false;
        this.FX_manzaiNode.active = false;
        if (this.iceNode) this.iceNode.active = false;
    }
    unLockID() {
        util.Log('unLockID');
    }
    addPass() {
        util.Log('addPass');
    }
    resetAllCar() {
        util.Log('addPass');
    }
    createPass() {
        util.Log('createPass');
    }

    showCanAction() {
        this.startShake(10);
    }

    generatePass() {
        this.passes = [];
        for (let i = this.curPass; i < this.maxPass; i++) {
            this.passes.push(this.color);
        }
    }

    getPasses(): number[] {
        return this.passes;
    }
    setPasses(arr: number[]) {
        this.passes = arr;
    }

    public ParkIndex(): number {
        return this.parkIndex;
    }

    getCanWorldPos(): cc.Vec3 {
        if (this.FX_shouzhi) {
            return this.FX_shouzhi.convertToWorldSpaceAR(cc.v3(35, -35, 0));
        } else {
            return this.node.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        }
    }

    async setNodeAngle(a: number, help = false) {
        if (a < 0) {
            a = 360 + a;
        } else if (a > 360) {
            a = a - 360;
        }

        this.node.angle = a;

        if (this.type > CarType.Bus) {
            return;
        }
        if (this.spNode.active) {
            const rotateAngle = 360 - a;
            if (this.FX_shouzhi) {
                this.FX_shouzhi.angle = rotateAngle;
            }
            if (this.hideNode) {
                this.hideNode.angle = rotateAngle;
            }
            if (this.helpNode) {
                //this.helpNode.angle = rotateAngle;
            }

            for (let i = 0; i <= 32; i++) {
                if (i * 11.25 === rotateAngle) {
                    let curColor: number;
                    if (this.isLock) {
                        curColor = ColorCar.length - 2;
                        const jsonData = (await ConfigCar_Spritetwo.getConfigByID(`${i + 1}`)) as IConfigCar_Spritetwo;
                        const path = `${ColorCar[curColor]}_${this.maxPass}_${jsonData['index']}`;
                        this.spNode.angle = rotateAngle;
                        this.spNode.getChildByName('angle').scaleX = jsonData['type'] * Car.ScaleX[this.type - 1];
                        this.spNode.getChildByName('angle').angle = -Number(jsonData['angle']);
                        //util.Log(path, a, jsonData.type, jsonData.angle);
                        this.spNode.getChildByName('angle').getComponent(cc.Sprite).spriteFrame =
                            SpriteAtlasManager.Instance.carAtlas[this.maxPass][curColor].getSpriteFrame(path);
                        if (this.shadowNode) {
                            this.shadowNode.active = true;
                            const jsonData = (await ConfigCar_Spritetwo.getConfigByID(
                                `${i + 1}`,
                            )) as IConfigCar_Spritetwo;
                            const path = `shadow_${this.maxPass}_${jsonData['index']}`;
                            this.shadowNode.scaleX = jsonData['type'] * Car.ScaleShadow[this.type - 1];
                            this.shadowNode.scaleY = Car.ScaleShadow[this.type - 1];
                            this.shadowNode.angle = -Number(jsonData['angle']);
                            this.shadowNode.getComponent(cc.Sprite).spriteFrame =
                                SpriteAtlasManager.Instance.shadowAtlas[this.maxPass].getSpriteFrame(path);
                        }
                    } else {
                        if (this.iceState) {
                            curColor = ColorCar.length - 1;

                            this.iceLevelNode = this.iceNode
                                .getChildByName('level')
                                .getChildByName(`level${rotateAngle}`);
                            if (this.iceLevelNode) {
                                this.iceLevelNode.active = true;

                                this.levelNode.active = false;
                                this.iceLevelNode.getComponent(cc.Label).string = `${this.iceLevel}`;

                                if (this.type === CarType.Bus) {
                                    if (rotateAngle === 90) {
                                        this.iceLevelNode.angle = 0;
                                        this.iceLevelNode.setPosition(cc.v3(10, 3));
                                    }
                                }
                            } else {
                                this.levelNode.active = false;
                            }
                            //
                            const jsonData = (await ConfigCar_Spritetwo.getConfigByID(
                                `${i + 1}`,
                            )) as IConfigCar_Spritetwo;
                            const path = `${ColorCar[curColor]}_${this.maxPass}_${jsonData['index']}`;
                            this.iceNode.getChildByName('angle').scaleX = jsonData['type'] * Car.ScaleX[this.type - 1];
                            this.iceNode.getChildByName('angle').scaleY = Car.ScaleX[this.type - 1];
                            this.iceNode.getChildByName('angle').angle = -Number(jsonData['angle']);
                            this.iceNode.getChildByName('angle').getComponent(cc.Sprite).spriteFrame =
                                SpriteAtlasManager.Instance.carAtlas[this.maxPass][curColor].getSpriteFrame(path);
                        }

                        curColor = this.color - 1;
                        const jsonData = (await ConfigCar_Spriteone.getConfigByID(`${i + 1}`)) as IConfigCar_Spriteone;
                        const path = `${ColorCar[curColor]}_${this.maxPass}_${jsonData['index']}`;
                        this.spNode.angle = rotateAngle;
                        this.spNode.getChildByName('angle').scaleX = jsonData['type'] * Car.ScaleX[this.type - 1];
                        this.spNode.getChildByName('angle').angle = -Number(jsonData['angle']);

                        if (help && curColor < ColorCar.length - 2) {
                            this.spNode.getChildByName('angle').getComponent(cc.Sprite).spriteFrame =
                                SpriteAtlasManager.Instance.colorAtlas[this.maxPass][curColor].getSpriteFrame(path);
                        } else {
                            this.spNode.getChildByName('angle').getComponent(cc.Sprite).spriteFrame =
                                SpriteAtlasManager.Instance.carAtlas[this.maxPass][curColor].getSpriteFrame(path);
                        }

                        if (this.shadowNode) {
                            this.shadowNode.active = true;
                            const jsonData = (await ConfigCar_Spritetwo.getConfigByID(
                                `${i + 1}`,
                            )) as IConfigCar_Spritetwo;
                            const path = `shadow_${this.maxPass}_${jsonData['index']}`;
                            this.shadowNode.scaleX = jsonData['type'] * Car.ScaleShadow[this.type - 1];
                            this.shadowNode.scaleY = Car.ScaleShadow[this.type - 1];
                            this.shadowNode.angle = -Number(jsonData['angle']);
                            this.shadowNode.getComponent(cc.Sprite).spriteFrame =
                                SpriteAtlasManager.Instance.shadowAtlas[this.maxPass].getSpriteFrame(path);
                        }
                    }
                    break;
                }
            }
        }
    }

    playMZAction() {
        if (!this.FX_manzaiNode) return;

        this.FX_manzaiNode.active = true;
        this.FX_manzaiNode.getComponent(cc.Animation).play('manzai');
        cc.tween(this.FX_manzaiNode)
            .delay(0.6)
            .call(() => {
                this.FX_manzaiNode.active = false;
            })
            .removeSelf()
            .start();
    }

    //抖动
    startShake(shakeCount = 3) {
        if (this.isShake || this.isAction || this.type > CarType.Bus) {
            util.Log('startShake:', this.isShake, this.isAction, this.type);
            return;
        }

        this.isShake = true;
        const shakeDuration = 0.2,
            shakeStrength = 5;
        const originalPosition = this.spNode.position;
        // 当前节点角度（转换为弧度）
        const nodeAngleInRadians = this.spNode.angle * (Math.PI / 180);
        // 碰撞角度（转换为弧度）
        const collisionAngleInRadians = 0 * (Math.PI / 180);
        // 结合角度：计算偏移方向（平均方向）
        const finalAngleInRadians = nodeAngleInRadians + collisionAngleInRadians;

        // 根据最终角度计算抖动方向偏移
        const offsetDirection = (strength: number) =>
            cc.v3(Math.cos(finalAngleInRadians) * strength, Math.sin(finalAngleInRadians) * strength);

        // 创建抖动的 Tween
        cc.tween(this.spNode)
            .repeat(
                shakeCount, // 抖动次数
                cc
                    .tween()
                    .to(
                        shakeDuration / 2,
                        {
                            position: cc.v3(
                                originalPosition.x + offsetDirection(shakeStrength).x,
                                originalPosition.y + offsetDirection(shakeStrength).y,
                            ),
                        },
                        { easing: 'sineInOut' },
                    )
                    .to(shakeDuration / 2, { position: originalPosition }, { easing: 'sineInOut' }),
            )
            .call(() => {
                this.isShake = false;
                this.spNode.setPosition(originalPosition); // 确保精度
            })
            .start();
    }

    protected playCrashAction() {
        if (!this.pengzhuangNode) return;

        this.pengzhuangNode.active = true;
        this.pengzhuangNode.getComponent(cc.Animation).play('pengzhuang');

        cc.tween(this.pengzhuangNode)
            .delay(0.2)
            .call(() => {
                this.pengzhuangNode.active = false;
            })
            .start();
    }

    initData(data: { level: number; t: number; angle: number; c: number }) {
        this.type = data.t;
        this.level = data.level;
        this.color = data.c;

        this.maxPass = Car.Pass[data.t - 1];

        this.setNodeAngle(data.angle);

        if (this.type > CarType.Van) {
            return;
        } else {
            //this.levelNode.getComponent(cc.Label).string = data.level.toString();
        }

        for (const c of ColorCar) {
            this.openNode.getChildByName(c).active = false;
        }

        this.openNode.getChildByName(ColorCar[this.color - 1]).active = true;
    }

    resetID(ID: number) {
        this.id = ID;
    }

    getIceState() {
        return this.iceState;
    }

    getIceLevel() {
        return this.iceLevel;
    }

    setIceState(state: boolean) {
        this.iceState = state;
        if (this.iceNode) this.iceNode.active = state;
    }
    setIceLevel(level: number) {
        this.iceLevel = level;
        if (this.iceLevelNode) {
            this.iceLevelNode.getComponent(cc.Label).string = `${this.iceLevel}`;
        }
    }

    setDirState(state: boolean) {
        this.isLock = state;
        this.hideDir = state;

        this.hideNode.active = state;
    }

    setColorState(state: boolean) {
        this.isLock = state;
        this.hideColor = state;

        this.grayNode.active = false;
        this.hideNode.active = state;
    }

    getID(): number {
        return this.id;
    }

    setFrontID(id: number) {
        this.frontID = id;
    }
    getFrontID() {
        return this.frontID;
    }

    setParentID(id: number) {
        this.parentID = id;
    }
    getParentID(): number {
        return this.parentID;
    }

    getHideDir() {
        return this.hideDir;
    }

    getHideColor() {
        return this.hideColor;
    }

    getLevel(): number {
        return this.level;
    }
    setLevel(v: number) {
        this.level = v;
    }

    getType(): number {
        return this.type;
    }

    getColor(): number {
        return this.color;
    }

    getMaxpass(): number {
        return this.maxPass;
    }

    getCurpass(): number {
        return this.curPass;
    }

    public isActive() {
        return this.state === CarState.Idle;
    }

    public isRun() {
        return this.state === CarState.Run;
    }

    public isPark() {
        return this.state === CarState.Park;
    }

    public getState(): number {
        return this.state;
    }

    public setState(s: number): void {
        this.state = s;
        this.weiqiNode.active = this.state === CarState.Run || this.curPass >= this.maxPass;
    }

    public isBusy(): boolean {
        return this.curPass >= this.maxPass;
    }

    public isCarLock(): boolean {
        return this.isLock;
    }

    public isCarIce(): boolean {
        return this.iceState;
    }

    public unCarLock(help: boolean): void {
        this.isLock = false;
        this.setNodeAngle(this.node.angle, help);
    }

    public handleIceState(carGoCount: number, help: boolean) {
        if (carGoCount >= this.iceLevel) {
            this.iceState = false;
            this.iceNode.active = false;
            this.setNodeAngle(this.node.angle, help);
        } else {
            const count = this.iceLevel - carGoCount;
            this.iceLevelNode.getComponent(cc.Label).string = `${count}`;
        }
    }

    public canChange() {
        if (this.isActive() && this.getParentID() <= 0 && this.node.active && !this.iceState) {
            return true;
        }

        return false;
    }
}
