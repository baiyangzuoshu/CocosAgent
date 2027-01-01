import { quietLog } from "../../platform/log";
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import TableView from '../../FrameWork/ui/TableView';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    BundleName,
    NetRequestCode,
    SeverIPs,
    SoundID,
    TableName,
    UIControllerName,
    UIEventName,
    UIName,
} from '../Constant';
import { type IConfigCar_Level } from '../etc/config/ConfigCar_Level';
import GameControl from '../Manager/GameControl';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import { LoginRequest } from '../requests/LoginRequest';
import { type TPlay } from '../types';

class RankData {
    public rank = 1;
    public stage = 1;
    public name = '';
}

export default class UIGameRankUICtrl extends UIComponent {
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private ownNode!: cc.Node;
    private rankOwn!: cc.Node;
    private scrollNode!: cc.Node;
    private itemIntervalTime = 0.25;
    private itemTime = 0;
    private itemAdd = -1;
    private gridHeiht = 80;
    private ownData: RankData = new RankData();
    private targetY = 0;
    private actionAwaitTime = 200.0;
    private targetPosY = 0;

    private itemArr: RankData[] = [];

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.ownNode = this.getChildByUrl('own');
        this.ownNode.active = false;

        this.getChildByUrl('4/tip').active = false;

        const item = this.getChildByUrl('rankScrollView/view/content/item');
        this.cloneItem = cc.instantiate(item);

        this.myScrollView = this.getChildByUrl('rankScrollView').getComponent(cc.ScrollView);
        this.myScrollView.content.removeAllChildren();

        this.AddButtonListener('mainBtn', this.onskipBtnClick, this);
        this.AddButtonListener('skipBtn', this.onskipBtnClick, this);
        this.AddButtonListener('useBtn', this.onuseBtnClick, this);

        this.getChildByUrl('useBtn').active = PlayerManager.Instance.max_stage < GameManager.Instance.maxMapID;
        this.getChildByUrl('skipBtn').active = PlayerManager.Instance.max_stage < GameManager.Instance.maxMapID;
        this.getChildByUrl('mainBtn').active = PlayerManager.Instance.max_stage >= GameManager.Instance.maxMapID;

        this.loadAllItem();
    }

    adaptPC() {
        util.Log('adaptPC');
    }

    async _onRankSuccess(res: unknown) {
        const responseData: { own: string; all: string[] } = res as { own: string; all: string[] };
        util.Log(responseData.own);
        util.Log(responseData.all);
    }

    async getRandomData(own: RankData): Promise<RankData[]> {
        let startID = 0;
        let endID = 0;
        let count = 0;
        const maps: IConfigCar_Level[] = [];

        const jsonData2 = (await ResManager.Instance.IE_GetAsset(
            BundleName,
            TableName.car_level,
            cc.JsonAsset,
        )) as cc.JsonAsset;
        for (const key in jsonData2.json) {
            maps.push(jsonData2.json[key]);
        }

        maps.sort((a, b) => {
            return Number(a.id) - Number(b.id);
        });

        for (let i = 0; i < maps.length; i++) {
            const data = maps[i];
            const map = data['map'] as string;
            const ids = map.split(',');
            if (Number(ids[0]) <= own.stage && Number(ids[1]) >= own.stage) {
                startID = Number(ids[0]);
                endID = Number(ids[1]);
                count = data['rank'] as number;

                this.getChildByUrl(`bg/${i + 1}`).active = true;
                break;
            }
        }

        const arr: RankData[] = [];

        arr.push(own);

        let index = 0;
        let remaining = count - 1; // 减去own本身
        endID = Math.min(endID, GameManager.Instance.maxMapID);
        while (remaining > 0) {
            // 随机生成3~7之间的跨度
            const span = Math.floor(Math.random() * (7 - 6 + 1)) + 3;
            // 在此span数量内的玩家同属一个stage
            const groupSize = Math.min(span, remaining);
            for (let i = 0; i < groupSize; i++) {
                const data = new RankData();
                data.name = SpriteAtlasManager.Instance.names[index++].name as string;
                data.stage = endID;
                data.rank = 1;
                arr.push(data);
            }
            // 处理完一组后，剩余玩家数量减少
            remaining -= groupSize;
            // 一组结束后提升stage
            endID--;
            if (startID >= endID) {
                endID = startID;
            }
        }

        arr.sort((a, b) => {
            return b.stage - a.stage;
        });

        for (let i = 0; i < arr.length; i++) {
            arr[i].rank = i + 1;
        }

        if (own.rank > arr.length - 5) {
            console.warn('own.rank > arr.length - 5', own.rank, arr.length - 5);
            for (let i = 0; i < 10; i++) {
                const data = new RankData();
                data.name = SpriteAtlasManager.Instance.names[index++].name as string;
                data.stage = endID;
                data.rank = arr.length;
                arr.push(data);
            }
        }

        const rankNode = this.getChildByUrl('4/tip/rank');
        rankNode.getComponent(cc.Label).string = `${own.rank - 1}名`;

        return arr;
    }

    async loadAllItem() {
        this.ownData.name = PlayerManager.Instance.HLDDZ_user.nickName;
        this.ownData.stage = PlayerManager.Instance.max_stage;
        this.ownData.rank = 1;

        this.itemArr = await this.getRandomData(this.ownData);

        this.loadItem(this.ownNode, this.ownData);

        const maxHeight = this.gridHeiht * this.itemArr.length;
        this.myScrollView.content.height = maxHeight;

        this.myScrollView.content.removeAllChildren();

        // 初始化 TableView
        const tableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.loadItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: this.gridHeiht,
                spacingY: 10,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );

        this.ownNode.active = true;
        this.loadItem(this.ownNode, this.ownData);

        tableView.scrollToPercentVertical((this.ownData.rank + 3) / this.itemArr.length);

        tableView.scrollToPercentVertical((this.ownData.rank + 0) / this.itemArr.length, 3);
    }

    onTableViewItemClick(itemId: number, node: cc.Node) {
        quietLog('onTableViewItemClick', itemId, node);
    }

    rankAction(dt: number) {
        if (this.itemAdd <= 0) return;

        this.itemTime -= dt;

        if (this.itemTime <= 0) {
            this.itemAdd--;
            this.itemTime = this.itemIntervalTime;
            this.ownData.rank--;
            this.loadItem(this.ownNode, this.ownData);
            this.loadItem(this.scrollNode, this.ownData);
            this.ownNode.getChildByName('10').active = false;
            this.ownNode.getChildByName('ownName').active = true;
            this.ownNode.getChildByName('ownFrame').active = true;
            this.scrollNode.getChildByName('10').active = false;
            this.scrollNode.getChildByName('ownName').active = true;
            this.scrollNode.getChildByName('ownFrame').active = true;
        }

        if (this.itemAdd > 0) {
            const x = this.myScrollView.content.x;
            const y = this.myScrollView.content.y;
            const gridY = this.targetY / (this.itemIntervalTime / dt);
            this.myScrollView.content.setPosition(cc.v3(x, y + gridY));
            const worldPos = this.rankOwn.convertToWorldSpaceAR(cc.v3(0, 0, 0));
            if (worldPos.y < this.targetPosY) {
                const diff = worldPos.y - this.targetPosY;
                this.myScrollView.content.setPosition(cc.v3(x, y + gridY - diff));
            }
        } else {
            cc.tween(this.ownNode)
                .delay(0.5)
                .call(() => {
                    this.scrollNode.active = false;
                    this.rankOwn.active = true;
                    this.getChildByUrl('4/tip').active = true;
                    SoundManager.Instance.PlaySound(SoundID.rank);
                })
                .start();
        }
    }

    update(dt: number) {
        this.actionAwaitTime -= dt;
        if (this.actionAwaitTime < 0) {
            this.rankAction(dt);
        }
    }

    loadItem(item: cc.Node, res: unknown) {
        const data: RankData = res as RankData;
        const rank = data.rank;

        for (let i = 1; i < 4; i++) {
            item.getChildByName('rank').getChildByName(`${i}`).active = false;
        }
        item.getChildByName('rank').getChildByName('level').active = false;

        if (rank > 3) {
            const level = item.getChildByName('rank').getChildByName('level');
            level.active = true;
            level.getComponent(cc.Label).string = `${rank}`;
        } else if (rank > 0) {
            item.getChildByName('rank').getChildByName(`${rank}`).active = true;
        }

        const name = item.getChildByName('10').getChildByName('name');
        name.getComponent(cc.Label).string = data.name;

        const ownName = item.getChildByName('ownName').getChildByName('name');
        ownName.getComponent(cc.Label).string = data.name;

        const lv = item.getChildByName('lv').getComponent(cc.Label);
        lv.string = `${data.stage}`;

        item.getChildByName('ownName').active = false;
        item.getChildByName('ownFrame').active = false;
    }

    _onRankFailed(err: unknown) {
        util.Log(err);
    }

    async onskipBtnClick() {
        GameControl.Instance.reset();
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIGameRank);
        UIManager.Instance.DestroyUIView(UIName.UIGame);

        this.emitUI(UIControllerName.UIController_uiMain);
    }

    onuseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (SeverIPs.official === HttpRequest.address) {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.Game,
                    token: LoginRequest.token,
                    param: { 'id': PlayerManager.Instance.getMapID() },
                },
                this._onGameSuccess.bind(this),
                this._onGameFailed.bind(this),
            );
        } else {
            LoginRequest.requestStart(
                {
                    msgId: NetRequestCode.Play,
                    token: LoginRequest.token,
                    param: { 'id': PlayerManager.Instance.getMapID() },
                },
                this._onPlaySuccess.bind(this),
                this._onPlayFailed.bind(this),
            );
        }
    }

    async _onGameSuccess(res: unknown) {
        const responseData: TPlay = res as TPlay;

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                    PlayerManager.Instance.setMapID(k['stage_id']);
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];

        UIManager.Instance.DestroyUIView(UIName.UIGameRank);
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onGameFailed(err: unknown) {
        util.Log(err);
    }

    async _onPlaySuccess(res: unknown) {
        const responseData: TPlay = res as TPlay;

        util.Log(responseData);
        if (responseData['map']) {
            for (const k of responseData['map']) {
                if (k['map'] !== '[]' && k['map'] !== '') {
                    util.Log(k['stage_id']);
                    util.Log(JSON.parse(k['map']));
                    GameManager.Instance.netChange = k['change'];
                    GameManager.Instance.netOdd = k['odd'];
                    GameManager.Instance.netGold = k['gold'];
                    GameManager.Instance.netDiff = k['diff'];
                    util.Log(GameManager.Instance.netChange);
                    util.Log(GameManager.Instance.netOdd);
                    util.Log(GameManager.Instance.netGold);
                    util.Log(GameManager.Instance.netDiff);
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
            quietLog('id=', GameManager.Instance.maxMapID, responseData['max_stage']);
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];

        UIManager.Instance.DestroyUIView(UIName.UIGameRank);
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }
}

//
