import { util } from '../../FrameWork/Utils/util';
import { resources } from '../../platform/resources';
import Utils from '../etc/Utils';

export class TablesHelper {
    private _tb_i18n: Record<string, string> | undefined;

    public getI18n(key: string): string {
        let ret = this._tb_i18n && this._tb_i18n[key];
        if (!ret) {
            util.Log({ c: 'TablesHelper', f: 'getI18n', m: `key: ${key} not found` });
            ret = '';
        }
        return ret;
    }

    public async getConfig(tbName: string, id?: string): Promise<unknown> {
        tbName = `Tables/${tbName}`;

        const asset = await resources.asset(tbName);
        const jsonData = asset && (asset as cc.JsonAsset).json;
        if (jsonData === undefined) return;

        let ret = id === undefined ? jsonData : jsonData[id];
        ret = ret !== undefined ? Utils.cloneObject(ret) : undefined;

        return ret;
    }

    private static _instance: TablesHelper;

    public static getInstance(): TablesHelper {
        if (!TablesHelper._instance) {
            TablesHelper._instance = new TablesHelper();
        }
        return TablesHelper._instance;
    }
}
