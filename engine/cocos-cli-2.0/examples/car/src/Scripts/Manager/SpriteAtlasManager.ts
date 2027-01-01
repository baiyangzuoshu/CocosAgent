import { ResManager } from '../../FrameWork/manager/ResManager';
import { util } from '../../FrameWork/Utils/util';
import { BundleName, ColorCar, TableName } from '../Constant';
import { type IConfigCar_Rank } from '../etc/config/ConfigCar_Rank';

export default class SpriteAtlasManager extends cc.Component {
    public static Instance: SpriteAtlasManager;
    public carAtlas: Record<number, cc.SpriteAtlas[]> = {};
    public colorAtlas: Record<number, cc.SpriteAtlas[]> = {};
    public shadowAtlas: Record<number, cc.SpriteAtlas> = {};
    public porttopAtlas!: cc.SpriteAtlas;
    public names: IConfigCar_Rank[] = [];

    onLoad() {
        SpriteAtlasManager.Instance = this;
    }

    async loadCarPrefab() {
        const arr = [4, 6, 10];
        const carPromises: Promise<void>[] = [];
        const colorPromises: Promise<void>[] = [];

        for (const index of arr) {
            this.carAtlas[index] = [];
            const carLoadPromises = ColorCar.map(async (c, idx) => {
                const path = `Car/close/${index}/${c}_${index}`;
                const sa = (await ResManager.Instance.IE_GetAsset(BundleName, path, cc.SpriteAtlas)) as cc.SpriteAtlas;
                this.carAtlas[index][idx] = sa;
            });
            carPromises.push(Promise.all(carLoadPromises).then());
        }

        const porttopPromise = ResManager.Instance.IE_GetAsset(BundleName, 'Car/port', cc.SpriteAtlas).then(sa => {
            this.porttopAtlas = sa as cc.SpriteAtlas;
        });

        this.shadowAtlas = {};
        for (const index of arr) {
            this.colorAtlas[index] = [];
            const validColors = ColorCar.slice(0, ColorCar.length - 2);

            const colorLoadPromises = validColors.map(async (c, idx) => {
                const path = `Car/color/${index}/${c}_${index}`;
                const sa = (await ResManager.Instance.IE_GetAsset(BundleName, path, cc.SpriteAtlas)) as cc.SpriteAtlas;
                this.colorAtlas[index][idx] = sa;
            });
            colorPromises.push(Promise.all(colorLoadPromises).then());

            const shadowPromise = ResManager.Instance.IE_GetAsset(
                BundleName,
                `Car/shadow/shadow_${index}`,
                cc.SpriteAtlas,
            ).then(sa => {
                this.shadowAtlas[index] = sa as cc.SpriteAtlas;
            });
            colorPromises.push(shadowPromise);
        }

        const jsonData = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_rank,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData.json) {
            this.names.push(jsonData.json[key]);
        }

        await Promise.all([...carPromises, porttopPromise, ...colorPromises]);

        util.Log('loadCarPrefab end');
    }

    // update (dt) {}
}
