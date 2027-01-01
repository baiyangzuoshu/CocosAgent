import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Level {
    readonly id: string;
    readonly map: string;
    readonly name: string;
    readonly rank?: number;
}

export class ConfigCar_Level {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Level> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-level');
        return data ? (data as Record<string, IConfigCar_Level>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Level | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-level', id);
        return data ? (data as IConfigCar_Level) : undefined;
    }
}
