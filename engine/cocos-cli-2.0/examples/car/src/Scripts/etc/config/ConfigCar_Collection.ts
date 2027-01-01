import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Collection {
    readonly id?: string;
    readonly area?: number;
    readonly name: string;
    readonly pic?: string;
    readonly sort?: number;
    readonly recommendation: string;
}

export class ConfigCar_Collection {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Collection> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-collection');
        return data ? (data as Record<string, IConfigCar_Collection>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Collection | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-collection', id);
        return data ? (data as IConfigCar_Collection) : undefined;
    }
}
