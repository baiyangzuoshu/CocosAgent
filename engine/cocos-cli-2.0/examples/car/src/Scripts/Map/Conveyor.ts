import { carSacle, CarState, GameState } from '../Constant';
import GameManager from '../Manager/GameManager';
import MapManager from '../Manager/MapManager';
import Car from './Car';
import MapCar from './MapCar';

export default class Conveyor extends Car {
    // LIFE-CYCLE CALLBACKS:
    private cars: cc.Node[] = [];
    private minY = 0;
    private maxY = 0;
    private showY = 0;
    private isMoved = false;
    private num!: cc.Node;
    private startPos!: cc.Vec3 | undefined;
    private awaitQueue: cc.Node[] = [];
    private showQueue: cc.Node[] = [];
    private maxCarCount = 9;
    private speed = 40;
    private bg!: cc.Node;
    private bg2!: cc.Node;
    private bgSpeed = 40;
    private girdWidth = 50;
    private bgHeight = 498;

    onLoad() {
        super.onLoad();

        const content = this.getChildByUrl('New ScrollView/view/content');
        content.angle = this.node.angle;

        this.bg = this.getChildByUrl('New ScrollView/view/content/bg');
        this.bg2 = this.getChildByUrl('New ScrollView/view/content/bg2');

        this.spNode.angle = this.node.angle;

        this.getChildByUrl('top2').angle = this.node.angle;
        this.getChildByUrl('bottom2').angle = this.node.angle;
        this.getChildByUrl('top').angle = this.node.angle;
        this.getChildByUrl('bottom').angle = this.node.angle;

        let path = '1';
        if (0 === this.node.angle) {
            this.num = this.getChildByUrl('level');
            this.getChildByUrl('level2').active = false;
            this.getChildByUrl('top2').active = false;
            this.getChildByUrl('bottom2').active = false;
            this.getChildByUrl('top').active = true;
            this.getChildByUrl('bottom').active = true;
            this.getChildByUrl('top').setPosition(cc.v3(0, 225));

            GameManager.Instance.hasRightConveyor = true;
            MapManager.Instance.hasLeftConveyor = false;
        } else {
            this.num = this.getChildByUrl('level2');
            this.getChildByUrl('level').active = false;
            this.getChildByUrl('top').active = false;
            this.getChildByUrl('bottom').active = false;

            GameManager.Instance.hasLeftConveyor = true;
            MapManager.Instance.hasLeftConveyor = true;
            path = '2';
        }

        MapManager.Instance.conveyorWalls.push(this.getChildByUrl(`${path}/topLeft`));
        MapManager.Instance.conveyorWalls.push(this.getChildByUrl(`${path}/topRight`));
        MapManager.Instance.conveyorWalls.push(this.getChildByUrl(`${path}/bottomLeft`));
        MapManager.Instance.conveyorWalls.push(this.getChildByUrl(`${path}/bottomRight`));

        this.num.angle = this.node.angle;
        this.num.active = true;

        this.state = CarState.Park;
        this.curPass = 0;
        this.maxPass = 0;
    }

    protected start(): void {
        this.resetAllCar();
    }

    resetAllCar() {
        this.isMoved = false;
        this.awaitQueue = [];
        this.showQueue = [];
        this.cars = MapManager.Instance.getActiveCarsById(this.id);

        this.startPos = cc.v3(0, (this.girdWidth * 2) / 3, 0);
        this.minY = this.startPos.y + 400 / 2 - this.girdWidth * this.cars.length;
        this.maxY = this.startPos.y + 400 / 2 - this.girdWidth * 0;
        this.showY = this.startPos.y + 400 / 2 - this.girdWidth * this.maxCarCount;

        for (let i = 0; i < this.cars.length; i++) {
            const carNode = this.cars[i];
            const y = this.minY + this.girdWidth * i;

            carNode.setPosition(cc.v3(this.startPos.x, y));
            carNode.scale = carSacle;
            carNode.parent = this.spNode;

            const ts = carNode.getComponent(MapCar);
            ts.isConveyorCar = true;
            ts.setNodeAngle(90 + this.node.angle);

            if (y < this.showY) {
                this.cars[i].active = false;

                this.awaitQueue.push(this.cars[i]);
            } else {
                this.cars[i].active = true;

                this.showQueue.push(this.cars[i]);
            }
        }

        this.isMoved = true;
    }

    getCarsNum(): number {
        let carsNum = 0;
        for (const show of this.showQueue) {
            const ts = show.getComponent(Car);
            if (ts.isActive()) {
                carsNum++;
            }
        }

        for (const a of this.awaitQueue) {
            const ts = a.getComponent(Car);
            if (ts.isActive()) {
                carsNum++;
            }
        }

        return carsNum;
    }

    less9(dt: number) {
        for (let i = this.cars.length - 1; i >= 0; i--) {
            const ts = this.cars[i].getComponent(Car);
            if (ts.isActive()) {
                const x = this.cars[i].x;
                let y = this.cars[i].y - this.speed * dt;

                if (y < this.showY) {
                    this.cars[i].active = false;
                    y = this.maxY + this.girdWidth * 2;
                } else if (y > this.maxY) {
                    this.cars[i].active = false;
                } else {
                    this.cars[i].active = true;
                }

                this.cars[i].setPosition(cc.v3(x, y));
            }
        }
    }

    more9(dt: number) {
        const deleteQueue: number[] = [];
        try {
            for (let i = this.showQueue.length - 1; i >= 0; i--) {
                const ts = this.showQueue[i].getComponent(Car);
                const pos = this.showQueue[i].position;
                if (ts.isActive() && pos) {
                    const x = pos.x;
                    const y = pos.y - this.speed * dt;

                    this.showQueue[i].setPosition(cc.v3(x, y));

                    if (y < this.showY) {
                        this.showQueue[i].active = false;

                        this.awaitQueue.push(this.showQueue[i]);

                        //this.showQueue.splice(i, 1);
                        deleteQueue.push(i);
                    } else if (y > this.maxY) {
                        this.showQueue[i].active = false;
                    } else {
                        this.showQueue[i].active = true;
                    }
                } else {
                    //this.showQueue.splice(i, 1);
                    deleteQueue.push(i);
                }
            }
        } catch (err) {
            console.error(err);
            //发生了报错，车子重叠了
            this.resetAllCar();
        }

        for (const val of deleteQueue) {
            this.showQueue.splice(val, 1);
        }

        const carsNum = this.getCarsNum();

        if (carsNum < this.maxCarCount - 1) {
            return;
        }

        if (this.showQueue.length < this.maxCarCount && this.awaitQueue.length > 0) {
            const car = this.awaitQueue.shift() as cc.Node;

            const x = car.x;
            const y = this.showQueue[this.showQueue.length - 1].y + this.girdWidth;
            car.setPosition(cc.v3(x, y));

            this.showQueue.push(car);
        }
    }

    updateCarPosition(dt: number): void {
        const carsNum = this.getCarsNum();

        this.num.getComponent(cc.Label).string = `${carsNum}`;

        if (carsNum < this.maxCarCount - 1) {
            this.less9(dt);
        } else {
            this.more9(dt);
        }

        this.sortZIndex();
    }

    sortZIndex() {
        const arr: cc.Node[] = [];
        for (const car of this.showQueue) {
            arr.push(car);
        }

        arr.sort((a: cc.Node, b: cc.Node) => {
            return a.y - b.y;
        });

        for (let i = 0; i < arr.length; i++) {
            arr[i].zIndex = arr.length - i;
        }
    }

    checkCarPosition() {
        if (this.showQueue.length >= 2) {
            const diff = Math.abs(this.showQueue[0].y - this.showQueue[1].y);
            if (diff < 10) {
                //发生了报错，车子重叠了
                //this.resetAllCar();
            }
        }
    }

    update(dt: number) {
        if (
            GameManager.Instance.state !== GameState.Start ||
            !this.isMoved ||
            GameManager.Instance.converyorDelayTime > 0
        ) {
            return;
        }

        if (GameManager.Instance.isUseConveyor()) {
            return;
        }

        this.updateCarPosition(dt);

        let y1 = this.bg.y;
        let y2 = this.bg2.y;
        y1 -= this.bgSpeed * dt;
        y2 -= this.bgSpeed * dt;

        if (y1 <= -this.bgHeight) {
            y1 = this.bgHeight;
        }
        if (y2 <= -this.bgHeight) {
            y2 = this.bgHeight;
        }

        this.bg.setPosition(cc.v3(this.bg.x, y1));
        this.bg2.setPosition(cc.v3(this.bg2.x, y2));
    }
}
