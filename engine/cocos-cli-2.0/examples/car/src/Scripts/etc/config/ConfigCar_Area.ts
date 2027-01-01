import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Area {
    readonly id?: string;
    readonly name?: string;
}

export class ConfigCar_Area {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Area> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-area');
        return data ? (data as Record<string, IConfigCar_Area>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Area | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-area', id);
        return data ? (data as IConfigCar_Area) : undefined;
    }
}
