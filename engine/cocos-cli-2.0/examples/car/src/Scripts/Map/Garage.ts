import { CarState, CarType, GameState } from '../Constant';
import { ConfigCar_Spriteone, type IConfigCar_Spriteone } from '../etc/config/ConfigCar_Spriteone';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import Car from './Car';

export default class Garage extends Car {
    private cars: cc.Node[] = [];
    private checkTime = -2;
    private timeInterval = 0.3;
    private OFFSET_Y = 5; // 偏移量
    private num!: cc.Node;
    private lockID = -1;
    private scaleCar = 0.1;

    onLoad() {
        super.onLoad();

        this.state = CarState.Park;
        this.curPass = 0;
        this.maxPass = 0;

        this.updateSp();
    }

    async updateSp() {
        let a = this.node.angle;
        if (a < 0) {
            a = 360 + a;
        } else if (a > 360) {
            a = a - 360;
        }
        this.node.angle = a;

        const bgNode = this.getChildByUrl('bg');
        const rotateAngle = 360 - this.node.angle;
        this.levelNode.angle = rotateAngle;
        for (let i = 0; i <= 32; i++) {
            if (i * 11.25 === rotateAngle) {
                const jsonData = (await ConfigCar_Spriteone.getConfigByID(`${i + 1}`)) as IConfigCar_Spriteone;
                const path = `porttop_${jsonData['index']}`;
                bgNode.angle = rotateAngle;
                bgNode.getChildByName('angle').scaleX = jsonData['type'] * 1;
                bgNode.getChildByName('angle').angle = -Number(jsonData['angle']);
                bgNode.getChildByName('angle').getComponent(cc.Sprite).spriteFrame =
                    SpriteAtlasManager.Instance.porttopAtlas.getSpriteFrame(path);
                const index = jsonData['index'];
                //util.Log("type=", this.type, ",index=", index, Number(jsonData["type"]), rotateAngle, Number(jsonData["angle"]));

                this.getChildByUrl('angle').getComponent(cc.Label).string =
                    `${index}_${jsonData['type']}_${rotateAngle}_${Number(jsonData['angle'])}`;
                this.getChildByUrl('angle').angle = rotateAngle;
                this.getChildByUrl('angle').active = false;

                if (index > 4) {
                    if (!bgNode.getChildByName('portlow').getChildByName(`portlow${rotateAngle}`)) {
                        console.warn(this.type, 'portlow rotateAngle=', rotateAngle);
                    }
                    bgNode.getChildByName('portlow').getChildByName(`portlow${rotateAngle}`).active = true;
                }

                this.num = bgNode.getChildByName('level').getChildByName(`level${rotateAngle}`);
                if (this.num) {
                    this.num.active = true;
                } else {
                    console.warn(this.type, 'level rotateAngle=', rotateAngle);
                }

                break;
            }
        }
    }

    start() {
        this.cars = MapManager.Instance.getActiveCarsById(this.id);
        //util.Log("Garage this.cars=", this.id, this.cars.length, this.node.angle);
        let rootNode = this.getChildByUrl('bg/root');
        if (180 === this.node.angle) {
            rootNode = this.getChildByUrl('bg/root2');
        }
        rootNode.angle = 0;

        for (const carNode of this.cars) {
            carNode.parent = rootNode;

            const ts = carNode.getComponent(Car);
            ts.setState(CarState.None);
            ts.setNodeAngle(this.node.angle);
            carNode.setScale(this.scaleCar);

            carNode.setPosition(cc.v3(0, 0, 0));
        }
    }

    update(dt: number) {
        if (GameManager.Instance.state !== GameState.Start) {
            return;
        }

        this.checkTime += dt;
        if (this.checkTime > this.timeInterval) {
            this.checkTime = 0;
            this.checkCarsState();
        }

        let carsNum = 0;
        for (const carNode of this.cars) {
            const ts = carNode.getComponent(Car);
            if (ts.getState() === CarState.None) {
                carsNum++;
            }
        }

        if (!this.num) return;
        this.num.getComponent(cc.Label).string = `${carsNum}`;
    }

    public unLockID() {
        this.lockID = -1;
    }

    private checkCarsState(): void {
        const lockCar = MapManager.Instance.getActiveCarById(this.lockID);
        if (lockCar && lockCar.getComponent(Car).isActive()) {
            this.checkTime = 0;
            return;
        }

        for (const carNode of this.cars) {
            const ts = carNode.getComponent(Car);

            if (ts.getState() === CarState.None) {
                const garageAngle = this.node.angle; // 获取停车场的旋转角度（度）
                const displacement = this.node.height / 2 + carNode.height / 2 + this.OFFSET_Y;

                // 计算位移向量
                const radian = cc.misc.degreesToRadians(360 - garageAngle); // 角度转弧度
                const dx = displacement * Math.sin(radian);
                const dy = displacement * Math.cos(radian);

                // 暂时移动车辆以检测是否有重叠
                const originalPosition = carNode.position.clone();
                carNode.position = carNode.position.add(cc.v3(dx, dy));
                carNode.setScale(1);
                // 检查是否与其他物体重叠
                const overCars = MapManager.Instance.isOverlappingArr(carNode);

                if (overCars.length > 0) {
                    for (const overCar of overCars) {
                        const ts2 = overCar.getComponent(Car);
                        //util.Log("ts2.getType()=", ts2.getType(), this.num.getComponent(cc.Label).string);
                        if (ts2.getType() < CarType.Van) {
                            // 恢复原始位置
                            carNode.setScale(this.scaleCar);
                            this.lockID = ts2.getID();
                            carNode.position = originalPosition;
                            return;
                        }
                    }
                }

                // 恢复原始位置
                carNode.position = originalPosition;
                carNode.setScale(this.scaleCar);
                carNode.active = true;
                // 设置车辆状态为 Idle
                ts.setState(CarState.Idle);
                this.lockID = ts.getID();
                this.checkTime = -0.5;
                // 执行动画，将车辆沿着停车场前方向移动
                cc.tween(carNode)
                    .by(0.15, { position: cc.v3(dx, dy), scale: 1 - this.scaleCar })
                    .start();

                return;
            }
        }
    }
}
