import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Category {
    readonly id?: string;
    readonly name?: string;
}

export class ConfigCar_Category {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Category> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-category');
        return data ? (data as Record<string, IConfigCar_Category>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Category | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-category', id);
        return data ? (data as IConfigCar_Category) : undefined;
    }
}
