import { EventManager } from '../../FrameWork/manager/EventManager';
import { util } from '../../FrameWork/Utils/util';
import { AccountType, GameMagic, GameType, GuideType, Items, NetRequestCode, UIEventName } from '../Constant';
import type { dailyshowResponse, HLDDZ_USER, LoginResponse, shopItemRequest } from '../types';
export default class PlayerManager {
    private static Instance: PlayerManager;
    public static getInstance(): PlayerManager {
        if (PlayerManager.Instance == null) {
            PlayerManager.Instance = new PlayerManager();
        }
        return PlayerManager.Instance;
    }

    private curMapID = 1; //当前挑战模式关卡id
    private curCasualID = 1; //当前休闲模式关卡id
    public curGold = 0;
    public auto_guide = 0; //彩虹块的引导
    public auto_count = 0; //胜利次数
    public auto_open = 0; //0关闭 1开启
    public netType = 1; //0外网，1内网
    /**
     * 能否充值，1表示能，0表示不能。
     */
    canBuyDiamond = 1;
    /**
     * 音乐开关，1表示开，0表示关。
     */
    musicOn = 0;
    /**
     * 音效开关，1表示开，0表示关。
     */
    soundEffectOn = 0;
    /*
    ①1组-真分享。全部使用真分享。
    ②2组-假分享，全部使用假分享。
    ③3组-全广告。全部使用广告
    ④4组-广告/真分享自主选择。点击后弹出解锁面板，有2个按钮：【看广告】【分享】。其中，分享使用真分享。
    上述看广告，均可使用月卡。
    注意：3和4组，【解锁停车位1】，即使是看广告，也不计入当大40次看广告限量那里，否则不同组之间会不公平
    */
    expStrategy = 2;
    /*
    extraStr 扩展参数
    */
    extraStr = '';
    /**
     * 多个实验策略。
     */
    expStrategies: number[] = [];

    public ad = 0; //看广告次数
    public pass_stage = 0; //挑战模式通关id
    public pass_casual = 0; //休闲模式通关id
    public cutWidth = 0;
    public share_game = 0; //是否分享过
    public casual_share_game = 0; //休闲模式是否分享过
    public item = 0; //每日体力数量
    public magic = [0, 0, 0, 0]; //,刷新，提示，清理
    public role_id = 0;
    public friends = 0; //好友奖励
    public friend_items = 0; //好友奖励提示道具数量,每日体力
    public guideState = ''; //引导
    public stageGuide = 0; //连胜挑战引导
    public chaGuide = 0; //连胜挑战引导
    public boxs: number[] = [];
    public casualBoxs: number[] = [];
    public last_win = 0; //连胜纪录
    public first_guide = 0;
    public guideIDs: Map<number, number> = new Map<number, number>();
    public vipLevel = 0; //test分组
    public ad_level = 20;
    public help = 0;
    public rewardTag = 0;

    public costDiamondType = 0; //0客户端发起 1服务器发起

    public order = ''; //外完成的订单id
    public order_id = 0; //外完成的礼包id
    public items = [] as { id: number; num: number }[]; //道具数据
    private powerTime = 0; //体力恢复时间戳
    private casualCakeTime = 0; //休闲模式蛋糕恢复时间戳
    private serverTime = 0; //服务器时间
    private diffTime = 0; //服务器时间时间差
    private reset_time = 0; //每日挑战赛重置时间戳

    public adCoolTime = 0; //广告冷却时间
    public unlock_other_mode_stage = 0; //模式开启关卡

    private ShopData!: Record<number, shopItemRequest>;
    public HLDDZ_user: HLDDZ_USER = {
        clientType: 136,
        accountType: AccountType.WeChat, //0 qq 1微信
        avatarUrl: '',
        diamondCount: 25,
        nickName: '',

        sessionKey: '',
        userid: '',
    };
    private dailyshow!: dailyshowResponse;

    private diffY = 0;

    private headSpriteFrame: string[] = [];

    public type = GameType.Battle;
    public new_user = 0;
    public guideNewRole = 0;
    public loginSequence = 0;

    // LIFE-CYCLE CALLBACKS:
    onLoad() {
        PlayerManager.Instance = this;
    }

    setRoleData(res: LoginResponse) {
        this.loginSequence++;
        //console.warn("setRoleData", res);
        const role = res['role'];
        this.new_user = role['new_user'] || 0;
        this.guideNewRole = role['guide_new_role'] ?? (this.new_user > 0 ? 1 : 0);
        console.warn('this.new_user=', this.new_user);
        this.curMapID = role['stage'];
        this.type = this.new_user === 0 ? GameType.Battle : role['mode_type'] || GameType.Battle;
        this.curCasualID = role['casual_stage'] || 1;
        this.auto_guide = role['auto_guide'] || 0;
        this.auto_count = role['auto_count'] || 0;
        this.auto_open = role['auto_open'] || 0;
        this.pass_stage = role['max_stage']; //通关ID
        this.pass_casual = role['casual_max_stage'] || 0; //通关ID
        this.share_game = role['share_game'];
        this.casual_share_game = role['casual_share_game'] || 0;
        this.item = role['item'];
        this.role_id = role['role_id'];
        this.friends = role['friends'];
        this.friend_items = role['friend_items'];
        this.guideState = role['guide'];
        this.chaGuide = role['cha_guide']; //连胜挑战引导
        this.stageGuide = role['stage_guide']; //连胜挑战引导
        this.order = role['order'];
        this.order_id = role['order_id'];
        this.powerTime = role['power_time']; //体力值恢复时间戳
        this.casualCakeTime = Number(role['casual_cake_time']) || 0;
        this.reset_time = role['reset_time']; //每日挑战赛重置时间戳
        this.last_win = role['last_win']; //连胜纪录
        this.ad = role['ad']; //看广告
        this.first_guide = role['first_guide'];
        this.ad_level = role['ad_level'] || 20;
        this.help = role['on_off'] || 0;
        this.rewardTag = role['bufa'] || 0;
        this.costDiamondType = role['diamon_type'] || 0;
        this.adCoolTime = role['ad_cooldown_time'] || 0;
        this.unlock_other_mode_stage = role['unlock_other_mode_stage'] || 50;

        const items = res['items'];
        this.items = items;
        for (const item of items) {
            this.magic[item['id']] = item['num'];
        }
        const boxs = res['boxs'];
        this.setBoxs(this.parseBoxIDs(boxs), false);
        const casualBoxs = res['casual_boxs'] || [];
        this.setBoxs(this.parseBoxIDs(casualBoxs), true);
        this.guideIDs.clear();

        const guide2 = role['guide2'];
        const guide3 = role['guide3'];
        const guide4 = role['guide4'];
        const guide5 = role['guide5'];
        const guide6 = role['guide6'] || 0;
        const guide7 = role['guide7'] || 0;

        this.guideIDs.set(GuideType.BagCool, guide2);
        this.guideIDs.set(GuideType.BagRocket, guide3);
        this.guideIDs.set(GuideType.BagClean, guide4);
        this.guideIDs.set(GuideType.BagColor, guide5);
        this.guideIDs.set(GuideType.FirstPower, guide6);
        this.guideIDs.set(GuideType.FirstDayPower, guide7);
        if (role['guide11'] !== undefined) {
            this.guideIDs.set(GuideType.OldPlayerModeSwitch, role['guide11']);
        }
    }

    canGodModel() {
        return this.auto_count >= 10 && this.auto_open === 1;
    }

    getCleanNum() {
        let num = this.magic[GameMagic.Clean];
        if (this.item === GameMagic.Clean) {
            num++;
        }
        return num;
    }

    public getItemNum(id: number, mergeId?: number): number {
        let num = 0;
        const items = this.items;
        const itemCount = items.length;
        for (let i = 0; i < itemCount; i++) {
            const item = items[i] as { id: number; num: number };
            const itemId = item['id'];
            if ((itemId === id || itemId === mergeId) && item['num'] > 0) {
                num += item['num'];
                if (mergeId) {
                    if (itemId === id) {
                        id = mergeId;
                    }
                    mergeId = undefined;
                } else {
                    break;
                }
            }
        }
        return num;
    }

    public hasCasualCake(): boolean {
        const cakeCount = this.getItemNum(Items.Cake);
        const cakeTime = Math.max(this.getItemNum(Items.CakeM), this.getItemNum(Items.CakeH));
        return cakeCount > 0 || cakeTime > this.serverTime;
    }

    /**
     * 更改items中的键值对
     * @param key //修改的key值
     * @param value //key值对应的Value
     * @returns 接口返回值
     */
    public setItems(key: number, value: number): void {
        util.Log('setItems', key, value);
        const itemsFind = this.items.find((v: { id: number; num: number }) => v['id'] === key);
        if (itemsFind) {
            (itemsFind as { id: number; num: number })['num'] = value;
        } else {
            this.items.push({
                'id': key,
                'num': value,
            });
        }
        if (key === Items.PowerM) {
            EventManager.getInstance().emit(UIEventName.UIMain_setMenu);
        }

        if (key === Items.Power) {
            EventManager.getInstance().emit(UIEventName.UIMain_setPower);
        }
    }

    setMapID(id: number) {
        if (this.type === GameType.Stage) {
            this.curCasualID = id;
        } else {
            this.curMapID = id;
        }
    }

    getMapID(): number {
        return this.type === GameType.Stage ? this.curCasualID : this.curMapID;
    }

    setCasualID(id: number) {
        this.curCasualID = id;
    }

    getCasualID(): number {
        return this.curCasualID;
    }

    getBattleID(): number {
        return this.curMapID;
    }

    isModeGuideEnabledFor(guideNewRole: 0 | 1): boolean {
        return this.new_user > 0 && this.guideNewRole === guideNewRole;
    }

    canSwitchGameType(unlockStage: number): boolean {
        return (
            this.new_user !== 0 &&
            Number.isFinite(unlockStage) &&
            unlockStage > 0 &&
            (this.curCasualID > unlockStage || this.curMapID > unlockStage)
        );
    }

    getCurrentPassStage(): number {
        return this.type === GameType.Stage ? this.pass_casual : this.pass_stage;
    }

    getLastWin(): number {
        return this.type === GameType.Stage ? 0 : this.last_win || 0;
    }

    setBoxs(boxs: number[], isStageMode = this.type === GameType.Stage) {
        if (isStageMode) {
            this.casualBoxs = boxs;
        } else {
            this.boxs = boxs;
        }
    }

    parseBoxIDs(boxs: { stage_id: number }[] = []): number[] {
        return boxs.map(box => box['stage_id']);
    }

    setCurrentPassStage(id: number) {
        if (this.type === GameType.Stage) {
            this.pass_casual = id;
        } else {
            this.pass_stage = id;
        }
    }

    getPlayRequestCode(isOfficial: boolean): string {
        if (this.type === GameType.Stage) {
            return isOfficial ? NetRequestCode.stagePlay : NetRequestCode.stagePlayTest;
        }
        return isOfficial ? NetRequestCode.Play : NetRequestCode.PlayTest;
    }

    getResultRequestCode(): string {
        return this.type === GameType.Stage ? NetRequestCode.stageResult : NetRequestCode.Win;
    }

    getBoxRequestCode(): string {
        return this.type === GameType.Stage ? NetRequestCode.stageBox : NetRequestCode.BoxGet;
    }

    getRankRequestCode(): string {
        return this.type === GameType.Stage ? NetRequestCode.stageRank : NetRequestCode.Rank;
    }

    getShareRewardRequestCode(): string {
        return this.type === GameType.Stage ? NetRequestCode.stageShare : NetRequestCode.Share;
    }

    setPowerTime(num: number) {
        this.powerTime = num;
    }

    getPowerTime(): number {
        return this.powerTime;
    }

    setCasualCakeTime(num: number) {
        this.casualCakeTime = num;
    }

    getCasualCakeTime(): number {
        return this.casualCakeTime;
    }

    setServerTime(num: number) {
        this.serverTime = num;
    }

    getServerTime(): number {
        return this.serverTime;
    }

    getCurrentServerTime(): number {
        return Math.ceil(Date.now() / 1000 + this.diffTime);
    }

    setDiffTime(num: number) {
        this.diffTime = num;
    }

    getDiffTime(): number {
        return this.diffTime;
    }

    setShopData(data: Record<number, shopItemRequest>) {
        this.ShopData = data;
    }

    getShopData(): Record<number, shopItemRequest> {
        return this.ShopData;
    }

    getShopDataItem(id: number): shopItemRequest | undefined {
        if (this.ShopData) {
            return this.ShopData[id];
        }
    }

    setShopDataIdCount(id: string, count: number) {
        if (this.ShopData) {
            this.ShopData[Number(id)]['count'] = count;
        }
    }

    getDailyshow(): dailyshowResponse {
        return this.dailyshow;
    }

    setDailyshow(data: dailyshowResponse) {
        this.dailyshow = data;
    }

    getReset_time(): number {
        return this.reset_time;
    }

    setReset_time(data: number) {
        this.reset_time = data;
    }

    setAdAdd() {
        this.ad++;
    }

    setDiffY(data: number) {
        this.diffY = data;
    }

    getDiffY(): number {
        return this.diffY;
    }

    getChaGuide(): number {
        return this.chaGuide;
    }

    setHeadSpriteFrame(spriteFrame: string) {
        //设置头像
        this.headSpriteFrame.push(spriteFrame);
    }

    getHeadSpriteFrame(): string[] {
        return this.headSpriteFrame;
    }
}
