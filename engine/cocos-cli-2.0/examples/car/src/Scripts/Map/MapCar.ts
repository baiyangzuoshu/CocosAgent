import { quietLog } from "../../platform/log";
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { util } from '../../FrameWork/Utils/util';
import {
    CarDirection,
    CarState,
    CarType,
    GameState,
    MapBottomY,
    MapLeftX,
    MapMiddle,
    MapRightX,
    MapTopY,
    NetRequestCode,
    ParkState,
    SoundID,
    UIControllerName,
    UIEventName,
    WallType,
} from '../Constant';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import Car from './Car';
import MapPark from './MapPark';
import MapPass from './MapPass';

export default class MapCar extends Car {
    private speed = 1600;
    private vx = 0;
    private vy = 0;
    private initPos: cc.Vec3 = cc.v3(0, 0, 0);
    private targetAngle = 0;
    private curAngle = 0;
    private angleStep = 0;
    private stepAngle = 11.25;

    private passMap: cc.Node[] = new Array<cc.Node>();
    private parkTime = 0;
    private diection: number = CarDirection.None;
    private audioGO = 0;

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();

        this.AddButtonListener('event', this.OnClick, this);
    }

    changeDir() {
        this.hideNode.active = !this.hideNode.active;
        this.pointNode.active = !this.pointNode.active;
    }
    changeColor() {
        this.grayNode.active = !this.grayNode.active;
    }

    getDirState(): boolean {
        return this.hideNode.active;
    }

    getColorState(): boolean {
        return this.grayNode.active;
    }

    updateLevel(level: number) {
        this.level = level;
        this.levelNode.getComponent(cc.Label).string = level.toString();
    }

    getGoParkTime(): number {
        const park = MapManager.Instance.getParkByState(ParkState.Idle);
        if (!park) {
            return 0;
        }
        const worldPos = park.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.node.parent.convertToNodeSpaceAR(worldPos);
        const dir = new cc.Vec3(nodePos.x - this.node.position.x, nodePos.y - this.node.position.y);
        let baseTime = dir.len() / (this.speed * Math.sqrt(this.vx * this.vx + this.vy * this.vy));

        //往上
        if (this.node.angle <= 45 || this.node.angle >= 315) {
            //0=45,315-360
            if (this.node.x < MapMiddle) {
                //左边
                baseTime = baseTime + 0.5;
            } else {
                baseTime = baseTime + 0;
            }
        } else if (this.node.angle <= 90 || this.node.angle >= 270) {
            //0-90\270-360
            if (this.node.x < MapMiddle) {
                //左边
                baseTime = baseTime + 1.0;
            } else {
                baseTime = baseTime + 0.5;
            }
        }

        //90-270,往下
        if (this.node.angle > 90 && this.node.angle < 270) {
            if (this.node.x < MapMiddle) {
                //左边
                baseTime = baseTime + 1.0;
            } else {
                baseTime = baseTime + 0.5;
            }
        }

        util.Log('time=', baseTime, this.node.angle);

        return baseTime;
    }

    isSpceialCarGo() {
        if (this.isLock) {
            return false;
        }

        if (this.iceState) {
            return false;
        }

        return true;
    }

    async OnClick() {
        if (GameManager.Instance.delayTime > 0 && PlayerManager.Instance.getMapID() > 1) {
            quietLog('MapCar.delayTime=', GameManager.Instance.delayTime);
            return;
        }

        if (GameManager.Instance.state !== GameState.Start) {
            quietLog('GameManager.Instance.state=', GameManager.Instance.state);
            return;
        }

        if (this.isAction || this.state !== CarState.Idle || this.isShake) {
            util.Log('onClick', this.isAction, this.state !== CarState.Idle, this.isLock, this.isShake);
            return;
        }
        if (!this.isSpceialCarGo()) {
            this.emitUI(UIControllerName.UIController_UICommonTipHot, { text: '该车辆不可使用消除道具' });
            util.Log('isSpceialCarGo ', this.isLock, this.iceState);
            return;
        }

        GameManager.Instance.playVibrateShort();

        const park = MapManager.Instance.getParkByState(ParkState.Idle);
        if (!park) {
            return;
        }

        if (GameManager.Instance.useClean) {
            if (this.isConveyorCar) {
                util.Log('isConveyorCar');
                this.emitUI(UIControllerName.UIController_UICommonTipHot, { text: '该车辆不可使用消除道具' });
                return;
            }

            GameManager.Instance.useClean = false;
            GameManager.Instance.cleanCarTime = 2.0;
            GameManager.Instance.carGoCount++;
            GameManager.Instance.bagAwaitTime = 5;

            this.emitUI(UIEventName.UIGame_bagrightClickEvent);
            this.emitUI(UIEventName.UIGame_refreshSpecialGKTip);

            this.parkNode = MapManager.Instance.vipPark[0];
            MapManager.Instance.resetPassVip(this.getColor(), this.maxPass);

            const worldPos = this.parkNode.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const nodePos = this.node.parent.convertToNodeSpaceAR(worldPos);

            MapManager.Instance.vipNode.active = true;
            const worldPosCar = this.node.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const nodePosCar = MapManager.Instance.vipNode.parent.convertToNodeSpaceAR(worldPosCar);
            const nodePos2 = MapManager.Instance.vipNode.parent.convertToNodeSpaceAR(worldPos);
            MapManager.Instance.vipNode.setPosition(nodePosCar);
            MapManager.Instance.vipNode.getChildByName('zhua').active = true;
            MapManager.Instance.vipNode.getChildByName('fang').active = false;

            cc.tween(this.node).to(0.5, { position: nodePos }).start();

            cc.tween(MapManager.Instance.vipNode)
                .to(0.5, { position: nodePos2 })
                .call(() => {
                    this.parkNode.active = true;
                    const vipFX = this.parkNode.getChildByName('FX_VIPluodi');
                    vipFX.getComponent(cc.Animation).play('vip');

                    MapManager.Instance.vipNode.getChildByName('zhua').active = false;
                    MapManager.Instance.vipNode.getChildByName('fang').active = true;

                    this.node.setPosition(nodePos);
                    this.setNodeAngle(22.5);

                    this.setState(CarState.Park);

                    this.openNode.active = true;
                    this.spNode.active = false;
                    this.helpNode.active = false;

                    GameManager.Instance.checkGameFail();
                    MapManager.Instance.insertCarVip(this.node);
                    GameManager.Instance.checkPass();

                    MapManager.Instance.checkAllIceCars(GameManager.Instance.carGoCount, GameManager.Instance.gameHelp);
                    MapManager.Instance.checkAllLockCars(GameManager.Instance.gameHelp);
                })
                .delay(0.1)
                .call(() => {
                    MapManager.Instance.vipNode.active = false;
                })
                .start();

            cc.tween(this.parkNode)
                .delay(this.maxPass * 0.3 + 0.5)
                .call(() => {
                    this.parkNode.active = false;
                })
                .start();

            MapManager.Instance.checkAllLockCars(GameManager.Instance.gameHelp);

            return;
        }

        this.emitUI(UIEventName.UIGame_bagrightClickEvent);
        //延时双击
        GameManager.Instance.delayTime = 0.5;

        if (this.isConveyorCar) {
            GameManager.Instance.useConveyor.set(this.id, true);
        } else {
            const overCar = MapManager.Instance.getActiveCarById(this.curFront);
            if (overCar) {
                const ts2 = overCar.getComponent(Car);
                if (ts2.isActive() && !ts2.isConveyorCar) {
                    const to = this.frontPos.clone();
                    const carPos = this.node.position.clone();
                    this.isAction = true;

                    const ret = to.clone().subtract(carPos);
                    let time = ret.len() * 0.005;
                    time = util.clamp(time, 0.2, 0.35);

                    cc.tween(this.node)
                        .to(time / 2, { position: to })
                        .call(() => {
                            SoundManager.Instance.PlaySound(SoundID.carShake);
                            this.playCrashAction();
                            const ts2 = overCar.getComponent(Car);
                            ts2.startShake();
                        })
                        .to(time / 2, { position: carPos })
                        .call(() => {
                            this.isAction = false;
                            if (this.isConveyorCar) {
                                GameManager.Instance.useConveyor.set(this.id, false);
                            }
                        })
                        .start();
                    return;
                }
            }
        }

        this.isAction = true;
        //碰撞判断现在是以车实时位置来算的。 改为应该以车移动前的位置来算。
        if (!this.canCarMove()) {
            return;
        }

        if (GameManager.Instance.carGoTime > 0 && PlayerManager.Instance.getMapID() > 1) {
            this.updateLineSpeed();
            const time = this.getGoParkTime();
            if (time < GameManager.Instance.carGoTime) {
                this.isAction = false;
                return;
            }
        }

        this.audioGO = await SoundManager.Instance.PlaySound(SoundID.carGo);

        const parkTS = park.getComponent(MapPark);
        parkTS.setState(ParkState.Used);

        this.parkNode = park;

        if (this.isConveyorCar) {
            this.speed = 1600;
        } else {
            this.speed = 1600;
            if (this.type === CarType.Sedan) {
                this.speed = 1200;
            }
        }

        this.setState(CarState.Run);
        this.initPos = this.node.position.clone();
        this.updateLineSpeed();

        GameManager.Instance.carGoCount++;
        MapManager.Instance.checkAllIceCars(GameManager.Instance.carGoCount, GameManager.Instance.gameHelp);
        MapManager.Instance.checkAllLockCars(GameManager.Instance.gameHelp);

        this.emitUI(UIEventName.UIGame_refreshSpecialGKTip);
    }

    canCarMove() {
        const car = this.node;
        const angle = car.angle;
        const radians = (-angle * Math.PI) / 180; // 将角度转换为弧度
        const vx = Math.sin(radians); // x方向的速度分量
        const vy = Math.cos(radians); // y方向的速度分量
        const speed = 10;
        const maxSteps = 1000; // 最大移动次数
        const carPos = car.position.clone();
        for (let i = 1; i <= maxSteps; i++) {
            // 计算车辆移动后的新位置
            const dx = vx * speed + car.position.x;
            const dy = vy * speed + car.position.y;
            car.setPosition(cc.v3(dx, dy));
            const overCar = MapManager.Instance.isOverlapping(this.node);

            if (overCar) {
                const to = car.position.clone();
                this.curFront = overCar.getComponent(Car).getID();
                this.frontPos = to.clone();

                car.setPosition(carPos);
                this.isAction = true;

                const ret = to.clone().subtract(carPos);
                let time = ret.len() * 0.005;

                if (GameManager.Instance.useClean) {
                    time = util.clamp(time, 0.2, 0.5);
                } else {
                    time = util.clamp(time, 0.2, 0.35);
                }

                cc.tween(this.node)
                    .to(time / 2, { position: to })
                    .call(() => {
                        SoundManager.Instance.PlaySound(SoundID.carShake);
                        this.playCrashAction();
                        const ts2 = overCar.getComponent(Car);
                        ts2.startShake();
                    })
                    .to(time / 2, { position: carPos })
                    .call(() => {
                        this.isAction = false;
                        if (this.isConveyorCar) {
                            GameManager.Instance.useConveyor.set(this.id, false);
                        }
                    })
                    .start();

                return false;
            }

            const wallTypes = MapManager.Instance.isWithinBounds(this.node, 1);
            if (wallTypes.length > 1) {
                car.setPosition(carPos);
                return true;
            }

            if (this.isConveyorCar) {
                if (MapManager.Instance.isWithinConveyorBounds(this.node, 1)) {
                    const to = car.position.clone();
                    car.setPosition(carPos);
                    this.isAction = true;

                    const ret = to.clone().subtract(carPos);
                    let time = ret.len() * 0.005;
                    time = util.clamp(time, 0.2, 0.5);

                    cc.tween(this.node)
                        .to(time / 2, { position: to })
                        .call(() => {
                            this.playCrashAction();
                        })
                        .to(time / 2, { position: carPos })
                        .call(() => {
                            this.isAction = false;
                            if (this.isConveyorCar) {
                                GameManager.Instance.useConveyor.set(this.id, false);
                            }
                        })
                        .start();

                    return false;
                }
            }
        }

        car.position = carPos;
    }

    updateLineSpeed() {
        const radians = (-this.node.angle * Math.PI) / 180; // 将角度转换为弧度
        this.vx = Math.sin(radians); // x方向的速度分量
        this.vy = Math.cos(radians); // y方向的速度分量
    }

    playCreateAction() {
        cc.tween(this.node).to(0.1, { scale: 0.9 }).to(0.1, { scale: 1 }).start();
    }

    initData(data: { level: number; t: number; angle: number; c: number }) {
        super.initData(data);
    }

    private drawPassenger() {
        const passPrefab = MapManager.Instance.passPrefab[this.color];
        const pass = cc.instantiate(passPrefab);
        this.passNode.addChild(pass);
        pass.setScale(pass.scale * 0.8);
        pass.setPosition(cc.v3(10 + (this.passMap.length % 2) * 20, 10 - Math.floor(this.passMap.length / 2) * 20));
        const ts = pass.addComponent(MapPass);
        ts.setType(this.color);

        this.passMap.push(pass);
        return pass;
    }

    // 恢复时只重建车辆、车位和乘客外观，不重播奖励、音效或结算请求。
    restoreParking(loaded: number, park?: cc.Node) {
        this.curPass = loaded;
        if (this.isBusy()) {
            this.setState(CarState.Dead);
            this.node.active = false;
            return;
        }
        if (!park) return;
        this.parkNode = park;
        const slot = park.getComponent(MapPark);
        this.parkIndex = slot.getIndex();
        slot.setState(ParkState.Busy);
        this.setState(CarState.Park);
        this.node.setPosition(this.node.parent.convertToNodeSpaceAR(park.convertToWorldSpaceAR(cc.v3())));
        this.node.angle = 22.5;
        this.openNode.active = true;
        this.spNode.active = this.helpNode.active = false;
        MapManager.Instance.insertCar(this.node);
        for (let i=0; i<loaded; i++) this.drawPassenger();
    }

    createPass() {
        this.playCreateAction();
        const pass = this.drawPassenger();
        GameManager.Instance.playTime = 0;

        const worldPos = pass.convertToWorldSpaceAR(cc.v3(0, 0, 0));

        this.emitUI(UIEventName.UIGame_addCoin, { worldPos });

        if (this.curPass >= this.maxPass) {
            GameManager.Instance.report.person += this.maxPass;
            SoundManager.Instance.PlaySound(SoundID.carBack);

            LoginRequest.requestStart({
                msgId: NetRequestCode.Eliminate,
                token: LoginRequest.token,
                param: {},
            });

            this.playMZAction();

            cc.tween(this.node)
                .delay(0.6)
                .by(0.2, { position: cc.v3(50, -100) })
                .call(() => {
                    this.openNode.removeAllChildren();
                    this.passNode.removeAllChildren();
                    this.spNode.active = true;

                    this.targetAngle = 270;
                    this.curAngle = 360 + 22.5;
                    this.stepAngle = -Math.abs(this.stepAngle);
                    this.animate = 1;

                    this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
                })
                .call(() => {
                    const radians = (-this.node.angle * Math.PI) / 180; // 将角度转换为弧度
                    this.vx = Math.sin(radians); // x方向的速度分量
                    this.vy = Math.cos(radians); // y方向的速度分量

                    const xTime = Math.abs(1000 / (this.speed * this.vx));
                    const yTime = Math.abs(0 / (this.speed * this.vy));
                    const time = Math.max(xTime, yTime);
                    this.parkTime = time;
                })
                .delay(0.2)
                .call(() => {
                    this.setState(CarState.Dead);

                    GameManager.Instance.checkGameState();
                })
                .start();

            const worldPos = this.node.convertToWorldSpaceAR(cc.v3(0, 0, 0));

            this.emitUI(UIEventName.UIGame_moneyAction, { startWorldPos: worldPos, count: this.maxPass });

            const ts = this.parkNode.getComponent(MapPark);
            ts.setState(ParkState.Idle);

            GameManager.Instance.checkPass();

            const timePark = (7 - ts.getIndex()) * 0.1 + 0.5;
            if (GameManager.Instance.carGoTime < timePark) {
                GameManager.Instance.carGoTime = timePark;
            }
        } else {
            SoundManager.Instance.PlaySound(SoundID.carPass);
            GameManager.Instance.checkPass();
        }
    }

    public addPass(): boolean {
        if (this.curPass === this.maxPass) {
            return false;
        }

        this.curPass++;

        return true;
    }

    handerWall(wallType: number) {
        if (this.diection === wallType || this.diection === CarDirection.Top) {
            return;
        }

        if (wallType === WallType.Top) {
            this.speed = 1600;

            this.isAction = false;
            this.diection = CarDirection.Top;

            const ts = this.parkNode.getComponent(MapPark);
            const worldPos = this.parkNode.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const nodePos = this.node.parent.convertToNodeSpaceAR(worldPos);

            this.animate = 1;
            let x = nodePos.x - this.node.position.x;
            if (nodePos.x < this.node.position.x) {
                this.targetAngle = 90;
                this.curAngle = 0;

                this.stepAngle = Math.abs(this.stepAngle);

                this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;

                x += 50;
            } else {
                this.curAngle = 360;
                this.stepAngle = -Math.abs(this.stepAngle);
                this.targetAngle = 270;

                this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;

                x += 50;
            }

            const dir = new cc.Vec3(x, nodePos.y - this.node.position.y);
            let time = dir.len() / (this.speed * Math.sqrt(this.vx * this.vx + this.vy * this.vy));
            //util.Log(time);
            time = util.clamp(time, 0.1, 0.5);

            this.state = CarState.Park;
            this.parkIndex = ts.getIndex();

            cc.tween(this.node)
                .by(time, { position: cc.v3(x, 0) })
                .call(() => {
                    this.animate = 1;
                    if (this.node.angle === 90) {
                        this.targetAngle = 22.5;
                        this.curAngle = 90;
                        this.stepAngle = -Math.abs(this.stepAngle);

                        this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
                    } else {
                        this.curAngle = 270;
                        this.stepAngle = Math.abs(this.stepAngle);
                        this.targetAngle = 22.5 + 360;

                        this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
                    }
                })
                .to(0.25, { position: nodePos })
                .call(() => {
                    SoundManager.Instance.StopEffect(this.audioGO);

                    this.openNode.active = true;
                    this.spNode.active = false;
                    this.weiqiNode.active = false;
                    this.helpNode.active = false;

                    ts.setState(ParkState.Busy);
                    GameManager.Instance.checkGameFail();

                    MapManager.Instance.insertCar(this.node);

                    GameManager.Instance.checkPass();

                    if (1 === MapManager.Instance.getIdleParks()) {
                        this.emitUI(UIEventName.UIGame_playTipWarn);
                    }
                })
                .start();
        } else if (wallType === WallType.Bottom) {
            this.isAction = false;
            this.diection = CarDirection.Bottom;

            let angle = this.node.angle;
            if (angle < 0) {
                angle = angle + 360;
            }

            this.speed = 1600;
            this.curAngle = angle;
            this.animate = 1;

            if (GameManager.Instance.hasLeftConveyor) {
                //只往右
                this.targetAngle = 270;
                this.stepAngle = Math.abs(this.stepAngle);
            } else if (GameManager.Instance.hasRightConveyor) {
                //左
                if (angle > 90) {
                    this.targetAngle = 90;
                    this.stepAngle = -Math.abs(this.stepAngle);
                } else if (angle >= 0) {
                    this.targetAngle = 90;
                    this.stepAngle = Math.abs(this.stepAngle);
                }
            } else if (this.node.x > MapMiddle) {
                this.targetAngle = 270;
                this.stepAngle = Math.abs(this.stepAngle);
            } else {
                //左
                if (angle > 90) {
                    this.targetAngle = 90;
                    this.stepAngle = -Math.abs(this.stepAngle);
                } else if (angle >= 0) {
                    this.targetAngle = 90;
                    this.stepAngle = Math.abs(this.stepAngle);
                }
            }

            this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
        } else if (wallType === WallType.Left) {
            this.speed = 1600;
            this.diection = CarDirection.Left;
            this.isAction = false;

            const angle = this.node.angle;

            this.targetAngle = 0;
            this.curAngle = angle;
            this.animate = 1;
            this.stepAngle = -Math.abs(this.stepAngle);

            this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
        } else if (wallType === WallType.Right) {
            this.speed = 1600;
            this.diection = CarDirection.Right;
            this.isAction = false;

            const angle = this.node.angle - 360;

            this.targetAngle = 0;
            this.curAngle = angle;
            this.animate = 1;
            this.stepAngle = Math.abs(this.stepAngle);

            this.angleStep = (this.targetAngle - this.curAngle) / this.stepAngle;
        }
    }

    move(dt: number) {
        if (this.animate === 1) {
            return;
        }

        if (this.state === CarState.Run) {
            const x = this.speed * this.vx * dt;
            const y = this.speed * this.vy * dt;
            this.node.x += x;
            this.node.y += y;

            //x,y最大最小值判断
            //util.Log(this.node.x, this.node.y);
            //检查碰撞到其他车子
            const overCar = MapManager.Instance.isOverlapping(this.node);
            if (this.isAction && overCar) {
                const ts = this.parkNode.getComponent(MapPark);
                ts.setState(ParkState.Idle);
                //回到原来的位置
                this.setState(CarState.Idle);
                cc.tween(this.node)
                    .to(0.5, { position: this.initPos })
                    .call(() => {
                        this.isAction = false;

                        if (this.isConveyorCar) {
                            GameManager.Instance.useConveyor.set(this.id, false);
                        }
                    })
                    .start();

                //
                this.playCrashAction();
                const ts2 = overCar.getComponent(Car);
                ts2.startShake();
            }

            //检车碰撞到上下左右航道
            let scale = 0.7;
            if (this.type === CarType.Sedan) {
                scale = 1.05;
            }
            const wallTypes = MapManager.Instance.isWithinBounds(this.node, scale);
            for (const wall of wallTypes) {
                this.handerWall(wall);
            }
            //边界检查
            if (this.getParentID() <= 0) {
                if (this.node.y > MapTopY) {
                    this.node.y = MapTopY;
                }
                if (this.node.y < MapBottomY) {
                    this.node.y = MapBottomY;
                }
                if (this.node.x > MapRightX) {
                    this.node.x = MapRightX;
                }
                if (this.node.x < MapLeftX) {
                    this.node.x = MapLeftX;
                }
            }
            //
            if (this.isConveyorCar && wallTypes.length > 1) {
                GameManager.Instance.useConveyor.set(this.id, false);
            }
        } else if (this.state === CarState.Park && this.parkTime > 0) {
            const x = this.speed * this.vx * dt;
            const y = this.speed * this.vy * dt;
            this.node.x += x;
            this.node.y += y;
            //边界检查
            if (this.getParentID() <= 0) {
                if (this.node.y > MapTopY) {
                    //this.node.y = MapTopY;
                }
                if (this.node.y < MapBottomY) {
                    //this.node.y = MapBottomY;
                }
            }

            this.parkTime -= dt;
        } else if (this.state === CarState.Dead && this.parkTime > 0) {
            const x = this.speed * this.vx * dt;
            const y = this.speed * this.vy * dt;

            this.node.x += x;
            this.node.y += y;

            this.parkTime -= dt;
        }
    }

    playFrame() {
        if (this.animate === 1) {
            this.curAngle += this.stepAngle;
            this.angleStep--;
            if (this.angleStep <= 0) {
                this.animate = 0;
            }

            this.setNodeAngle(this.curAngle);
            this.updateLineSpeed();
        }
    }

    update(dt: number) {
        this.move(dt);

        this.playFrame();
        this.playFrame();
    }
}
