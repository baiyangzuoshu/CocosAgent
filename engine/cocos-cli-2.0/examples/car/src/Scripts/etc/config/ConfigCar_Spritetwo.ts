import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Spritetwo {
    readonly id?: string;
    readonly name?: string;
    readonly type: number;
    readonly angle?: string;
    readonly index?: number;
}

export class ConfigCar_Spritetwo {
    public void() {
        util.Log('test');
    }

    public static async getConfig(): Promise<Record<string, IConfigCar_Spritetwo> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-spritetwo');
        return data ? (data as Record<string, IConfigCar_Spritetwo>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Spritetwo | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-spritetwo', id);
        return data ? (data as IConfigCar_Spritetwo) : undefined;
    }
}
