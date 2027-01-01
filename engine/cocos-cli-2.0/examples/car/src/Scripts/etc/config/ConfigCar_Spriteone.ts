import { util } from '../../../FrameWork/Utils/util';
import { TablesHelper } from '../../helper/TablesHelper';

export interface IConfigCar_Spriteone {
    readonly id?: string;
    readonly name?: string;
    readonly type: number;
    readonly angle?: string;
    readonly index: number;
}

export class ConfigCar_Spriteone {
    public void() {
        util.Log('test');
    }
    public static async getConfig(): Promise<Record<string, IConfigCar_Spriteone> | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-spriteone');
        return data ? (data as Record<string, IConfigCar_Spriteone>) : undefined;
    }

    public static async getConfigByID(id: string): Promise<IConfigCar_Spriteone | undefined> {
        const data = await TablesHelper.getInstance().getConfig('car-spriteone', id);
        return data ? (data as IConfigCar_Spriteone) : undefined;
    }
}
