import { quietLog } from "../../platform/log";
import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { HttpRequest } from '../../FrameWork/manager/Net/HttpRequest';
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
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
import SDKAdapter from '../SDKAdapter';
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

    protected adaptPC() {
        this.node.scale = 1.0;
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
        const remaining = count - 1; // 减去own本身
        endID = Math.min(endID, GameManager.Instance.maxMapID);
        const stageSpan = endID - startID;
        const step = stageSpan / (count - 1);

        for (let i = 0; i < remaining; i++) {
            const data = new RankData();
            data.name = SpriteAtlasManager.Instance.names[index++].name;
            data.stage = startID + Math.round(step * i); // 关键是减！
            arr.push(data);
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
                data.stage = own.stage;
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

        const all = await this.getRandomData(this.ownData);

        this.loadItem(this.ownNode, this.ownData);

        const maxHeight = this.gridHeiht * all.length;
        this.myScrollView.content.height = maxHeight;

        this.myScrollView.content.removeAllChildren();

        const arr: cc.Node[] = [];
        for (let i = 0; i < all.length; i++) {
            const item = cc.instantiate(this.cloneItem);
            this.myScrollView.content.addChild(item);

            item.setPosition(cc.v3(0, -i * this.gridHeiht - 35));

            this.loadItem(item, all[i]);

            arr.push(item);
        }

        this.ownNode.active = true;

        const rankNode = this.getChildByUrl('4/tip');
        rankNode.getChildByName('rank').getComponent(cc.Label).string = `${this.ownData.rank - 1}名`;

        this.rankOwn = arr[this.ownData.rank - 1];

        this.rankOwn.getChildByName('10').active = false;
        this.rankOwn.getChildByName('ownName').active = true;
        this.rankOwn.getChildByName('ownFrame').active = true;

        let add = 5;
        if (this.ownData.rank === 1) {
            add = 10;
        }

        this.rankOwn.active = false;
        //
        const x = this.myScrollView.content.x;
        const minY = this.myScrollView.content.y;
        this.myScrollView.scrollToBottom();
        const maxY = this.myScrollView.content.y;
        let nextY = minY + this.gridHeiht * (this.ownData.rank + 1) - this.myScrollView.node.height;

        if (nextY < minY) {
            nextY = minY;
        }

        if (nextY > maxY) {
            nextY = maxY;
        }
        this.myScrollView.content.setPosition(cc.v3(x, nextY));

        this.scrollNode = cc.instantiate(this.ownNode);
        this.scrollNode.parent = this.ownNode.parent;

        const worldPos = this.rankOwn.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.scrollNode.parent.convertToNodeSpaceAR(worldPos);
        this.scrollNode.setPosition(nodePos);
        this.targetPosY = worldPos.y;

        rankNode.active = false;

        if (this.ownData.rank + add >= all.length) {
            add = all.length - this.ownData.rank - 1;
        }

        this.ownData.rank += add;
        this.loadItem(this.ownNode, this.ownData);
        this.loadItem(this.scrollNode, this.ownData);
        this.ownNode.getChildByName('10').active = false;
        this.ownNode.getChildByName('ownName').active = true;
        this.ownNode.getChildByName('ownFrame').active = true;
        this.scrollNode.getChildByName('10').active = false;
        this.scrollNode.getChildByName('ownName').active = true;
        this.scrollNode.getChildByName('ownFrame').active = true;

        const worldPosTarget = arr[this.ownData.rank - 1].convertToWorldSpaceAR(cc.v3(0, 0, 0));
        this.targetY = (worldPosTarget.y - worldPos.y) / add;

        nextY = minY + this.gridHeiht * (this.ownData.rank + 1) - this.myScrollView.node.height;

        if (nextY > maxY) {
            nextY = maxY;
        }
        if (nextY < minY) {
            nextY = minY;
        }
        this.myScrollView.content.setPosition(cc.v3(x, nextY));

        this.itemAdd = add;
        this.itemTime = this.itemIntervalTime;

        this.actionAwaitTime = 0.5;
        cc.tween(this.scrollNode).to(0.5, { scale: 1.05 }).start();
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

    loadItem(item: cc.Node, data: RankData) {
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

        const name = item.getChildByName('10').getChildByName('10').getChildByName('name');
        name.getComponent(cc.Label).string = data.name;

        const ownName = item.getChildByName('ownName').getChildByName('10').getChildByName('name');
        ownName.getComponent(cc.Label).string = data.name;

        const lv = item.getChildByName('lv').getComponent(cc.Label);
        lv.string = `${data.stage}`;

        item.getChildByName('ownName').active = false;
        item.getChildByName('ownFrame').active = false;
        item.getChildByName('frame').getChildByName('6').scale = 1.0;
        item.getChildByName('ownFrame').getChildByName('6').scale = 1.3;
        // 5. 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame() && PlayerManager.Instance.HLDDZ_user.nickName === data.name) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.Instance.HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = item.getChildByName('ownFrame').getChildByName('6').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
            }
        }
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
                    GameManager.Instance.mapDatas.set(k['stage_id'], JSON.parse(k['map']));
                    PlayerManager.Instance.setMapID(k['stage_id']);
                }
            }
        }

        if (responseData['max_stage']) {
            GameManager.Instance.maxMapID = responseData['max_stage'];
        }

        GameManager.Instance.gameMD5Time = responseData['end_time'];
        GameManager.Instance.gameADCount = responseData['ad_count'];
        GameManager.Instance.gameADMax = responseData['ad_max'];
        quietLog('gameADCount=', GameManager.Instance.gameADCount);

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
        quietLog('gameADCount=', GameManager.Instance.gameADCount);
        UIManager.Instance.DestroyUIView(UIName.UIGameRank);
        this.emitUI(UIEventName.UIGame_nextMap);
    }

    _onPlayFailed(err: unknown) {
        util.Log(err);
    }
}

//
