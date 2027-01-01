import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Map {
    readonly id?: string;
    readonly name?: string;
    readonly map?: number;
    readonly icon?: number;
    readonly level: number;
    readonly star: number;
    readonly bg: number;
    readonly color?: string;
    readonly gold?: number;
    readonly diff?: number;
    readonly odd?: number;
    readonly change?: number;
}

export class ConfigCar_Map {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Map> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-map');
        return data ? (data as Record<string, IConfigCar_Map>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Map | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-map', id);
        return data ? (data as IConfigCar_Map) : undefined;
    }
}
