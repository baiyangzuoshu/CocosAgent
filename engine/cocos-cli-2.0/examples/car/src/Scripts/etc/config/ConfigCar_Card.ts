import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Card {
    readonly id: string;
    readonly name: string;
    readonly buy: number;
    readonly price: number;
    readonly icon: string;
    readonly time: number;
    readonly day: number;
}

export class ConfigCar_Card {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Card> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-card');
        return data ? (data as Record<string, IConfigCar_Card>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Card | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-card', id);
        return data ? (data as IConfigCar_Card) : undefined;
    }
}
