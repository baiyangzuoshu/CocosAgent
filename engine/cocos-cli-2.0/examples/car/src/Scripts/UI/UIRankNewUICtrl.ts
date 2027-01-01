import LoadRemoteManager from '../../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import TableView from '../../FrameWork/ui/TableView';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { NetRequestCode, SDKState, ShareType, SoundID, UIControllerName, UIName, type Titem } from '../Constant';
import GameManager from '../Manager/GameManager';
import { LoginRequest } from '../requests/LoginRequest';
import SDKAdapter from '../SDKAdapter';

export default class UIRankNewUICtrl extends UIComponent {
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private ownNode!: cc.Node;
    private itemInfo!: cc.Node;
    private itemArr: Titem[] = [];

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        // 获取相关节点
        this.ownNode = this.getChildByUrl('own');
        this.itemInfo = this.getChildByUrl('info');
        this.itemInfo.active = false;

        const itemTemplate = this.getChildByUrl('rankScrollView/view/content/item');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        this.ownNode.active = false;

        this.myScrollView = this.getChildByUrl('rankScrollView').getComponent(cc.ScrollView);
        this.myScrollView.content.removeAllChildren();

        const sdkAdapter = SDKAdapter.getInstance();
        const shareLabel = this.getChildByUrl('shareBtn/Background/New Node').getComponent(cc.Label);
        shareLabel.string = sdkAdapter.isWeChatLogin() ? '去微信分享'
            : sdkAdapter.isQQLogin() ? '去QQ分享' : '分享一下';

        // 绑定按钮事件
        this.AddButtonListener('shareBtn', this.onshareBtnClick, this);
        this.AddButtonListener('closeBtn', this.oncloseBtnClick, this);
        if (sdkAdapter.isAppHarmonyGame()) {
            this.getChildByUrl('shareBtn').active = false;
        }
        // 发起排行榜请求
        LoginRequest.requestStart(
            { msgId: NetRequestCode.Rank, token: LoginRequest.token, param: {} },
            this._onRankSuccess.bind(this),
            this._onRankFailed.bind(this),
        );

        // 注册触摸事件
        this.registerTouchEvent();

        // 监听 TableView 转发的事件（如果需要）
        this.node.on('tableview-item-click', this.onTableViewItemClick, this);
    }

    protected adaptPC() {
        this.getChildByUrl('shareBtn').active = false;
        this.node.scale = 1.0;
    }

    /**
     * 注册触摸事件
     */
    registerTouchEvent(): void {
        this.itemInfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    /**
     * 触摸开始事件处理
     */
    nodeTouchStartEvent(): boolean {
        if (!this.itemInfo) return true;

        this.itemInfo.active = false;
        return true;
    }

    /**
     * 排行榜请求成功回调
     * @param res 返回数据
     */
    async _onRankSuccess(res: unknown) {
        const responseData: { own: Titem; all: Titem[] } = res as { own: Titem; all: Titem[] };

        this.myScrollView.content.removeAllChildren();
        this.ownNode.active = true;

        let curMaxGold =
            responseData['own']['pictur_total'] + responseData['own']['house_total'] + responseData['own']['coin'];
        if (responseData['own']['end_time'] > 0) {
            curMaxGold = responseData['own']['end_time'];
        }

        this.itemArr = responseData['all'];

        this.loadOwnItem(this.ownNode, responseData['own'], curMaxGold);

        // 初始化 TableView
        const tableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: 70,
                spacingY: 10,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );
    }

    /**
     * 排行榜请求失败回调
     * @param err 错误信息
     */
    _onRankFailed(err: unknown) {
        util.Log(err);
    }

    /**
     * 业务逻辑：绑定排行榜项的数据
     * @param node 列表项节点
     * @param data 数据对象
     */
    private bindRankItem(node: cc.Node, res: unknown) {
        const data = res as Titem;
        // 1. 设置排名
        const rank = data['rank'];
        const rankNode = node.getChildByName('rank');
        // 重置
        for (let i = 0; i < 4; i++) {
            rankNode.getChildByName(i.toString()).active = false;
        }
        rankNode.getChildByName('level').active = false;

        if (rank > 3) {
            const level = rankNode.getChildByName('level');
            level.active = true;
            level.getComponent(cc.Label).string = rank.toString();
        } else if (rank >= 0) {
            rankNode.getChildByName(`${rank}`).active = true;
        }

        // 2. 设置名称
        const nameLabel = node.getChildByName('10').getChildByName('name').getComponent(cc.Label);
        nameLabel.string = data['name'];

        // 3. 设置金币
        const goldLabel = node.getChildByName('gold').getComponent(cc.Label);
        let curMaxGold = data['pictur_total'] + data['house_total'] + data['coin'];
        if (data['end_time'] > 0) {
            curMaxGold = data['end_time'];
        }
        goldLabel.string = util.formatToWan(curMaxGold).toString();

        // 4. 设置事件按钮数据和点击事件
        const eventNode = node.getChildByName('event');
        const eventBtn = eventNode.getComponent(cc.Button) as unknown as { data: Titem };
        eventBtn.data = data;

        // 5. 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(util.processUrl(data['avatar']));
            if (tex) {
                const img = node.getChildByName('frame').getChildByName('6').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 59;
                img.node.height = 59;
            }
        }
    }

    /**
     * 业务逻辑：绑定自己的排名信息
     * @param node 自己的信息节点
     * @param data 数据对象
     * @param gold 金币数
     */
    private loadOwnItem(node: cc.Node, data: Titem, gold: number) {
        const rank = data['rank'];
        const rankNode = node.getChildByName('rank');
        // 重置
        for (let i = 0; i < 4; i++) {
            rankNode.getChildByName(i.toString()).active = false;
        }
        rankNode.getChildByName('level').active = false;

        if (rank > 3) {
            const level = rankNode.getChildByName('level');
            level.active = true;
            level.getComponent(cc.Label).string = rank.toString();
        } else if (rank >= 0) {
            rankNode.getChildByName(rank.toString()).active = true;
        }

        // 设置名称
        const nameLabel = node.getChildByName('10').getChildByName('name').getComponent(cc.Label);
        nameLabel.string = data['name'];

        // 设置金币
        const goldLabel = node.getChildByName('gold').getComponent(cc.Label);
        goldLabel.string = util.formatToWan(gold).toString();

        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(util.processUrl(data['avatar']));
            if (tex) {
                const img = node.getChildByName('frame').getChildByName('6').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 59;
                img.node.height = 59;
            }
        }
    }

    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(itemId: number, node: cc.Node) {
        const itemData = this.itemArr[itemId];
        this.showItemInfo(itemData, node);
    }

    /**
     * 显示点击项的详细信息
     * @param data 数据对象
     * @param node 点击的节点
     */
    private showItemInfo(data: Titem, node: cc.Node) {
        util.Log(data);
        const iconNode: cc.Node = node;
        const worldPos = iconNode.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.node.convertToNodeSpaceAR(worldPos);
        this.itemInfo.active = true;
        this.itemInfo.setPosition(cc.v3(nodePos.x + 50, nodePos.y + 100));

        const roomLab = this.itemInfo.getChildByName('room').getChildByName('num').getComponent(cc.Label);
        const roomLab2 = this.itemInfo.getChildByName('room').getChildByName('num2').getComponent(cc.Label);
        roomLab.string = `${data['house']}栋`;
        roomLab2.string = util.formatToWan(data['house_total']).toString();

        const carLab = this.itemInfo.getChildByName('car').getChildByName('num').getComponent(cc.Label);
        const carLab2 = this.itemInfo.getChildByName('car').getChildByName('num2').getComponent(cc.Label);
        carLab.string = `${data['pictur']}辆`;
        carLab2.string = util.formatToWan(data['pictur_total']).toString();

        let curMaxGold = data['coin'];
        if (data['end_time'] > 0) {
            curMaxGold = data['end_time'];
        }

        let gold = curMaxGold - (data['pictur_total'] + data['house_total']);
        gold = gold > 0 ? gold : 0;

        const moneyLab2 = this.itemInfo.getChildByName('money').getChildByName('num2').getComponent(cc.Label);
        moneyLab2.string = util.formatToWan(gold).toString();

        const numLab2 = this.itemInfo.getChildByName('num').getComponent(cc.Label);
        numLab2.string = util.formatToWan(curMaxGold).toString();
    }

    /**
     * 分享按钮点击事件
     */
    async onshareBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.Instance.sdkState = SDKState.Share;
        GameManager.Instance.report.shareOpen++;
        SDKAdapter.getInstance().HLDDZ_shareMessage(ShareType.Rank, false, (data: number) => {
            GameManager.Instance.sdkState = SDKState.None;
            SoundManager.Instance.ResumeMusic();
            util.Log(data);
            if (data === 0) {
                this.emitUI(UIControllerName.UIController_UIShareTip);
            } else {
                this.emitUI(UIControllerName.UIController_UIShareTip);
            }
        });
    }

    /**
     * 关闭按钮点击事件
     */
    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIRank);
    }
}
