import HttpManager from '../../../FrameWork/manager/HttpManager';
import LoadRemoteManager from '../../../FrameWork/manager/LoadRemoteManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { UIManager } from '../../../FrameWork/manager/UIManager';
import TableView from '../../../FrameWork/ui/TableView';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import {
    AccountType,
    ClientTypes,
    NetRequestCode,
    SoundID,
    SDKState,
    ShareType,
    UIName,
    GameType,
} from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';
import SDKAdapter from '../../SDKAdapter';
import type { Titem, PlayResponse, RankRequest } from '../../types';

export default class UIRankUICtrl extends UIComponent {
    private cloneItem!: cc.Node;
    private myScrollView!: cc.ScrollView;
    private ownNode!: cc.Node;
    private itemArr: Titem[] = [];
    private itemInfo!: cc.Node;
    private tableView?: TableView;

    onLoad() {
        super.onLoad();
        // 获取相关节点
        this.ownNode = this.getChildByUrl('own');
        this.myScrollView = this.getChildByUrl('rankScrollView').getComponent(cc.ScrollView);
        const itemTemplate = this.getChildByUrl('rankScrollView/view/content/item');
        this.cloneItem = cc.instantiate(itemTemplate);
        this.cloneItem.active = true; // 隐藏模板
        this.ownNode.active = false;
        this.myScrollView.content.removeAllChildren();

        this.getChildByUrl('top/shareBtn').active = !SDKAdapter.getInstance().isAppHarmonyGame();
        const accountType = PlayerManager.getInstance().HLDDZ_user.accountType;
        this.getChildByUrl('top/shareBtn/qq').active = accountType !== AccountType.WeChat;
        this.getChildByUrl('top/shareBtn/wx').active = accountType === AccountType.WeChat;
        this.setRankMode(PlayerManager.getInstance().type === GameType.Stage);

        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
            this.adaptMain();
        }
        // 绑定按钮事件
        this.AddButtonListener('top/shareBtn', this.onshareBtnClick, this);
        this.AddButtonListener('top/closeBtn', this.oncloseBtnClick, this);
        this.AddButtonListener('top/tips', this.onClickTips1, this);
        this.AddButtonListener('top/switch/stageNormal', this.onStageRankClick, this);
        this.AddButtonListener('top/switch/gameNormal', this.onBattleRankClick, this);
        this.requestRank(PlayerManager.getInstance().getRankRequestCode());

        // 监听 TableView 转发的事件（如果需要）
        this.node.on('tableview-item-click', this.onTableViewItemClick, this);
        this.registerInfoTouchEvent();
    }

    private requestRank(msgId: string) {
        const cate = SDKAdapter.getInstance().isMiniGame() ? ClientTypes.WX : ClientTypes.App;
        HttpManager.Instance.request<PlayResponse, RankRequest>(
            {
                msgId,
                param: { 'cate': cate },
            },
            this._onRankSuccess.bind(this),
            this._onRankFailed.bind(this),
        );
    }

    private onStageRankClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setRankMode(true);
        this.requestRank(NetRequestCode.stageRank);
    }

    private onBattleRankClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.setRankMode(false);
        this.requestRank(NetRequestCode.Rank);
    }

    private setRankMode(isStageMode: boolean) {
        const unlockStage = PlayerManager.getInstance().unlock_other_mode_stage;
        this.getChildByUrl('top/switch').active = PlayerManager.getInstance().canSwitchGameType(unlockStage);
        this.getChildByUrl('stageBg').active = isStageMode;
        this.getChildByUrl('battleBg').active = !isStageMode;

        const stageNormalButton = this.getChildByUrl('top/switch/stageNormal');
        const stageButton = this.getChildByUrl('top/switch/stage');
        const battleNormalButton = this.getChildByUrl('top/switch/gameNormal');
        const battleButton = this.getChildByUrl('top/switch/battle');
        stageNormalButton.active = !isStageMode;
        stageButton.active = isStageMode;
        battleNormalButton.active = isStageMode;
        battleButton.active = !isStageMode;
        stageNormalButton.getComponent(cc.Button).interactable = !isStageMode;
        battleNormalButton.getComponent(cc.Button).interactable = isStageMode;
        stageButton.getComponent(cc.Button).interactable = false;
        battleButton.getComponent(cc.Button).interactable = false;
    }

    private onClickTips1() {
        SoundManager.Instance.PlaySound(SoundID.point);
        const worldPos = this.getChildByUrl('top/tips').convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const nodePos = this.itemInfo.convertToNodeSpaceAR(worldPos);
        this.itemInfo.active = true;
        this.itemInfo.getChildByName('bg').setPosition(cc.v3(nodePos.x + 120, nodePos.y + 80));
    }

    registerInfoTouchEvent(): void {
        this.itemInfo = this.getChildByUrl('info');
        this.itemInfo.on(cc.Node.EventType.TOUCH_START, this.nodeTouchStartEvent, this);
    }

    nodeTouchStartEvent(): boolean {
        if (!this.itemInfo) return true;

        this.itemInfo.active = false;
        return true;
    }

    adaptMain(): void {
        const frameSize = cc.view.getFrameSize();
        const realSize = new cc.Rect(0, 0, 0, 0);
        const curDesign = new cc.Rect(0, 0, util.getDesignSize().width, util.getDesignSize().height);
        const designWidth = curDesign.width;
        const designHeight = curDesign.height;
        realSize.width = designWidth;
        realSize.height = designWidth / (frameSize.width / frameSize.height);
        // 设计高下页签上沿超出画布，长屏沿用原版留白。
        if (realSize.height < designHeight + 48) {
            const tabs = this.getChildByUrl('top/switch');
            tabs.y = 635;
            tabs.scale = 0.9;
        }
        if (realSize.height <= designHeight) {
            this.getChildByUrl('top').setPosition(0, 0);
            return;
        }

        const area = cc.v2(60, 60);
        this.getChildByUrl('bottom').setPosition(0, -(realSize.height - designHeight) / 2);
        const diffY = realSize.height / 2 - designHeight / 2 - area.y;
        util.Log('diffY:', diffY);

        PlayerManager.getInstance().setDiffY(diffY);
        if (diffY <= 0) return;

        this.getChildByUrl('top').setPosition(0, diffY);

        const y = diffY * 2;
        this.node
            .getChildByName('rankScrollView')
            .getChildByName('view')
            .setContentSize(cc.size(this.myScrollView.content.width, y + 760));
        this.myScrollView.node.setContentSize(cc.size(this.myScrollView.content.width, y + 760));
        this.getChildByUrl('bg').setContentSize(cc.size(707, y + 900));
        this.getChildByUrl('own').setPosition(0, -diffY - 570);
    }

    protected adaptPC() {
        this.adaptUI();
        this.adaptMain();
        this.node.scale = 1.15;
        this.getChildByUrl('top/shareBtn').active = false;
    }

    /**
     * 排行榜请求成功回调
     * @param res 返回数据
     */
    async _onRankSuccess(res: unknown) {
        const responseData: { cheat: number; own: Titem; all: Titem[] } = res as {
            cheat: number;
            own: Titem;
            all: Titem[];
        };

        this.myScrollView.content.removeAllChildren();
        this.ownNode.active = true;

        this.itemArr = responseData['all'];
        util.Log('RankSuccess', this.itemArr);

        this.loadOwnItem(this.ownNode, responseData['own'], responseData['own']['value']);
        this.loadFirstThree(responseData['all']);
        this.getChildByUrl('top/tips').active = responseData['cheat'] === 1;

        // 初始化 TableView
        if (this.tableView) {
            this.tableView.destroyEvent();
            this.myScrollView.node.removeComponent(this.tableView);
        }
        this.tableView = this.myScrollView.node.addComponent(TableView);
        // 定义数据绑定回调
        const bindCallback = this.bindRankItem.bind(this);
        // 定义点击事件回调
        const clickCallback = this.onTableViewItemClick.bind(this);

        // 注入依赖
        this.tableView.initialize(
            {
                scrollView: this.myScrollView,
                itemPrefab: this.cloneItem,
                itemHeight: 125,
                spacingY: 0,
                spacingX: 0,
                diffY: 0,
            },
            this.itemArr,
            {
                bindCallback,
                clickCallback,
            },
        );
    }

    loadFirstThree(itemArr: Titem[]) {
        for (let i = 1; i < 4; i++) {
            const info = this.getChildByUrl(`top/${i}/info`);
            info.active = false;
            const empty = this.getChildByUrl(`top/${i}/empty`);
            empty.active = true;
        }

        let index = 0;
        itemArr.sort((a, b) => a['stage_time'] - b['stage_time']);

        for (const item of itemArr) {
            index++;
            if (index > 3) continue;

            const info = this.getChildByUrl(`top/${index}/info`);
            info.active = true;
            const empty = this.getChildByUrl(`top/${index}/empty`);
            empty.active = false;
            const name = info.getChildByName('name');
            name.getComponent(cc.Label).string = util.abbreviateByDisplayWidth(item['name']);
            const lv = info.getChildByName('lv');
            lv.getComponent(cc.Label).string = `第${item['value']}关`;
            // 加载头像图片（如果不是 Web 游戏）
            if (!SDKAdapter.getInstance().isWebGame()) {
                const tex = LoadRemoteManager.getInstance().loadImage(util.processUrl(item['avatar']));
                if (tex) {
                    const img = info.getChildByName('frame').getChildByName('6').getComponent(cc.Sprite);
                    const spriteFrame = new cc.SpriteFrame(tex);
                    img.spriteFrame = spriteFrame;
                    img.node.width = 90;
                    img.node.height = 90;
                }
            }
        }
    }
    /**
     * 排行榜请求失败回调
     * @param err 错误信息
     */
    _onRankFailed(err: unknown) {
        console.error('RankFailed', err);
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
        for (let i = 0; i < 5; i++) {
            rankNode.getChildByName(i.toString()).active = false;
        }
        rankNode.getChildByName('level').active = false;

        if (rank > 3) {
            const level = rankNode.getChildByName('level');
            level.active = true;
            level.getComponent(cc.Label).string = rank.toString();
            rankNode.getChildByName('4').active = true;
        } else if (rank >= 0) {
            rankNode.getChildByName(`${rank}`).active = true;
        }

        const nameLabel = node.getChildByName('10').getChildByName('name').getComponent(cc.Label);
        nameLabel.string = util.abbreviateByDisplayWidth(data['name']);
        const gkLabel = node.getChildByName('gk').getComponent(cc.Label);
        gkLabel.string = `第${data['value']}关`;
        const gkLabel2 = node.getChildByName('gk2').getComponent(cc.Label);
        gkLabel2.string = `第${data['value']}关`;

        gkLabel.node.active = true;
        gkLabel2.node.active = false;
        // 5. 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(util.processUrl(data['avatar']));
            if (tex) {
                const img = node.getChildByName('frame').getChildByName('6').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 90;
                img.node.height = 90;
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
        nameLabel.string = util.abbreviateByDisplayWidth(PlayerManager.getInstance().HLDDZ_user.nickName);

        // 设置金币
        const gk2Label = node.getChildByName('gk2').getComponent(cc.Label);
        gk2Label.string = `第${gold}关`;

        // 加载头像图片（如果不是 Web 游戏）
        if (!SDKAdapter.getInstance().isWebGame()) {
            const tex = LoadRemoteManager.getInstance().loadImage(
                util.processUrl(PlayerManager.getInstance().HLDDZ_user.avatarUrl),
            );
            if (tex) {
                const img = node.getChildByName('frame').getChildByName('6').getComponent(cc.Sprite);
                const spriteFrame = new cc.SpriteFrame(tex);
                img.spriteFrame = spriteFrame;
                img.node.width = 90;
                img.node.height = 90;
            }
        }
    }
    /**
     * 处理 TableView 的列表项点击事件
     * @param itemId 数据索引
     * @param node 列表项节点
     */
    private onTableViewItemClick(itemId: number, node: cc.Node) {
        util.Log(itemId, node);
    }

    /**
     * 分享按钮点击事件
     */
    async onshareBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        GameManager.getInstance().sdkState = SDKState.Share;
        GameManager.getInstance().report.shareOpen++;
        SDKAdapter.getInstance().HLDDZ_shareMessage(
            ShareType.Rank,
            { realShare: false, rankName: '' },
            (data: number) => {
                GameManager.getInstance().sdkState = SDKState.None;
                SoundManager.Instance.ResumeMusic();
                util.Log(data);
                if (data === 0) {
                    util.Log(data);
                } else {
                    util.Log(data);
                }
            },
        );
    }

    /**
     * 关闭按钮点击事件
     */
    oncloseBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        UIManager.Instance.DestroyUIView(UIName.UIRank);
    }
}
