import { quietLog } from "../../platform/log";
import Car from '../Map/Car';
import { WorldCar } from '../types';
import GameManager from './GameManager';
import MapManager from './MapManager';

export default class SaveManager {
    private static Instance: SaveManager;
    public static getInstance(): SaveManager {
        if (!SaveManager.Instance) {
            SaveManager.Instance = new SaveManager();
        }
        return SaveManager.Instance;
    }

    private constructor() {
        // 私有构造函数，防止外部实例化
    }

    private saveCars: WorldCar[] = [];
    public totalPass: number[] = [];

    private time = 0;
    private curRefreshNum = 0;
    private curCleanNum = 0;
    private curSortNum = 0;
    private restartNum = 5; //复活次数
    private netChange = 0;
    private netDiff = 0;
    private netOdd = 0;
    private netGold = 0;

    public save(): void {
        //当前蔬菜
        this.totalPass = MapManager.Instance.totalPass;
        //当前技能使用次数
        this.time = GameManager.Instance.time;
        this.curRefreshNum = GameManager.Instance.curRefreshNum;
        this.curCleanNum = GameManager.Instance.curCleanNum;
        this.curSortNum = GameManager.Instance.curSortNum;
        this.restartNum = GameManager.Instance.restartNum;
        //当前关卡种子数据
        this.netChange = GameManager.Instance.netChange;
        this.netDiff = GameManager.Instance.netDiff;
        this.netOdd = GameManager.Instance.netOdd;
        this.netGold = GameManager.Instance.netGold;
        //当前车子
        this.saveCars = [];
        for (const carNode of MapManager.Instance.activeCars) {
            const ts = carNode.getComponent(Car);

            const car = new WorldCar();
            car.nodePos = new cc.Vec3(Math.floor(carNode.x), Math.floor(carNode.y), 0);
            car.worldPos = new cc.Vec3(Math.floor(carNode.x), Math.floor(carNode.y), 0);
            car.type = ts.getType();
            car.worldRotate = 0;
            car.color = ts.getColor();
            car.id = ts.getID();
            car.level = ts.getLevel();
            car.hideDir = ts.getHideDir();
            car.hideColor = ts.getHideColor();
            //传送带和停车场
            car.parentID = ts.getParentID();
            car.frontID = ts.getFrontID();
            //car.cars = ts.getCars();
            //冰冻车
            car.iceState = ts.getIceState();
            car.iceLevel = ts.getIceLevel();

            //当前状态
            car.state = ts.getState();
            //
            this.saveCars.push(car);
        }
    }

    public print(): void {
        quietLog('当前蔬菜：', this.totalPass);
        quietLog(
            '当前技能使用次数：',
            this.time,
            this.curRefreshNum,
            this.curCleanNum,
            this.curSortNum,
            this.restartNum,
        );
        quietLog('当前关卡种子数据：', this.netChange, this.netDiff, this.netOdd, this.netGold);
    }
}
