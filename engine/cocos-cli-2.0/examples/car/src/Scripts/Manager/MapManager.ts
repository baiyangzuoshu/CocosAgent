import { ResManager } from '../../FrameWork/manager/ResManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { BundleName, carSacle, CarState, CarType, ParkState, PassSpeed, UIEventName, WallType } from '../Constant';
import Car from '../Map/Car';
import MapPark from '../Map/MapPark';
import MapPass from '../Map/MapPass';
import MapWall from '../Map/MapWall';

const PASS_SIZE = 20.5 * 2;
const PASS_START_X = -280;
const PASS_START_Y = 585;

export default class MapManager extends UIComponent {
    public static Instance: MapManager;
    public carPrefab: cc.Prefab[] = []; // 车子预制体数组
    public passPrefab: cc.Prefab[] = []; // 顾客预制体数组
    public specialAtlas: cc.SpriteAtlas[] = [];
    public shopCarsAtlas: cc.SpriteAtlas[] = [];
    public shopHousesAtlas: cc.SpriteAtlas[] = [];
    public signAtlas: cc.SpriteAtlas[] = [];

    public activeCars: cc.Node[] = [];
    private walls: cc.Node[] = [];
    public conveyorWalls: cc.Node[] = [];
    private parkMap: cc.Node[] = [];
    public passMap: cc.Node[] = [];
    private carMap: cc.Node[] = [];
    private carVips: cc.Node[] = [];
    private startPassIndex = 11;
    private specialIndex: number = this.startPassIndex + 1;
    private midPassIndex: number = this.specialIndex + 7;
    private endPassIndex: number = this.midPassIndex + 3;
    private passRoot!: cc.Node;
    private farmerRoot!: cc.Node;

    public totalPass: number[] = [];
    public curTotal = 0;
    public vipPark: cc.Node[] = [];
    public offsetPercentage = 0;
    public oddPercentage = 0;
    public maxExchanges = 0;
    public vipNode!: cc.Node;
    public hasLeftConveyor = false;

    private delayTime = 0;
    private delayInveral = 0.3;

    onLoad() {
        MapManager.Instance = this;
    }

    reset() {
        this.carMap = [];
        this.carVips = [];
        this.passMap = [];
        this.parkMap = [];
        this.walls = [];
        this.vipPark = [];
        this.conveyorWalls = [];
        this.hasLeftConveyor = false;

        this.clearActiveCar();
        this.passRoot.removeAllChildren();
    }

    async loadCarPrefab() {
        this.carPrefab = [];

        this.carPrefab[1] = (await ResManager.Instance.IE_GetAsset(BundleName, 'Map/Car/car1', cc.Prefab)) as cc.Prefab;
        this.carPrefab[2] = (await ResManager.Instance.IE_GetAsset(BundleName, 'Map/Car/car2', cc.Prefab)) as cc.Prefab;
        this.carPrefab[3] = (await ResManager.Instance.IE_GetAsset(BundleName, 'Map/Car/car3', cc.Prefab)) as cc.Prefab;
        this.carPrefab[4] = (await ResManager.Instance.IE_GetAsset(BundleName, 'Map/Car/car4', cc.Prefab)) as cc.Prefab;
        this.carPrefab[5] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Car/Garage',
            cc.Prefab,
        )) as cc.Prefab;
        this.carPrefab[6] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Car/Conveyor',
            cc.Prefab,
        )) as cc.Prefab;
        this.carPrefab[7] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Car/GarageMini',
            cc.Prefab,
        )) as cc.Prefab;

        this.passPrefab[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass1',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[2] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass2',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[3] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass3',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[4] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass4',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[5] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass5',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[6] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass6',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[7] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass7',
            cc.Prefab,
        )) as cc.Prefab;
        this.passPrefab[8] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Map/Passenger/pass8',
            cc.Prefab,
        )) as cc.Prefab;

        this.specialAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.specialAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.specialAtlas[2] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special3',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopCarsAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopCarsAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopCarsAtlas[2] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car3',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopHousesAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/jz',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopHousesAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/jz2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.signAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/yz',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.signAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/yz1',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;

        util.Log('loadCarPrefab end');
    }

    async loadshopCarPrefab() {
        this.specialAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.specialAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.specialAtlas[2] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'vegetables/special3',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;

        this.shopCarsAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopCarsAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopCarsAtlas[2] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/car3',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopHousesAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/jz',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.shopHousesAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/jz2',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.signAtlas[0] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/yz',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        this.signAtlas[1] = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            'Shop/yz1',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;

        util.Log('loadCarPrefab end');
    }

    getSpecialSprite(name: string): cc.SpriteFrame | undefined {
        for (let i = 0; i < this.specialAtlas.length; i++) {
            const sp = MapManager.Instance.specialAtlas[i].getSpriteFrame(name);
            if (sp) {
                return sp;
            }
        }

        return undefined;
    }

    getShopCarsAtlas(name: string): cc.SpriteFrame | undefined {
        for (let i = 0; i < this.shopCarsAtlas.length; i++) {
            const sp = MapManager.Instance.shopCarsAtlas[i].getSpriteFrame(name);
            if (sp) {
                return sp;
            }
        }

        console.error('getShopCarsAtlas not found=', name);

        return undefined;
    }

    getSignAtlas(name: string): cc.SpriteFrame | undefined {
        for (let i = 0; i < this.signAtlas.length; i++) {
            const sp = MapManager.Instance.signAtlas[i].getSpriteFrame(name);
            if (sp) {
                return sp;
            }
        }

        console.error('getSignAtlas not found=', name);

        return undefined;
    }

    getShopHousesAtlas(name: string): cc.SpriteFrame | undefined {
        for (let i = 0; i < this.shopHousesAtlas.length; i++) {
            const sp = MapManager.Instance.shopHousesAtlas[i].getSpriteFrame(name);
            if (sp) {
                return sp;
            }
        }

        console.error('getShopHousesAtlas not found=', name);

        return undefined;
    }

    insertPark(park: cc.Node) {
        this.parkMap.push(park);
    }

    insertPass(pass: cc.Node) {
        this.passMap.push(pass);
    }

    getPassLength(): number {
        return this.passMap.length;
    }

    getParkLength(): number {
        return this.parkMap.length;
    }

    insertCar(car: cc.Node) {
        this.carMap.push(car);
    }
    insertCarVip(car: cc.Node) {
        this.carVips.push(car);
    }

    getPark(): cc.Node | undefined {
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.isActive()) {
                return park;
            }
        }

        return undefined;
    }

    getParkByState(state: number): cc.Node | undefined {
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.getState() === state) {
                return park;
            }
        }

        return undefined;
    }

    getParksByState(state: number): cc.Node[] {
        const arr: cc.Node[] = [];
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.getState() === state) {
                arr.push(park);
            }
        }

        return arr;
    }

    getIdleParks(): number {
        let count = 0;
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.getState() === ParkState.Idle) {
                count++;
            }
        }

        return count;
    }

    unPark(state: number): boolean {
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.getState() === state) {
                ts.inIdle();
                return true;
            }
        }

        return false;
    }

    unlockPark(): boolean {
        for (const park of this.parkMap) {
            const ts = park.getComponent(MapPark);
            if (ts.isLock()) {
                if (util.isAppPCGame()) {
                    ts.playMZAction();
                    return true;
                } else if (ts.node.name !== 'park5') {
                    ts.playMZAction();
                    return true;
                }
            }
        }

        return false;
    }

    insertActiveCar(car: cc.Node) {
        this.activeCars.push(car);
    }

    removeActiveCar(car: cc.Node): void {
        const arr = [];
        const id = car.getComponent(Car).getID();
        for (const car of this.activeCars) {
            if (id !== car.getComponent(Car).getID()) {
                arr.push(car);
            }
        }

        this.activeCars = arr;
    }

    clearActiveCar(): void {
        for (const car of this.activeCars) {
            car.destroy();
        }
        this.activeCars = [];
    }

    getAllActiveCarLength(): number {
        return this.activeCars.length;
    }

    getAllStateCars(s: number): cc.Node[] {
        const arr: cc.Node[] = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.getState() === s) {
                arr.push(car);
            }
        }

        return arr;
    }

    getActiveCarsById(id: number): cc.Node[] {
        const cars = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (id === ts.getParentID() && ts.getState() === CarState.Idle) {
                cars.push(car);
            }
        }

        return cars;
    }

    getActiveCarById(id: number): cc.Node | undefined {
        for (const car of this.activeCars) {
            if (id === car.getComponent(Car).getID()) {
                return car;
            }
        }

        return undefined;
    }

    insertWall(wall: cc.Node) {
        this.walls.push(wall);
    }

    //
    isOverlapping(newCar: cc.Node): cc.Node | undefined {
        // 生成当前车子的旋转矩形
        const carWorldPos = newCar.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const carWorldRotation = util.getWorldRotation(newCar);
        const carSize = { width: newCar.width, height: newCar.height };
        const newCarRect = util.getRotatedRectangle(carSize, {
            x: carWorldPos.x,
            y: carWorldPos.y,
            angle: carWorldRotation,
            scale: carSacle,
        });

        const ts = newCar.getComponent(Car);
        const ID = ts.getID();

        for (const car of this.activeCars) {
            if (!car.active) {
                continue;
            }

            const carWorldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const carWorldRotation = util.getWorldRotation(car);
            const carSize = { width: car.width, height: car.height };
            const existingCar = util.getRotatedRectangle(carSize, {
                x: carWorldPos.x,
                y: carWorldPos.y,
                angle: carWorldRotation,
                scale: carSacle,
            });
            // 使用分离轴定理进行旋转矩形碰撞检测
            if (util.isRotatedRectanglesOverlapping(newCarRect, existingCar)) {
                const ts2 = car.getComponent(Car);
                const ID2 = ts2.getID();
                if (ID !== ID2) {
                    if (ts2.isActive()) {
                        return car; // 发生重叠
                    } else if (ts2.getType() === CarType.Garage || ts2.getType() === CarType.GarageMini) {
                        return car; // 发生重叠
                    }
                }
            }
        }
        return undefined; // 没有重叠
    }

    isOverlappingArr(newCar: cc.Node): cc.Node[] {
        // 生成当前车子的旋转矩形
        const carWorldPos = newCar.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const carWorldRotation = util.getWorldRotation(newCar);
        const carSize = { width: newCar.width, height: newCar.height };
        const newCarRect = util.getRotatedRectangle(carSize, {
            x: carWorldPos.x,
            y: carWorldPos.y,
            angle: carWorldRotation,
            scale: carSacle,
        });

        const ts = newCar.getComponent(Car);
        const ID = ts.getID();
        const arr: cc.Node[] = [];
        for (const car of this.activeCars) {
            const carWorldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const carWorldRotation = util.getWorldRotation(car);
            const carSize = { width: car.width, height: car.height };
            const existingCar = util.getRotatedRectangle(carSize, {
                x: carWorldPos.x,
                y: carWorldPos.y,
                angle: carWorldRotation,
                scale: carSacle,
            });
            // 使用分离轴定理进行旋转矩形碰撞检测
            if (util.isRotatedRectanglesOverlapping(newCarRect, existingCar)) {
                const ts2 = car.getComponent(Car);
                const ID2 = ts2.getID();
                if (ID !== ID2) {
                    if (ts2.isActive() || ts2.isRun()) {
                        arr.push(car); // 发生重叠
                    } else if (ts2.getType() === CarType.Garage || ts2.getType() === CarType.GarageMini) {
                        arr.push(car); // 发生重叠
                    }
                }
            }
        }
        return arr; // 没有重叠
    }
    //边界检查
    isWithinBounds(car: cc.Node, scale: number): number[] {
        const carWorldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const carWorldRotation = util.getWorldRotation(car);
        const carSize = { width: car.width, height: car.height };
        const existingCar = util.getRotatedRectangle(carSize, {
            x: carWorldPos.x,
            y: carWorldPos.y,
            angle: carWorldRotation,
            scale,
        });
        //util.Log(carWorldPos.x, carWorldPos.y, carSize, carWorldRotation,scale);
        const types: number[] = [WallType.None];
        for (const wall of this.walls) {
            const wallSize: { width: number; height: number } = { width: wall.width, height: wall.height };
            const worldPos = wall.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const wallWorldRotation = util.getWorldRotation(wall);

            const newCar = util.getRotatedRectangle(wallSize, {
                x: worldPos.x,
                y: worldPos.y,
                angle: wallWorldRotation,
                scale: 1,
            });

            // 使用分离轴定理进行旋转矩形碰撞检测
            if (util.isRotatedRectanglesOverlapping(newCar, existingCar)) {
                types.push(wall.getComponent(MapWall).getWallType());
            }
        }

        return types;
    }

    //传送带边界检查
    isWithinConveyorBounds(car: cc.Node, scale: number): boolean {
        const carWorldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const carWorldRotation = util.getWorldRotation(car);
        const carSize = { width: car.width, height: car.height };
        const existingCar = util.getRotatedRectangle(carSize, {
            x: carWorldPos.x,
            y: carWorldPos.y,
            angle: carWorldRotation,
            scale,
        });
        //util.Log(carWorldPos.x, carWorldPos.y, carSize, carWorldRotation,scale);
        for (const wall of this.conveyorWalls) {
            const wallSize: { width: number; height: number } = { width: wall.width, height: wall.height };
            const worldPos = wall.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const wallWorldRotation = util.getWorldRotation(wall);

            const newCar = util.getRotatedRectangle(wallSize, {
                x: worldPos.x,
                y: worldPos.y,
                angle: wallWorldRotation,
                scale: 1,
            });

            // 使用分离轴定理进行旋转矩形碰撞检测
            if (util.isRotatedRectanglesOverlapping(newCar, existingCar)) {
                return true;
            }
        }

        return false;
    }
    //
    handerPassenger(isSort = false): number {
        let len = 0;

        if (isSort) {
            this.carMap.sort((a, b) => {
                return a.getComponent(Car).ParkIndex() - b.getComponent(Car).ParkIndex();
            });
        }

        if (this.delayTime <= 0) {
            while (this.passMap.length > 0) {
                const ret = 0;

                const arr = this.carVips.concat(this.carMap);
                for (const car of arr) {
                    const ts = car.getComponent(Car);
                    if (ts.isBusy()) {
                        continue;
                    }
                    const pass = this.passMap[0];
                    if (pass.getComponent(MapPass).getType() !== ts.getColor()) {
                        //util.Log(pass.getComponent(MapPass).getType(),ts.getColor())
                        continue;
                    }

                    this.passMap.shift();
                    MapManager.Instance.movePass();

                    const worldPos = car.convertToWorldSpaceAR(cc.v3(0, 0, 0));
                    const nodePos = pass.parent.convertToNodeSpaceAR(worldPos);
                    const worldPos2 = this.farmerRoot.convertToWorldSpaceAR(cc.v3(0, 0, 0));
                    const nodePos2 = pass.parent.convertToNodeSpaceAR(worldPos2);

                    ts.addPass();

                    cc.tween(pass)
                        .to(0.1 * PassSpeed, { position: nodePos2 })
                        .call(() => {
                            this.emitUI(UIEventName.UIGame_playBanyunb);
                        })
                        .to(0.1 * PassSpeed, { position: nodePos })
                        .call(() => {
                            this.delayTime = 0;
                            ts.createPass();
                        })
                        .removeSelf()
                        .start();

                    len++;

                    // ret++;

                    this.delayTime = this.delayInveral;

                    return len;
                }

                if (0 === ret) {
                    break;
                }
            }
        }

        return len;
    }

    resetPassroot(root: cc.Node): void {
        this.passRoot = root;
    }
    resetFarmerroot(root: cc.Node): void {
        this.farmerRoot = root;
    }

    resetPassVip(color: number, count: number): void {
        //遍历现有this.passMap，找到count个color
        let curIndex = 0;
        for (let i = 0; i < this.passMap.length; i++) {
            const passNode = this.passMap[i];
            const ts = passNode.getComponent(MapPass);
            if (color === ts.getType()) {
                [this.passMap[i], this.passMap[curIndex]] = [this.passMap[curIndex], this.passMap[i]];

                curIndex++;
                count--;
                if (count <= 0) {
                    break;
                }
            }
        }

        // 重新排列节点位置
        for (let i = 0; i < this.passMap.length; i++) {
            const passNode = this.passMap[i];
            if (i < this.startPassIndex) {
                // 前 startPassIndex 部分排列
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;
                passNode.setPosition(cc.v3(PASS_START_X + PASS_SIZE * (this.startPassIndex - i - 1), PASS_START_Y));
            } else if (this.specialIndex > i) {
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;
                passNode.setPosition(
                    cc.v3(PASS_START_X + PASS_SIZE * (this.specialIndex - i - 1) - 15, PASS_START_Y + PASS_SIZE / 2),
                );
            } else if (i < this.midPassIndex) {
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;
                passNode.setPosition(
                    cc.v3(PASS_START_X - 55 + PASS_SIZE * (i - this.startPassIndex), PASS_START_Y + PASS_SIZE + 12),
                );
            } else {
                if (i >= this.endPassIndex) {
                    passNode.getChildByName('icon').opacity = 0;
                    passNode.active = false;
                } else if (i === this.endPassIndex - 1) {
                    passNode.getChildByName('icon').opacity = 125;
                    passNode.active = true;
                } else {
                    passNode.getChildByName('icon').opacity = 255;
                    passNode.active = true;
                }

                passNode.setPosition(
                    cc.v3(
                        PASS_START_X + PASS_SIZE * (this.startPassIndex - 6) + 20,
                        PASS_START_Y + 30 + 22 * (i - this.midPassIndex + 2),
                    ),
                );
            }
        }
    }

    movePass() {
        for (let i = 0; i < this.passMap.length; i++) {
            if (i < this.startPassIndex) {
                this.passMap[i].active = true;
                if (this.passMap[i].position.x >= PASS_START_X) {
                    cc.tween(this.passMap[i])
                        .to(0.2 * PassSpeed, {
                            position: cc.v3(PASS_START_X + PASS_SIZE * (this.startPassIndex - i - 1), PASS_START_Y),
                            opacity: 255,
                        })
                        .start();
                } else {
                    cc.tween(this.passMap[i])
                        .to(0.2 * PassSpeed, {
                            position: cc.v3(PASS_START_X + PASS_SIZE * (this.startPassIndex - i - 1), PASS_START_Y),
                        })
                        .start();
                }
            } else if (this.specialIndex > i) {
                cc.tween(this.passMap[i])
                    .to(0.2 * PassSpeed, {
                        position: cc.v3(
                            PASS_START_X + PASS_SIZE * (this.specialIndex - i - 1) - 15,
                            PASS_START_Y + PASS_SIZE / 2,
                        ),
                        opacity: 255,
                    })
                    .start();
            } else if (this.midPassIndex > i) {
                this.passMap[i].active = true;
                if (this.passMap[i].position.x > PASS_START_X) {
                    cc.tween(this.passMap[i])
                        .to(0.2 * PassSpeed, {
                            position: cc.v3(
                                PASS_START_X - 55 + PASS_SIZE * (i - this.startPassIndex),
                                PASS_START_Y + PASS_SIZE + 12,
                            ),
                            opacity: 255,
                        })
                        .start();
                } else {
                    cc.tween(this.passMap[i])
                        .to(0.1 * PassSpeed, { position: cc.v3(PASS_START_X, PASS_START_Y), opacity: 255 })
                        .to(0.1 * PassSpeed, {
                            position: cc.v3(
                                PASS_START_X - 55 + PASS_SIZE * (i - this.startPassIndex),
                                PASS_START_Y + PASS_SIZE + 12,
                            ),
                        })
                        .start();
                }
            } else {
                const x = PASS_START_X + PASS_SIZE * (this.startPassIndex - 6) + 20;
                const y = PASS_START_Y + 30 + 22 * (i - this.midPassIndex + 2);

                if (i >= this.endPassIndex) {
                    this.passMap[i].active = false;

                    cc.tween(this.passMap[i])
                        .to(0.1 * PassSpeed, { opacity: 255 })
                        .to(0.1 * PassSpeed, { position: cc.v3(x, y) })
                        .start();
                } else if (i === this.endPassIndex - 1) {
                    this.passMap[i].active = true;
                    cc.tween(this.passMap[i])
                        .to(0.2 * PassSpeed, { position: cc.v3(x, y) })
                        .start();

                    cc.tween(this.passMap[i].getChildByName('icon'))
                        .to(0.2 * PassSpeed, { opacity: 125 })
                        .start();
                } else {
                    this.passMap[i].active = true;
                    cc.tween(this.passMap[i])
                        .to(0.2 * PassSpeed, { position: cc.v3(x, y) })
                        .start();

                    cc.tween(this.passMap[i].getChildByName('icon'))
                        .to(0.2 * PassSpeed, { opacity: 255 })
                        .start();
                }
            }
        }

        this.emitUI(UIEventName.UIGame_refreshPassNum);
    }
    //
    generatePassColor() {
        //
        let sortIndex = 0;
        const cars = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.getType() > CarType.Van) continue;

            if (ts.isPark()) {
                cars.push(car);
            }
        }

        cars.sort((a, b) => {
            return a.getComponent(Car).ParkIndex() - b.getComponent(Car).ParkIndex();
        });

        for (let i = 0; i < cars.length; i++) {
            const ts = cars[i].getComponent(Car);

            if (sortIndex < 23) {
                //重排后的队列，前23个蔬果是优先按照停车位的车进行塞满
                ts.setLevel(i - 100);
                sortIndex = sortIndex + ts.getMaxpass() - ts.getCurpass();
            } else {
                ts.setLevel(0);
            }
        }
        util.Log('sortIndex=', sortIndex);
        let curLevel = 0;
        const levelCars: Record<number, cc.Node[]> = {};
        levelCars[curLevel] = [];

        // 将车辆按等级排序
        this.activeCars.sort((a, b) => a.getComponent(Car).getLevel() - b.getComponent(Car).getLevel());

        // 分配车辆到相应levelCars
        for (const carNode of this.activeCars) {
            const carTS = carNode.getComponent(Car);
            carTS.generatePass(); // 生成pass

            // 跳过不活跃的车
            if (carTS.isBusy() || carTS.isPark()) continue;

            const level = carTS.getLevel();
            if (level !== curLevel && level >= 0) {
                if (levelCars[curLevel].length > 8) {
                    curLevel++; //curLevel = level;
                    levelCars[curLevel] = [];
                }
            }

            levelCars[curLevel].push(carNode);
        }

        const diff = MapManager.Instance.offsetPercentage; //偏移量
        const change = MapManager.Instance.maxExchanges; //交换次数
        const odd = MapManager.Instance.oddPercentage; //单个数百分比
        //util.Log(diff, change, odd);
        const maxLevel = curLevel;
        let even = 0;
        const maxEven = Math.ceil((10 * (100 - odd)) / 100);
        curLevel = 0;
        while (curLevel <= maxLevel) {
            const curArr = levelCars[curLevel];
            if (curLevel < maxLevel) {
                const count = Math.ceil((levelCars[curLevel + 1].length * diff) / 100);
                //util.Log(count);

                for (let i = 0; i < count; i++) {
                    const car = levelCars[curLevel + 1].shift() as cc.Node;
                    curArr.push(car);
                }
            }

            let curCG = 0;

            while (curCG < change) {
                let ret = 0;
                for (let i = 0; i < curArr.length; i++) {
                    const ts = curArr[i].getComponent(Car);
                    for (let j = i + 2; j < curArr.length; j++) {
                        const ts2 = curArr[j].getComponent(Car);
                        if (ts.getColor() !== ts2.getColor()) {
                            curCG++;
                            ret++;

                            const arr1 = ts.getPasses();
                            const arr2 = ts2.getPasses();

                            let len: number;
                            const rand = Math.ceil(Math.random() * 100);
                            if (rand < odd || even >= maxEven) {
                                len = 3;
                                if (rand < 5) {
                                    len = 1;
                                }

                                even = 0;
                            } else {
                                even++;

                                len = 4;
                                if (rand < 50) {
                                    len = 2;
                                }
                            }

                            for (let z = 0; z < len; z++) {
                                const pass = arr1.shift() as number;
                                arr2.push(pass);

                                const pass2 = arr2.shift() as number;
                                arr1.push(pass2);
                            }

                            ts.setPasses(arr1);
                            ts2.setPasses(arr2);

                            //util.Log(curLevel, len, "CG", ts.getPasses(), ts2.getPasses());
                            break;
                        }
                    }

                    if (curCG >= change) {
                        break;
                    }
                }

                if (0 === ret) {
                    curCG++;
                }
            }

            curLevel++;
        }
    }

    createAllPass(): boolean {
        MapManager.Instance.totalPass = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.getType() > CarType.Van) {
                continue;
            }

            const arr = ts.getPasses();

            for (const v of arr) {
                MapManager.Instance.totalPass.push(v);
            }
        }

        return true;
    }

    sortAllCarIndex() {
        const cars: cc.Node[] = [];
        const conveyorCars: cc.Node[] = [];
        const garageCars: cc.Node[] = [];
        for (const car of this.activeCars) {
            if (car.getComponent(Car).getType() === CarType.Conveyor) {
                conveyorCars.push(car);
            } else {
                cars.push(car);
            }
        }

        cars.sort((a: cc.Node, b: cc.Node) => {
            return a.y - b.y;
        });

        conveyorCars.sort((a: cc.Node, b: cc.Node) => {
            return a.x - b.x;
        });

        for (let i = 0; i < cars.length; i++) {
            cars[i].zIndex = cars.length - i;
        }

        for (let i = 0; i < garageCars.length; i++) {
            garageCars[i].zIndex = cars.length + i;
        }

        if (this.hasLeftConveyor) {
            for (let i = 0; i < conveyorCars.length; i++) {
                conveyorCars[i].zIndex = conveyorCars.length - i;
            }
        } else {
            for (let i = 0; i < conveyorCars.length; i++) {
                conveyorCars[i].zIndex = cars.length + i;
            }
        }
    }

    // 函数：尝试获取两辆不同颜色的车
    getTwoDifferentColorCars(colors: number[], colorMap: Map<number, cc.Node[]>): cc.Node[] {
        if (colors.length < 2) return [];

        // 简单策略：尝试随机挑选两种不同颜色
        let attempts = 0;
        while (attempts < 50) {
            // 限制尝试次数，避免无谓循环
            const color1 = colors[Math.floor(Math.random() * colors.length)];
            const color2 = colors[Math.floor(Math.random() * colors.length)];
            if (color1 !== color2) {
                const arr1: cc.Node[] = colorMap.get(color1) as cc.Node[];
                const arr2: cc.Node[] = colorMap.get(color2) as cc.Node[];
                if (arr1.length > 0 && arr2.length > 0) {
                    // 从各组中弹出一辆车
                    const carA = arr1.shift() as cc.Node;
                    const carB = arr2.shift() as cc.Node;
                    return [carA, carB];
                }
            }
            attempts++;
        }
        return [];
    }

    generationPass(): boolean {
        MapManager.Instance.totalPass = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (CarType.Van < ts.getType()) {
                continue;
            }

            for (let i = 0; i < ts.getMaxpass() - ts.getCurpass(); i++) {
                MapManager.Instance.totalPass.push(ts.getColor());
            }
        }

        return true;
    }

    refreshCar(help = false) {
        //统计前30名顾客颜色
        const obj: Record<number, number> = {};
        const sortArr = []; //统计出场顺序颜色
        for (let i = 0; i < 30; i++) {
            if (i >= this.passMap.length - 1) {
                break;
            }

            const ts = this.passMap[i].getComponent(MapPass);
            if (!obj[ts.getType()]) {
                obj[ts.getType()] = 0;
                sortArr.push(ts.getType());
            }
            obj[ts.getType()]++;
        }
        //刷新当前权重
        this.simulateAllCarsMovement();
        // 将车辆按等级排序
        this.activeCars.sort((a, b) => a.getComponent(Car).getLevel() - b.getComponent(Car).getLevel());
        //根据统计的颜色，找到权重最高对应的颜色车辆与权重最低对应的颜色车辆互换，权重最低为0，最高是this.activeCars.length - 1
        for (let i = this.activeCars.length - 1; i >= 0; i--) {
            const ts = this.activeCars[i].getComponent(Car);
            ts.unLockID();

            if (!ts.canChange()) continue;

            for (let j = 0; j < this.activeCars.length; j++) {
                const ts2 = this.activeCars[j].getComponent(Car);
                if (!ts2.canChange()) continue;

                if (ts.getMaxpass() === ts2.getMaxpass()) {
                    //交换双方的位置、角度、权重
                    const changePos = this.activeCars[i].position.clone();
                    const changeAngle = this.activeCars[i].angle;

                    this.activeCars[i].setPosition(cc.v3(this.activeCars[j].position.x, this.activeCars[j].position.y));
                    this.activeCars[i].angle = this.activeCars[j].angle;

                    this.activeCars[j].setPosition(cc.v3(changePos.x, changePos.y));
                    this.activeCars[j].angle = changeAngle;

                    [this.activeCars[i], this.activeCars[j]] = [this.activeCars[j], this.activeCars[i]];

                    const tsI = this.activeCars[i].getComponent(Car);
                    tsI.setNodeAngle(this.activeCars[i].angle, help);

                    const tsj = this.activeCars[j].getComponent(Car);
                    tsj.setNodeAngle(this.activeCars[j].angle, help);

                    break;
                }
            }
        }

        this.checkAllCanCarMove();
        this.sortAllCarIndex();
        MapManager.Instance.checkAllLockCars(help);
    }

    sortPassZIndex() {
        for (let i = 0; i < this.passMap.length; i++) {
            const pass = this.passMap[i];
            pass.zIndex = this.passMap.length - i;
        }
    }

    restartSortPass() {
        // 前30名按照颜色相同排序
        const sortCount = 30;
        const sortedArr: cc.Node[] = this.passMap.slice(0, sortCount);

        sortedArr.sort((a, b) => {
            const tsA = a.getComponent(MapPass);
            const tsB = b.getComponent(MapPass);
            return tsA.getType() - tsB.getType();
        });
        // 将排序后的前30个节点写回到 this.passMap
        this.passMap.splice(0, sortedArr.length, ...sortedArr);

        // 重新排列节点位置
        for (let i = 0; i < this.passMap.length; i++) {
            const passNode = this.passMap[i];

            if (i < this.startPassIndex) {
                // 前 startPassIndex 部分排列
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;

                passNode.setPosition(cc.v3(PASS_START_X + PASS_SIZE * (this.startPassIndex - i - 1), PASS_START_Y));
            } else if (this.specialIndex > i) {
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;
                passNode.setPosition(
                    cc.v3(PASS_START_X + PASS_SIZE * (this.specialIndex - i - 1) - 15, PASS_START_Y + PASS_SIZE / 2),
                );
            } else if (this.midPassIndex > i) {
                passNode.getChildByName('icon').opacity = 255;
                passNode.active = true;

                passNode.setPosition(
                    cc.v3(PASS_START_X - 55 + PASS_SIZE * (i - this.startPassIndex), PASS_START_Y + PASS_SIZE + 12),
                );
            } else {
                // 超过 midPassIndex 部分排列
                if (i >= this.endPassIndex) {
                    passNode.active = false;
                    passNode.getChildByName('icon').opacity = 0;
                } else if (i === this.endPassIndex - 1) {
                    passNode.active = true;
                    passNode.getChildByName('icon').opacity = 125;
                } else {
                    passNode.active = true;
                    passNode.getChildByName('icon').opacity = 255;
                }
                passNode.setPosition(
                    cc.v3(
                        PASS_START_X + PASS_SIZE * (this.startPassIndex - 6) + 20,
                        PASS_START_Y + 30 + 22 * (i - this.midPassIndex + 2),
                    ),
                );
            }
        }

        //变化动画
        for (let i = 0; i < 30; i++) {
            const ts = this.passMap[i].getComponent(MapPass) as MapPass;
            ts.playAction();
        }

        this.sortPassZIndex();

        this.emitUI(UIEventName.UIGame_checkPass);
    }

    cleanParkCars() {
        MapManager.Instance.simulateAllCarsMovement();
        MapManager.Instance.generatePassColor();

        MapManager.Instance.createAllPass();
        //复活后水果上车应该是23个
        const tp = MapManager.Instance.totalPass;
        if (tp.length > 23) {
            const color = tp[23];
            for (let i = 24; i < tp.length; i++) {
                if (color !== tp[i]) {
                    [tp[23], tp[i]] = [tp[i], tp[23]];
                    break;
                }
            }
        }
        MapManager.Instance.startPass();

        //变化动画
        for (let i = 0; i < 30 && i < this.passMap.length; i++) {
            const ts = this.passMap[i].getComponent(MapPass) as MapPass;
            ts.playAction();
        }
    }

    startPass() {
        this.passRoot.removeAllChildren();
        this.passMap = [];

        for (let i = 0; i < MapManager.Instance.totalPass.length; i++) {
            this.createPass(MapManager.Instance.totalPass[i], MapManager.Instance.totalPass.length - i);
        }

        this.emitUI(UIEventName.UIGame_refreshPassNum);
    }

    createPass(type: number, index: number) {
        const pass = cc.instantiate(MapManager.Instance.passPrefab[type]);
        this.passRoot.addChild(pass);

        pass.setScale(pass.scale * 2);
        pass.zIndex = index;

        if (this.startPassIndex > this.passMap.length) {
            pass.setPosition(
                cc.v3(PASS_START_X + PASS_SIZE * (this.startPassIndex - this.passMap.length - 1), PASS_START_Y),
            );
        } else if (this.specialIndex > this.passMap.length) {
            pass.setPosition(
                cc.v3(
                    PASS_START_X + PASS_SIZE * (this.specialIndex - this.passMap.length - 1) - 15,
                    PASS_START_Y + PASS_SIZE / 2,
                ),
            );
        } else if (this.midPassIndex > this.passMap.length) {
            pass.setPosition(
                cc.v3(
                    PASS_START_X - 55 + PASS_SIZE * (this.passMap.length - this.startPassIndex),
                    PASS_START_Y + PASS_SIZE + 12,
                ),
            );
        } else {
            if (this.passMap.length >= this.endPassIndex) {
                pass.active = false;
                pass.getChildByName('icon').opacity = 0;
            } else if (this.passMap.length === this.endPassIndex - 1) {
                pass.getChildByName('icon').opacity = 125;
            }
            pass.setPosition(
                cc.v3(
                    PASS_START_X + PASS_SIZE * (this.startPassIndex - 6) + 23,
                    PASS_START_Y + 30 + 20 * (this.passMap.length - this.midPassIndex + 2),
                ),
            );
        }

        MapManager.Instance.insertPass(pass);

        const ts = pass.addComponent(MapPass);
        ts.init();
        ts.setType(type);
    }

    simulateAllCarsMovement(): boolean {
        let level = 0;
        const movedCars: cc.Node[] = [];
        const remainingCars: cc.Node[] = []; // 复制一份 existingCars
        const specialCars: cc.Node[] = []; //传送带和停车库
        const parkCars: cc.Node[] = [];
        const converyorCars: cc.Node[] = [];
        const garageCars: cc.Node[] = [];
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.isBusy()) {
                continue;
            }

            if (ts.isPark()) {
                parkCars.push(car);
            } else {
                if (ts.getType() > CarType.Van) {
                    specialCars.push(car);
                } else if (ts.getParentID() > 0) {
                    const parentNode = this.getActiveCarById(ts.getParentID()) as cc.Node;
                    const parentTs = parentNode.getComponent(Car);
                    if (CarType.Conveyor === parentTs.getType()) {
                        converyorCars.push(car);
                    } else if (CarType.Garage === parentTs.getType() || CarType.GarageMini === parentTs.getType()) {
                        garageCars.push(car);
                    }
                } else {
                    remainingCars.push(car);
                }
            }
        }

        while (remainingCars.length > 0) {
            const movedInThisRound = [];
            //util.Log("remainingCars.length=", remainingCars.length);
            // 遍历剩余的车辆，检查哪些车辆可以移动

            const realCars = remainingCars.concat(specialCars);
            //util.Log("realCars.length=", realCars.length);
            for (const car of remainingCars) {
                if (this.canCarMove(car, realCars)) {
                    car.getComponent(Car).setLevel(level);
                    movedInThisRound.push(car);
                } else {
                    //util.Log("没有车辆可以移动 level=", level);
                }
            }

            if (movedInThisRound.length === 0) {
                for (const car of remainingCars) {
                    car.active = false;
                }
                console.error('在这一轮中没有车辆可以移动，出现死锁，重新生成车辆');
                // 在这一轮中没有车辆可以移动，出现死锁，重新生成车辆
                return false;
            }

            // 从 remainingCars 中移除本轮可以移动的车辆
            for (const movedCar of movedInThisRound) {
                const index = remainingCars.indexOf(movedCar);
                if (index !== -1) {
                    remainingCars.splice(index, 1);
                }
            }
            //util.Log("movedInThisRound.length=",movedInThisRound.length);

            movedCars.push(...movedInThisRound);
            level++;
        }

        for (const car of specialCars) {
            car.getComponent(Car).setLevel(level);
        }

        let index = 1;
        for (const car of garageCars) {
            const ts = car.getComponent(Car);
            const frontCar = this.getActiveCarById(ts.getFrontID());

            if (frontCar) {
                const curLevel = frontCar.getComponent(Car).getLevel();
                //util.Log("curLevel=", curLevel);
                car.getComponent(Car).setLevel(curLevel + index);
            } else {
                car.getComponent(Car).setLevel(0);
            }

            index++;
        }
        for (const car of converyorCars) {
            const ts = car.getComponent(Car);
            const frontCar = this.getActiveCarById(ts.getFrontID());
            if (frontCar) {
                const curLevel = frontCar.getComponent(Car).getLevel();
                //util.Log("curLevel=", curLevel);
                car.getComponent(Car).setLevel(curLevel + 1);
            } else {
                car.getComponent(Car).setLevel(0);
            }
        }
        for (const car of parkCars) {
            car.getComponent(Car).setLevel(0);
        }

        return true;
    }
    // 检查单个车辆是否可以移动
    canCarMove(car: cc.Node, otherCars: cc.Node[]): boolean {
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
            car.position = cc.v3(dx, dy);
            //util.Log(car.node.width,car.size.width,car.node.height,car.size.height);

            // 生成移动后车辆的矩形
            const carSize = { width: car.width, height: car.height };
            const movedCarRect = util.getRotatedRectangle(carSize, {
                x: car.position.x,
                y: car.position.y,
                angle: car.angle,
                scale: carSacle,
            });

            // 检查是否与其他未移动的车辆碰撞
            for (const overCar of otherCars) {
                if (overCar === car) continue;
                //util.Log(otherCar.node.width,otherCar.size.width,otherCar.node.height,otherCar.size.height);
                const otherCarSize = { width: overCar.width, height: overCar.height };
                const otherCarRect = util.getRotatedRectangle(otherCarSize, {
                    x: overCar.position.x,
                    y: overCar.position.y,
                    angle: overCar.angle,
                    scale: carSacle,
                });

                if (util.isRotatedRectanglesOverlapping(movedCarRect, otherCarRect)) {
                    // 发生碰撞，无法继续前进
                    car.position = carPos;
                    return false;
                }
            }

            // 检查是否已经离开停车场（超出边界）
            const wallTypes = MapManager.Instance.isWithinBounds(car, carSacle);

            if (wallTypes.length > 1) {
                // 已经离开停车场，视为成功
                car.position = carPos;
                return true;
            }
        }

        car.position = carPos;
        // 移动了最大步数，仍未离开停车场，视为无法移动
        return false;
    }
    //
    checkAllCanCarMove() {
        const speed = 10; // 移动速度
        const maxSteps = 1000; // 最大移动步数
        const carRects = [];
        // 预先计算所有活动车辆的旋转矩形
        for (const newCar of this.activeCars) {
            const ts = newCar.getComponent(Car);

            if (ts.getParentID() > 0) {
                continue;
            }

            const carWorldPos = newCar.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            const carWorldRotation = util.getWorldRotation(newCar);
            const carSize = { width: newCar.width, height: newCar.height };
            carRects.push({
                node: newCar,
                rect: util.getRotatedRectangle(carSize, {
                    x: carWorldPos.x,
                    y: carWorldPos.y,
                    angle: carWorldRotation,
                    scale: carSacle, // 确认carScale已定义
                }),
            });
        }
        // 遍历每辆车，检查移动是否可能
        for (const newCar of this.activeCars) {
            const ts = newCar.getComponent(Car);
            ts.curFront = -1;

            // 跳过不需要检测的车辆
            if (ts.getParentID() > 0 || ts.getLevel() <= 0 || !ts.isActive()) {
                continue;
            }

            const angle = newCar.angle;
            const radians = (-angle * Math.PI) / 180; // 将角度转换为弧度
            const vx = Math.sin(radians); // x方向速度分量
            const vy = Math.cos(radians); // y方向速度分量

            const originalPos = newCar.position.clone(); // 保存原始位置

            let collisionDetected = false;

            // 模拟移动
            for (let i = 1; i <= maxSteps; i++) {
                const dx = vx * speed * i + originalPos.x;
                const dy = vy * speed * i + originalPos.y;
                newCar.position = cc.v3(dx, dy);

                // 计算当前移动后车辆的旋转矩形
                const newCarWorldPos = newCar.convertToWorldSpaceAR(cc.v3(0, 0, 0));
                const newCarWorldRotation = util.getWorldRotation(newCar);
                const newCarSize = { width: newCar.width, height: newCar.height };
                const newCarRect = util.getRotatedRectangle(newCarSize, {
                    x: newCarWorldPos.x,
                    y: newCarWorldPos.y,
                    angle: newCarWorldRotation,
                    scale: carSacle,
                });

                // 检测是否与其他车辆重叠
                for (const { node: existingCar, rect: existingCarRect } of carRects) {
                    const existingCarTS = existingCar.getComponent(Car);

                    if (newCar !== existingCar && util.isRotatedRectanglesOverlapping(newCarRect, existingCarRect)) {
                        if (
                            existingCarTS.isActive() ||
                            existingCarTS.getType() === CarType.Garage ||
                            existingCarTS.getType() === CarType.GarageMini
                        ) {
                            ts.curFront = existingCarTS.getID();
                            ts.frontPos = newCar.position.clone();
                            collisionDetected = true;
                            break;
                        }
                    }
                }

                if (collisionDetected) break;

                // 检测是否超出地图边界
                const wallTypes = MapManager.Instance.isWithinBounds(newCar, 1);
                if (wallTypes.length > 1) {
                    // collisionDetected = true;
                    break;
                }
            }

            // 恢复原始位置
            newCar.position = originalPos;
        }
    }

    //
    update(dt: number): void {
        this.delayTime -= dt;
    }

    public checkAllLockCars(help: boolean) {
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.isActive() && ts.isCarLock()) {
                const overCar = MapManager.Instance.getActiveCarById(ts.curFront);
                if (overCar && overCar.getComponent(Car).isActive()) continue;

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
                    car.position = cc.v3(dx, dy);
                    const overCar = MapManager.Instance.isOverlapping(car);

                    if (overCar) {
                        ts.frontPos = car.position.clone();
                        ts.curFront = overCar.getComponent(Car).getID();

                        car.position = carPos;
                        break;
                    }

                    const wallTypes = MapManager.Instance.isWithinBounds(car, 1);
                    if (wallTypes.length > 1) {
                        ts.unCarLock(help);

                        car.position = carPos;
                        break;
                    }
                }

                car.position = carPos;
            }
        }
    }

    public checkAllIceCars(carGoCount: number, help: boolean) {
        for (const car of this.activeCars) {
            const ts = car.getComponent(Car);
            if (ts.isActive() && ts.isCarIce()) {
                ts.handleIceState(carGoCount, help);
            }
        }
    }
}
