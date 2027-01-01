import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import TableView from '../../FrameWork/ui/TableView';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { BundleName, SoundID, TableName, UIName } from '../Constant';
import { ConfigCar_Area, type IConfigCar_Area } from '../etc/config/ConfigCar_Area';
import { type IConfigCar_Category } from '../etc/config/ConfigCar_Category';
import { type IConfigCar_Collection } from '../etc/config/ConfigCar_Collection';
import { ConfigCar_Map, type IConfigCar_Map } from '../etc/config/ConfigCar_Map';
import MapManager from '../Manager/MapManager';
import PlayerManager from '../Manager/PlayerManager';

export default class UICollectionUICtrl extends UIComponent {
    private cloneItem!: cc.Node;
    private cloneCategory!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private areaScrollView!: cc.ScrollView;
    private itemInfo!: cc.Node;
    private areaEvent!: cc.Node;
    private categoryID = 0;
    private areaName!: cc.Node;
    private barNum!: cc.Node;
    private areanItem!: cc.Node;
    private btnAwaitTime = 0;
    private awaitInvertal = 0.3;
    private itemArr: IConfigCar_Collection[] = [];
    private myTableView!: TableView;
    onLoad() {
        super.onLoad();
        this.getChildByUrl('curCategory').active = PlayerManager.Instance.max_stage > 10000;
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        const item = this.getChildByUrl('myScrollView/view/content/item');
        this.cloneItem = cc.instantiate(item);
        this.myScrollView = this.getChildByUrl('myScrollView').getComponent(cc.ScrollView);
        this.areaScrollView = this.getChildByUrl('category/categoryScrollView').getComponent(cc.ScrollView);
        const item2 = this.getChildByUrl('category/categoryScrollView/view/content/item');
        this.cloneCategory = cc.instantiate(item2);

        this.itemInfo = this.getChildByUrl('info');
        this.itemInfo.active = false;
        this.barNum = this.getChildByUrl('barNum');
        this.areaName = this.getChildByUrl('category/categoryName');
        this.areaEvent = this.getChildByUrl('category/categoryEvent');
        this.areaEvent.getComponent(cc.Button).enabled = false;

        this.areaName.getComponent(cc.Label).string = '全部';

        this.AddButtonListener('closeBtn', this.onBtnClick, this);
        this.AddDelayButtonListener('category/categoryBtn', this.onCategoryBtnClick, this);
        this.AddDelayButtonListener('category/categoryEvent', this.onCategoryEventClick, this);

        this.registerTouchEvent();
        this.loadAllItem();
        this.loadCategoryItem();
    }

    protected adaptPC() {
        this.node.scale = 1.0;
    }

    onCategoryBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.areaEvent.getComponent(cc.Button).enabled = true;

        this.areaScrollView.node.active = true;
    }

    onCategoryEventClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;
        SoundManager.Instance.PlaySound(SoundID.point);

        this.areaEvent.getComponent(cc.Button).enabled = false;

        this.areaScrollView.node.active = false;
    }

    onBtnClick() {
        if (this.btnAwaitTime > 0) return;
        this.btnAwaitTime = this.awaitInvertal;

        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UICollection);
    }

    registerTouchEvent(): void {
        this.itemInfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    nodeTouchStartEvent(): boolean {
        if (!this.itemInfo) return true;

        this.itemInfo.active = false;
        return true;
    }

    async loadCategoryItem() {
        const arr: IConfigCar_Category[] = [];
        const jsonData = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_category,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData['json']) {
            arr.push(jsonData['json'][key]);
        }

        arr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });

        if (!this.areaScrollView || !this.cloneCategory) return;

        //const maxHeight = 40 * arr.length;
        //this.areaScrollView.content.height = maxHeight;

        this.areaScrollView.content.removeAllChildren();
        this.areaScrollView.node.active = false;

        for (let i = 0; i < arr.length; i++) {
            const item = cc.instantiate(this.cloneCategory);
            this.areaScrollView.content.addChild(item);

            item.setPosition(cc.v3(0, -i * 36 - 70));

            item.getChildByName('name').getComponent(cc.Label).string = arr[i]['name'] as string;

            const eventBtn = item.getComponent(cc.Button) as unknown as { data: IConfigCar_Category };
            item.on('click', this.clickCategory, this);
            eventBtn.data = arr[i];
            if (0 === i) {
                this.areanItem = item;
                item.getChildByName('bg').active = true;
            } else {
                item.getChildByName('bg').active = false;
            }
        }
    }

    clickCategory(v: { data: { id: number; name: string }; node: cc.Node }) {
        util.Log(v.data);
        if (!this.areanItem || !this.areaEvent || !this.areaScrollView || !this.areaName) {
            return;
        }

        this.areanItem.getChildByName('bg').active = false;
        this.areanItem = v.node;
        v.node.getChildByName('bg').active = true;

        this.areaEvent.getComponent(cc.Button).enabled = false;

        this.areaScrollView.node.active = false;

        this.categoryID = Number(v.data['id']);

        this.areaName.getComponent(cc.Label).string = v.data['name'];

        this.loadAllItem();
    }

    async loadAllItem() {
        this.itemArr = [];

        let curNum = 0;
        let totalNum = 0;
        const jsonData = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_collection,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData['json']) {
            totalNum++;
            const item = jsonData['json'][key];
            if (item['sort'] === this.categoryID || 0 === this.categoryID) {
                this.itemArr.push(item);
                if (PlayerManager.Instance.isCollection(Number(item['id']))) {
                    curNum++;
                }
            }
        }

        this.itemArr.sort((a, b) => {
            return Number(a['id']) - Number(b['id']);
        });
        //
        if (this.myTableView) {
            this.myTableView.destroyEvent();
            this.myTableView.destroy();
        }
        this.myScrollView.content.removeAllChildren();
        // 初始化 TableView
        this.myTableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.clickCallback.bind(this);
        //
        const arr: IConfigCar_Collection[][] = [];
        for (let i = 0; i < Math.ceil(this.itemArr.length / 5); i++) {
            const item: IConfigCar_Collection[] = [];
            arr.push(item);

            for (let j = 0; j < 5; j++) {
                const index = i * 5 + j;
                if (index >= this.itemArr.length) {
                    break;
                }

                item.push(this.itemArr[index]);
            }
        }

        // 注入依赖
        this.myTableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: 170,
                spacingY: 10,
            },
            arr,
            {
                bindCallback,
                clickCallback,
            },
        );

        const collectionNum = this.getChildByUrl('tip/num').getComponent(cc.Label);
        //const curNum = Math.min(PlayerManager.Instance.collection.length, totalNum);
        collectionNum.string = `${curNum}/${totalNum}`;

        const ProgressBar = this.getChildByUrl('ProgressBar').getComponent(cc.ProgressBar);
        let p = curNum / this.itemArr.length;
        if (p > 0) {
            p = util.clamp(p, 0.05, 1);
        }
        ProgressBar.progress = p;

        this.barNum.getComponent(cc.Label).string = `${curNum}/${this.itemArr.length}`;
        this.getChildByUrl('tip/num').getComponent(cc.Label).string = `${curNum}/${this.itemArr.length}`;
    }

    bindRankItem(item: cc.Node, res: unknown) {
        const data: IConfigCar_Collection[] = res as IConfigCar_Collection[];
        for (let j = 0; j < data.length; j++) {
            const icon = item.getChildByName(`icon${j + 1}`);
            this.refreshIcon(icon, data[j]);
        }
    }

    clickCallback(itemId: number, node: cc.Node) {
        util.Log(itemId, node);
    }

    async refreshIcon(icon: cc.Node, data: IConfigCar_Collection) {
        icon.active = true;
        const iconSprite = icon.getChildByName('sp').getComponent(cc.Sprite);
        iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(data['pic'] as string) as cc.SpriteFrame;

        const iconName = icon.getChildByName('name').getComponent(cc.Label);
        iconName.string = data['name'] as string;

        const lock = icon.getChildByName('lock');
        const event = icon.getChildByName('event');
        const mask = icon.getChildByName('mask');
        const FX_ui_jinse = icon.getChildByName('FX_ui_jinse');
        const FX_ui_zise = icon.getChildByName('FX_ui_zise');
        const star = icon.getChildByName('star');
        const star2000 = icon.getChildByName('star2000');
        const star3000 = icon.getChildByName('star3000');
        const star4000 = icon.getChildByName('star4000');
        const star5000 = icon.getChildByName('star5000');
        const star6000 = icon.getChildByName('star6000');
        const star7000 = icon.getChildByName('star7000');
        const star8000 = icon.getChildByName('star8000');
        const star9000 = icon.getChildByName('star9000');
        const jin = icon.getChildByName('jin');
        const lv = icon.getChildByName('lv');
        const zi = icon.getChildByName('zi');

        for (let i = 1; i <= 5; i++) {
            star.getChildByName(`star${i}`).getChildByName('star2').active = false;
            star.getChildByName(`star${i}`).getChildByName('star3').active = false;
        }

        let id = Number(data.id);
        const max = 200;
        const stage = PlayerManager.Instance.max_stage;
        id = Math.floor(stage / max) * max + id;
        if (id > stage && id > max) {
            id = id - max;
        }

        let configID = id;
        if (configID > 10000) {
            configID = 10000;
        }

        const jsonData = (await ConfigCar_Map.getConfigByID(`${configID}`)) as IConfigCar_Map;

        for (let i = 1; i <= jsonData['level']; i++) {
            star.getChildByName(`star${i}`).getChildByName('star3').active = jsonData['star'] === 2;
        }

        for (let i = 1; i <= jsonData['level']; i++) {
            star.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 1;
        }

        for (let i = 1; i <= 5; i++) {
            star2000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star2000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 3;
        }
        for (let i = 1; i <= 5; i++) {
            star3000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star3000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 4;
        }
        for (let i = 1; i <= 5; i++) {
            star4000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star4000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 5;
        }
        for (let i = 1; i <= 5; i++) {
            star5000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star5000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 6;
        }
        for (let i = 1; i <= 5; i++) {
            star6000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star6000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 7;
        }
        for (let i = 1; i <= 5; i++) {
            star7000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star7000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 8;
        }
        for (let i = 1; i <= 5; i++) {
            star8000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star8000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 9;
        }
        for (let i = 1; i <= 5; i++) {
            star9000.getChildByName(`star${i}`).getChildByName('star2').active = false;
        }
        for (let i = 1; i <= jsonData['level']; i++) {
            star9000.getChildByName(`star${i}`).getChildByName('star2').active = jsonData['star'] === 10;
        }

        lv.active = jsonData['bg'] === 1;
        FX_ui_zise.active = false;
        zi.active = jsonData['bg'] === 2;
        FX_ui_jinse.active = false;
        jin.active = jsonData['bg'] === 3;

        const eventBtn = event.getComponent(cc.Button) as unknown as { data: IConfigCar_Collection };
        if (PlayerManager.Instance.isCollection(Number(data['id']))) {
            lock.active = false;
            mask.active = false;
            star.active = id <= 2000;
            star2000.active = id > 2000 && id <= 3000;
            star3000.active = id > 3000 && id <= 4000;
            star4000.active = id > 4000 && id <= 5000;
            star5000.active = id > 5000 && id <= 6000;
            star6000.active = id > 6000 && id <= 7000;
            star7000.active = id > 7000 && id <= 8000;
            star8000.active = id > 8000 && id <= 9000;
            star9000.active = id > 9000;
            iconSprite.node.active = true;
        } else {
            lock.active = true;
            mask.active = true;
            star.active = false;
            star2000.active = false;
            star3000.active = false;
            star4000.active = false;
            star5000.active = false;
            star6000.active = false;
            star7000.active = false;
            star8000.active = false;
            star9000.active = false;
            iconSprite.node.active = false;
        }

        event.on('click', this.clickIcon, this);
        eventBtn.data = data;
    }

    async clickIcon(v1: {
        data: { pic: string; name: string; price: string; area: string; id: string; recommendation: string };
        node: cc.Node;
    }) {
        util.Log(v1.data);

        const iconNode: cc.Node = v1.node;
        const worldPos = iconNode.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.node.convertToNodeSpaceAR(worldPos);
        this.itemInfo.active = true;
        this.itemInfo.setPosition(cc.v3(nodePos.x - 0, nodePos.y + 100));

        const iconSprite = this.itemInfo.getChildByName('10').getChildByName('sp').getComponent(cc.Sprite);

        iconSprite.spriteFrame = MapManager.Instance.getSpecialSprite(v1.data['pic']) as cc.SpriteFrame;

        const iconName = this.itemInfo.getChildByName('normal').getChildByName('name').getComponent(cc.Label);
        iconName.string = v1.data['name'];

        const jsonData = (await ConfigCar_Area.getConfigByID(v1.data['area'])) as IConfigCar_Area;

        const area = this.itemInfo.getChildByName('normal').getChildByName('area').getComponent(cc.Label);
        area.string = `${jsonData['name']}地区特产`;

        const tip = this.itemInfo.getChildByName('normal').getChildByName('tip').getComponent(cc.Label);
        tip.string = v1.data['recommendation'];

        const lock = this.itemInfo.getChildByName('lock').getChildByName('num').getComponent(cc.Label);
        lock.string = v1.data['id'];

        this.itemInfo.getChildByName('normal').active = PlayerManager.Instance.isCollection(Number(v1.data['id']));
        this.itemInfo.getChildByName('lock').active = !PlayerManager.Instance.isCollection(Number(v1.data['id']));

        this.itemInfo.getChildByName('10').getChildByName('sp').active = PlayerManager.Instance.isCollection(
            Number(v1.data['id']),
        );
        this.itemInfo.getChildByName('10').getChildByName('lock').active = !PlayerManager.Instance.isCollection(
            Number(v1.data['id']),
        );
    }

    update(dt: number) {
        this.btnAwaitTime -= dt;
    }
}
