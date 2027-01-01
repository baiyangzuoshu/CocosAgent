import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Shop {
    readonly id: string;
    readonly shopID?: number;
    readonly name: string;
    readonly type?: number;
    readonly pic: string;
    readonly price: number;
    readonly show: number;
    readonly recommendation: string;
    description: string;
}

export class ConfigCar_Shop {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Shop> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-shop');
        return data ? (data as Record<string, IConfigCar_Shop>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Shop | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-shop', id);
        return data ? (data as IConfigCar_Shop) : undefined;
    }
}
