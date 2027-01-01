import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BundleName,
    NetRequestCode,
    ShopType,
    SoundID,
    TableName,
    TipText,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import { ConfigCar_Shop, type IConfigCar_Shop } from '../etc/config/ConfigCar_Shop';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';
import { LoginRequest } from '../requests/LoginRequest';
import UICarInfoUICtrl from './UICarInfoUICtrl';
import UITipUICtrl from './UITipUICtrl';

const gridHeiht = 200;
const gridX = -470;

export default class UIShopUICtrl extends UIComponent {
    private goldNode: cc.Node | undefined;
    private ownScrollView!: cc.ScrollView;
    private allScrollView!: cc.ScrollView;
    private otherScrollView!: cc.ScrollView;
    private cloneItem: cc.Node | undefined;
    private type: number = ShopType.Car;
    private btnAwaitTime = 0;
    private awaitInvertal = 0.3;
    private ownLen = 0;
    private otherLen = 0;

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.goldNode = this.getChildByUrl('gold/num');

        const item = this.getChildByUrl('ownScrollView/view/content/item');
        this.cloneItem = cc.instantiate(item);

        this.ownScrollView = this.getChildByUrl('ownScrollView').getComponent(cc.ScrollView);
        this.allScrollView = this.getChildByUrl('allScrollView').getComponent(cc.ScrollView);
        this.otherScrollView = this.getChildByUrl('otherScrollView').getComponent(cc.ScrollView);
        this.ownScrollView.node.active = false;
        this.allScrollView.node.active = false;
        this.otherScrollView.node.active = false;

        this.refreshTop(this.getChildByUrl('bottom/all').getComponent(cc.Button));
        this.refreshLeft(this.getChildByUrl('left1').getComponent(cc.Button));

        this.AddButtonListener('closeBtn', this.onBtnClick, this);

        this.AddButtonListener('bottom/all', this.onSwitchTopClick, this);
        this.AddButtonListener('bottom/own', this.onSwitchTopClick, this);
        this.AddButtonListener('bottom/other', this.onSwitchTopClick, this);
        this.AddButtonListener('left1', this.onSwitchLeftClick, this);
        this.AddButtonListener('left2', this.onSwitchLeftClick, this);

        this.refreshGold();

        this.addUIEventListener(UIEventName.UIShop_refreshUI, this.refreshUI, this);
        //
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Picture, token: LoginRequest.token, param: {} },
            this._onPictureSuccess.bind(this),
            this._onPictureFailed.bind(this),
        );
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    _onPictureSuccess(res: unknown) {
        const responseData: { picture: number; items: []; house: [] } = res as {
            picture: number;
            items: [];
            house: [];
        };
        PlayerManager.Instance.showPicture = responseData['picture'];
        PlayerManager.Instance.ownPictures = [];

        for (const val of responseData['items']) {
            const item: { id: number } = val;
            PlayerManager.Instance.ownPictures.push(item['id']);
        }

        for (const val of responseData['house']) {
            const item: { id: number } = val;
            PlayerManager.Instance.ownPictures.push(item['id']);
        }
        util.Log(PlayerManager.Instance.ownPictures);

        this.refreshUI();
    }

    _onPictureFailed(err: unknown) {
        util.Log(err);
    }

    async refreshUI() {
        await this.loadAllItem();
        this.ownLen = await this.loadOwnItem();
        this.otherLen = await this.loadOtherItem();

        this.getChildByUrl('tip/ownTip').active = this.ownLen === 0 && this.getChildByUrl('bottom/own/selected').active;
        this.getChildByUrl('tip/otherTip').active =
            this.otherLen === 0 && this.getChildByUrl('bottom/other/selected').active;
    }

    refreshGold() {
        if (this.goldNode) {
            this.goldNode.getComponent(cc.Label).string = util.formatToWan(PlayerManager.Instance.curGold);
        }
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIShop);
    }

    onSwitchTopClick(btn: cc.Button) {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        this.refreshTop(btn);
    }

    refreshTop(btn: cc.Button) {
        const arr = ['all', 'own', 'other'];
        for (const item of arr) {
            const selected = this.getChildByUrl(`bottom/${item}/selected`);
            selected.active = btn.node.name === item;
        }

        if (this.ownScrollView) {
            this.ownScrollView.node.active = btn.node.name === 'own';
        }
        if (this.allScrollView) {
            this.allScrollView.node.active = btn.node.name === 'all';
        }
        if (this.otherScrollView) {
            this.otherScrollView.node.active = btn.node.name === 'other';
        }

        if (this.ownScrollView.node.active) {
            this.getChildByUrl('tip/ownTip').active = this.ownLen === 0;
            this.getChildByUrl('tip/otherTip').active = false;
        } else if (this.allScrollView.node.active) {
            this.getChildByUrl('tip/ownTip').active = false;
            this.getChildByUrl('tip/otherTip').active = false;
        } else if (this.otherScrollView.node.active) {
            this.getChildByUrl('tip/ownTip').active = false;
            this.getChildByUrl('tip/otherTip').active = this.otherLen === 0;
        }
    }

    onSwitchLeftClick(btn: cc.Button) {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.refreshLeft(btn);
    }

    refreshLeft(btn: cc.Button) {
        const arr = ['left1', 'left2'];
        for (let i = 0; i < arr.length; i++) {
            const selected = this.getChildByUrl(`${arr[i]}/selected`);
            const un = this.getChildByUrl(`${arr[i]}/un`);
            un.active = btn.node.name !== arr[i];
            selected.active = btn.node.name === arr[i];
            if (selected.active) {
                this.type = i + ShopType.Car;
            }
        }

        this.refreshUI();
    }

    isShow(data: IConfigCar_Shop) {
        if (data['show'] === 1) {
            return true;
        }

        const id = data['id'];
        const yearPart = id.slice(0, 2);
        const monthPart = id.slice(2);

        const year = 2000 + parseInt(yearPart, 10);
        const month = parseInt(monthPart, 10);

        const parsedDate = new Date(year, month - 1);
        const currentDate = HttpRequest.time;
        if (parsedDate.getTime() < currentDate * 1000) {
            return true;
        } else {
            return false;
        }
    }

    async loadAllItem() {
        const arr: IConfigCar_Shop[] = [];
        const arr2: IConfigCar_Shop[] = [];
        const jsonData2 = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_shop,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData2.json) {
            const item = jsonData2.json[key];
            if (item.type === this.type && this.isShow(item)) {
                if (item.show === 2) {
                    arr2.push(item);
                } else {
                    arr.push(item);
                }
            }
        }

        arr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        arr2.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        arr.push(...arr2);

        if (!this.allScrollView || !this.cloneItem) {
            return;
        }

        const gridNum = 4;
        const maxHeight = gridHeiht * Math.ceil(arr.length / gridNum);
        this.allScrollView.content.height = maxHeight;
        this.allScrollView.content.removeAllChildren();

        for (let i = 0; i < Math.ceil(arr.length / gridNum); i++) {
            const item = cc.instantiate(this.cloneItem);

            this.allScrollView.content.addChild(item);
            item.setPosition(cc.v3(gridX, -i * gridHeiht));

            for (let j = 0; j < gridNum; j++) {
                const index = i * gridNum + j;
                if (index >= arr.length) {
                    break;
                }
                const icon = item.getChildByName(`icon${j + 1}`);
                this.refreshIcon(icon, arr[index]);
            }
        }
    }

    async loadOwnItem() {
        const arr: IConfigCar_Shop[] = [];
        const jsonData2 = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_shop,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData2.json) {
            const item = jsonData2.json[key];
            if (PlayerManager.Instance.ownPictures.includes(Number(item.id))) {
                if (item.type === this.type && this.isShow(item)) {
                    arr.push(item);
                }
            }
        }

        arr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        if (!this.ownScrollView || !this.cloneItem) {
            return 0;
        }

        const gridNum = 4;

        const maxHeight = gridHeiht * Math.ceil(arr.length / gridNum);
        this.ownScrollView.content.height = maxHeight;
        this.ownScrollView.content.removeAllChildren();

        for (let i = 0; i < Math.ceil(arr.length / gridNum); i++) {
            const item = cc.instantiate(this.cloneItem);
            this.ownScrollView.content.addChild(item);

            item.setPosition(cc.v3(gridX, -i * gridHeiht));

            for (let j = 0; j < gridNum; j++) {
                const index = i * gridNum + j;
                if (index >= arr.length) {
                    break;
                }
                const icon = item.getChildByName(`icon${j + 1}`);
                this.refreshIcon(icon, arr[index]);
            }
        }

        return arr.length;
    }

    async loadOtherItem() {
        const arr: IConfigCar_Shop[] = [];
        const jsonData2 = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_shop,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData2.json) {
            const item = jsonData2.json[key];
            if (!PlayerManager.Instance.ownPictures.includes(Number(item.id))) {
                if (item.type === this.type && this.isShow(item)) {
                    arr.push(item);
                }
            }
        }

        arr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        if (!this.otherScrollView || !this.cloneItem) {
            return 0;
        }

        const gridNum = 4;
        const maxHeight = gridHeiht * Math.ceil(arr.length / gridNum);
        this.otherScrollView.content.height = maxHeight;

        this.otherScrollView.content.removeAllChildren();

        for (let i = 0; i < Math.ceil(arr.length / gridNum); i++) {
            const item = cc.instantiate(this.cloneItem);
            this.otherScrollView.content.addChild(item);

            item.setPosition(cc.v3(gridX, -i * gridHeiht));

            for (let j = 0; j < gridNum; j++) {
                const index = i * gridNum + j;
                if (index >= arr.length) {
                    break;
                }
                const icon = item.getChildByName(`icon${j + 1}`);
                this.refreshIcon(icon, arr[index]);
            }
        }

        return arr.length;
    }

    refreshIcon(icon: cc.Node, data: IConfigCar_Shop) {
        icon.active = true;
        const carSprite = icon.getChildByName('sp').getComponent(cc.Sprite);
        const roomSprite = icon.getChildByName('room').getComponent(cc.Sprite);
        carSprite.node.active = data['type'] === ShopType.Car;
        roomSprite.node.active = data['type'] === ShopType.Room;
        if (data['type'] === ShopType.Car) {
            carSprite.spriteFrame = MapManager.Instance.getShopCarsAtlas(data['pic'] as string) as cc.SpriteFrame;
        } else {
            roomSprite.spriteFrame = MapManager.Instance.getShopHousesAtlas(data['pic'] as string) as cc.SpriteFrame;
        }

        const iconName = icon.getChildByName('name').getComponent(cc.Label);
        iconName.string = data['name'] as string;

        const price = icon.getChildByName('buyBtn').getChildByName('price');
        price.getComponent(cc.Label).string = `${util.formatToWan(data['price'] as number, 0)}`;

        const event = icon.getChildByName('event');
        const buy = icon.getChildByName('buyBtn');
        const newNode = icon.getChildByName('new');
        newNode.active = false;
        const show = icon.getChildByName('show');
        const get = icon.getChildByName('get');
        const day = icon.getChildByName('dayBtn');
        const eventBtn = event.getComponent(cc.Button) as unknown as { data: IConfigCar_Shop };
        if (PlayerManager.Instance.ownPictures.includes(Number(data['id']))) {
            get.active = PlayerManager.Instance.showPicture !== Number(data['id']);
            show.active = PlayerManager.Instance.showPicture === Number(data['id']);
            buy.active = false;
            day.active = false;

            event.on('click', this.clickIcon, this);
            eventBtn.data = data;
        } else {
            get.active = false;
            show.active = false;
            buy.active = data['show'] === 1;
            day.active = data['show'] === 2;

            buy.on('click', this.clickBuy, this);
            day.on('click', this.clickReward, this);
            const buyBtn = buy.getComponent(cc.Button) as unknown as { data: IConfigCar_Shop };
            buyBtn.data = data;
            const dayBtn = day.getComponent(cc.Button) as unknown as { data: IConfigCar_Shop };
            dayBtn.data = data;
        }
    }

    async clickReward(v1: { data: IConfigCar_Shop }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICarInfo);
        if (!view) return;
        const ts = view.addComponent(UICarInfoUICtrl);
        ts.initData(v1.data, 2);
    }

    async clickIcon(v1: { data: IConfigCar_Shop }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICarInfo);
        if (!view) return;
        const ts = view.addComponent(UICarInfoUICtrl);
        ts.initData(v1.data);
    }

    async clickBuy(v: { data: { price: number; shopID: number } }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const price = v.data['price'];
        const id = Number(v.data['shopID']);
        if (PlayerManager.Instance.curGold < price) {
            const view = await UIManager.Instance.IE_ShowUIView(UIName.UITip);
            if (!view) return;
            view.addComponent(UITipUICtrl);
        } else {
            LoginRequest.requestStart(
                { msgId: NetRequestCode.Buy, token: LoginRequest.token, param: { id } },
                this._onBuySuccess.bind(this),
                this._onBuyFailed.bind(this),
            );
        }
    }

    async _onBuySuccess(Response: unknown) {
        const res: { show: { id: number }[]; items: { id: number; num: number }[] } = Response as {
            show: { id: number }[];
            items: { id: number; num: number }[];
        };

        PlayerManager.Instance.ownPictures.push(res['show']['0']['id']);

        for (const item of res['items']) {
            if (item['id'] === 10001) {
                PlayerManager.Instance.curGold = item['num'];
                break;
            }
        }

        this.refreshUI();
        this.refreshGold();

        const data = (await ConfigCar_Shop.getConfigByID(`${res['show']['0']['id']}`)) as IConfigCar_Shop;

        const view = await UIManager.Instance.IE_ShowUIView(UIName.UICarInfo);
        if (!view) return;
        const ts = view.addComponent(UICarInfoUICtrl);
        ts.initData(data);

        LoginRequest.requestStart(
            { msgId: NetRequestCode.Picture, token: LoginRequest.token, param: {} },
            () => {
                util.Log('Picture1');
            },
            () => {
                util.Log('Picture2');
            },
        );

        this.emitUI(UIControllerName.UIController_UICommonTip, { text: TipText.buySuccess });
    }

    _onBuyFailed() {
        util.Log('');
    }

    update(dt: number) {
        this.btnAwaitTime -= dt;
    }
}
