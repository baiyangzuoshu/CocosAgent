import HttpManager from '../../FrameWork/manager/HttpManager';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { util } from '../../FrameWork/Utils/util';
import { ArtPath, BundleName, D3Path, NetRequestCode, UIName } from '../Constant';
import type { BlockData, MapData } from '../types';
import { type ErrorResponse, type RoleInfoRespose, type ShopBuyPowerRequest } from '../types';

export default class SpriteAtlasManager extends cc.Component {
    private static Instance: SpriteAtlasManager;
    public fangkuaiSpriteAtlas!: cc.SpriteAtlas;
    public stageData: Map<number, string[]> = new Map<number, string[]>();
    public blockData: Map<string, cc.Prefab> = new Map<string, cc.Prefab>();
    public ArtData: Map<string, cc.Prefab> = new Map<string, cc.Prefab>();
    public doorAtlas: Map<string, cc.SpriteAtlas> = new Map<string, cc.SpriteAtlas>();
    public path = D3Path;

    onLoad() {
        SpriteAtlasManager.Instance = this;
    }

    public static getInstance() {
        return SpriteAtlasManager.Instance;
    }

    public getPath() {
        return this.path;
    }

    public async loadFangkuaiSpriteAtlas() {
        this.fangkuaiSpriteAtlas = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'pList/fangkuai',
            cc.SpriteAtlas,
        )) as cc.SpriteAtlas;
        for (let i = 1; i <= 31; i++) {
            //const prefab = await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, SpriteAtlasManager.getInstance().getPath()+"Block/box/box" + i, cc.Prefab) as cc.Prefab;
            //this.blockData.set("box" + i, prefab);
        }

        const nianhePrefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/nianhe`,
            cc.Prefab,
        )) as cc.Prefab;
        this.blockData.set('nianhe', nianhePrefab);
        const unionPrefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/union`,
            cc.Prefab,
        )) as cc.Prefab;
        this.blockData.set('union', unionPrefab);

        for (let i = 1; i <= 3; i++) {
            const prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `Art/prefab/FX_fensui_${i}`,
                cc.Prefab,
            )) as cc.Prefab;
            this.ArtData.set(`Art/prefab/FX_fensui_${i}`, prefab);
        }
        for (let i = 1; i <= 3; i++) {
            const prefab = (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `Art/prefab/FX_fensui_cai${i}`,
                cc.Prefab,
            )) as cc.Prefab;
            this.ArtData.set(`Art/prefab/FX_fensui_cai${i}`, prefab);
        }
    }

    public async loadDoorSpriteAtlas() {
        this.doorAtlas.set(
            'ckh-1',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/ckh-1`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
        this.doorAtlas.set(
            'ckh-2',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/ckh-2`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
        this.doorAtlas.set(
            'ckh-3',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/ckh-3`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
        this.doorAtlas.set(
            'cks-1',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/cks-1`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
        this.doorAtlas.set(
            'cks-2',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/cks-2`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
        this.doorAtlas.set(
            'cks-3',
            (await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}door/out/cks-3`,
                cc.SpriteAtlas,
            )) as cc.SpriteAtlas,
        );
    }

    loadStageList(stageList: string[]) {
        if (!stageList || stageList.length <= 0) {
            return;
        }

        for (const stage of stageList) {
            const data = JSON.parse(stage) as MapData;
            const blockData = data['blockData'] as BlockData[];
            const doorData = data['doorData'] as BlockData[];
            const names = [];
            for (const block of blockData) {
                if (names.indexOf(block['name']) < 0) {
                    names.push(block['name']);
                }
            }
            for (const door of doorData) {
                if (names.indexOf(door['name']) < 0) {
                    names.push(door['name']);
                }
            }

            SpriteAtlasManager.getInstance().stageData.set(data['id'], names);
            util.Log('stage', data['id'], names);
        }
    }

    public async preloadRes() {
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}wall/wall1001`,
            cc.Prefab,
        );
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}wall/wall1002`,
            cc.Prefab,
        );

        for (let i = 1; i <= 30; i++) {
            await ResManager.Instance.IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}Block/box/box${i}`,
                cc.Prefab,
            );
        }
    }

    public async preloadFirstRes() {
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/box/box14`,
            cc.Prefab,
        );
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}wall/wall1001`,
            cc.Prefab,
        );
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}wall/wall1002`,
            cc.Prefab,
        );

        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}door/door3`,
            cc.Prefab,
        );
        await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}door/door9`,
            cc.Prefab,
        );
    }

    public async preloadStageRes(stageID: number) {
        const names = this.stageData.get(stageID);
        if (!names) {
            return;
        }

        await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, ArtPath.FX_fensui_1, cc.Prefab);
        await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, ArtPath.FX_fensui_2, cc.Prefab);
        await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, ArtPath.FX_fensui_3, cc.Prefab);

        for (const name of names) {
            if (name.indexOf('wall') >= 0) {
                await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    `${SpriteAtlasManager.getInstance().getPath()}wall/${name}`,
                    cc.Prefab,
                );
            }
            if (name.indexOf('door') >= 0) {
                await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    `${SpriteAtlasManager.getInstance().getPath()}door/${name}`,
                    cc.Prefab,
                );
            }
            if (name.indexOf('box') >= 0) {
                const prefab = (await ResManager.Instance.IE_GetAsset(
                    BundleName.BundleMain,
                    `${SpriteAtlasManager.getInstance().getPath()}Block/box/${name}`,
                    cc.Prefab,
                )) as cc.Prefab;
                this.blockData.set(name, prefab);
            }
            if (name.indexOf('barrier') >= 0) {
                await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, `Barrier/${name}`, cc.Prefab);
            }
        }
    }

    async loadBoxPrefab(name: string) {
        const path =
            name.indexOf('barrier') === 0
                ? `Barrier/${name}`
                : `${SpriteAtlasManager.getInstance().getPath()}Block/box/${name}`;
        const prefab = (await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, path, cc.Prefab)) as cc.Prefab;
        this.blockData.set(name, prefab);
    }

    public getBoxPrefab(name: string) {
        const rootPrefab = this.blockData.get(name);
        if (!rootPrefab) {
            console.warn('not found rootPrefab:', name, this.blockData);
            this.loadBoxPrefab(name);
        }

        return rootPrefab;
    }

    public async preloadGUI() {
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, 'Art/prefab/FX_tongyong_gang', cc.Prefab);
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, 'Art/prefab/FX_jinbi1', cc.Prefab);
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, 'Art/prefab/FX_ui_saoguang1', cc.Prefab);
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, 'pList/tubiao', cc.SpriteAtlas);
        ResManager.Instance.IE_GetAsset(BundleName.BundleMain, 'pList/jinbi', cc.SpriteAtlas);
        //
        const names = [
            UIName.UIShopLayer,
            UIName.UIShopPrefab,
            UIName.UIRank,
            UIName.UIBoxInfo,
            UIName.UIShop,
            UIName.UISet,
            UIName.UIBagTip,
            UIName.UIBack,
            UIName.UICommonTip,
            UIName.UICommonSkin,
            UIName.UIShareTip,
            UIName.UIDiamondTip,
            UIName.UIDiamondBuy,
            UIName.UIWin,
            UIName.UIFail,
            UIName.UIStageSkill,
            UIName.UIStageWin,
        ];

        for (const name of names) {
            await ResManager.Instance.IE_GetAsset(BundleName.BundleMain, name, cc.Prefab);
        }
    }

    netRoleInfo() {
        HttpManager.Instance.request<ShopBuyPowerRequest, RoleInfoRespose>(
            { msgId: NetRequestCode.roleInfo, param: { 'id': 0 } },
            this._onRoleInfoSuccess.bind(this),
            this._setRoleInfoFailed.bind(this),
        );
    }

    private _setRoleInfoFailed(data: ErrorResponse) {
        util.Log('_setRoleInfoFailed failed, code=', data['msgId'], ' msg=', data['msg']);
    }

    private _onRoleInfoSuccess(data: ShopBuyPowerRequest) {
        util.Log('_onRoleInfoSuccess failed, code=', data);
    }
}
