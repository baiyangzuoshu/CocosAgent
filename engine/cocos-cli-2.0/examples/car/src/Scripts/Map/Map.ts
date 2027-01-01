import { util } from '../../FrameWork/Utils/util';
import { carSacle, CarType } from '../Constant';
import MapManager from '../Manager/MapManager';
import type { WorldCar } from '../types';
import Conveyor from './Conveyor';
import Garage from './Garage';
import MapCar from './MapCar';

export default class Map extends cc.Component {
    // 存储已生成车子的节点、尺寸和旋转角度
    existingCars: { node: cc.Node; size: { width: number; height: number }; angle: number; level: number }[] = [];

    root!: cc.Node;
    walls: cc.Node[] = [];
    simulateTime = 10;
    wallBg!: cc.Node;
    wallRect:
        | { x: number; y: number; size: { width: number; height: number }; angle: number; scale: number }
        | undefined;

    onLoad() {
        this.root = this.node.getChildByName('root');
        this.wallBg = this.node.getChildByName('wall').getChildByName('bg');
        const wall = this.node.getChildByName('wall');
        const left = wall.getChildByName('left');
        const right = wall.getChildByName('right');
        const top = wall.getChildByName('top');
        const bottom = wall.getChildByName('bottom');

        this.updateWallBg({ width: this.wallBg.width, height: this.wallBg.height });

        this.walls.push(left);
        this.walls.push(right);
        this.walls.push(top);
        this.walls.push(bottom);

        this.root.removeAllChildren();
    }

    updateWallBg(wallSize: { width: number; height: number }): void {
        if (!this.wallBg) return;

        this.wallBg.width = wallSize.width;
        this.wallBg.height = wallSize.height;
        //
        const worldPos = this.wallBg.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const bgWorldRotation = util.getWorldRotation(this.wallBg);
        // 定义旋转矩形的参数
        this.wallRect = {
            x: worldPos.x, // 矩形中心的 x 坐标
            y: worldPos.y, // 矩形中心的 y 坐标
            size: { width: this.wallBg.width, height: this.wallBg.height }, // 矩形的尺寸
            angle: bgWorldRotation, // 矩形的旋转角度（度数）
            scale: 1, // 缩放比例
        };
    }

    //
    randomColorCarFromData(arr: WorldCar[]) {
        // 按照 level 属性对数组 arr 进行排序
        arr.sort((a, b) => a['level'] - b['level']);
        return true;
    }

    //
    generateCarsFromData(arr: WorldCar[]) {
        this.existingCars = [];
        this.root.angle = 0;
        MapManager.Instance.clearActiveCar();

        this.randomColorCarFromData(arr);
        for (const carData of arr) {
            if (!carData['type'] || !carData['nodePos']) return;
            // 创建车子节点
            const carNode = cc.instantiate(MapManager.Instance.carPrefab[carData['type']]);
            // 添加车子到场景
            this.root.addChild(carNode);
            carNode.position = cc.v3(carData['nodePos']['x'] + 0, carData['nodePos']['y'] - 0);
            carNode.scale = carSacle;
            // 设置车子的旋转角度
            carNode.angle = util.getLocalRotation(carNode, carData['worldRotate']);

            const carSize = { width: carNode.width, height: carNode.height };
            // 记录新车子的位置、尺寸和角度
            this.existingCars.push({
                node: carNode,
                size: carSize,
                angle: carNode.angle,
                level: this.existingCars.length,
            });

            let ts;

            if (carData['type'] === CarType.Conveyor) {
                ts = carNode.addComponent(Conveyor);
            } else if (carData['type'] === CarType.Garage || carData['type'] === CarType.GarageMini) {
                ts = carNode.addComponent(Garage);
            } else {
                ts = carNode.addComponent(MapCar);
            }

            if (carData['color'] <= 0) {
                carData['color'] = 1;
            }

            ts.setIceLevel(carData['iceLevel']);
            ts.setIceState(carData['iceState']);
            ts.setDirState(carData['hideDir']);
            ts.setColorState(carData['hideColor']);
            ts.initData({ level: carData['level'], t: carData['type'], angle: carNode.angle, c: carData['color'] });
            ts.resetID(carData['id']);
            ts.setFrontID(carData['frontID']);
            ts.setParentID(carData['parentID'] || 0);
            //util.Log(carData["frontID"] || 0, carData["level"]);
            if (ts.getID() <= 0) {
                console.error('ts.getID()<=0');
            }

            MapManager.Instance.insertActiveCar(carNode);
        }

        MapManager.Instance.checkAllCanCarMove();
        MapManager.Instance.generatePassColor();
        MapManager.Instance.createAllPass();

        MapManager.Instance.sortAllCarIndex();
    }
}
