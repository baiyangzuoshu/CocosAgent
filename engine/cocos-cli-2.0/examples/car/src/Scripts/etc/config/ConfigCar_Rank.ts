import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Rank {
    readonly id: string;
    readonly name: string;
}

export class ConfigCar_Rank {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Rank> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-rank');
        return data ? (data as Record<string, IConfigCar_Rank>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Rank | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-rank', id);
        return data ? (data as IConfigCar_Rank) : undefined;
    }
}
