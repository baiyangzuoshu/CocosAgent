import { ResManager } from '../../FrameWork/manager/ResManager';
import { BundleName } from '../Constant';
import type { GlobalData, Shop, TXimage, TXitems, tableItems, tableMap } from '../types';

export default class JsonManager {
    public static instance: JsonManager;
    public static getInstance(): JsonManager {
        if (JsonManager.instance == null) {
            JsonManager.instance = new JsonManager();
        }
        return JsonManager.instance;
    }

    private itemData: tableItems[] = [];
    private shopData: Shop[] = [];
    private globalData: GlobalData[] = [];
    private txData: TXitems[] = [];
    private tbimage: TXimage[] = [];
    private mapData: tableMap[] = [];

    async loadAllJson() {
        const tbItem = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbitem',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        const tbMap = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbmap',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        const tbShop = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbshop',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        const tbGlobal = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbglobal',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        const tbtx = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbtx',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        const image = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Table/json/tbimage',
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const item of tbItem.json) {
            this.itemData.push(item);
        }
        for (const map of tbMap.json) {
            this.mapData.push(map);
        }
        for (const shop of tbShop.json) {
            this.shopData.push(shop);
        }
        for (const global of tbGlobal.json) {
            this.globalData.push(global);
        }
        for (const tbtxItem of tbtx.json) {
            this.txData.push(tbtxItem);
        }

        for (const tbimage of image.json) {
            this.tbimage.push(tbimage);
        }
    }

    public getItemsData() {
        return this.itemData;
    }

    public getMapData() {
        return this.mapData;
    }

    public getShopData() {
        return this.shopData;
    }

    public getGlobalData() {
        return this.globalData;
    }

    public getTxData() {
        return this.txData;
    }
    public getTbimage() {
        return this.tbimage;
    }
}
