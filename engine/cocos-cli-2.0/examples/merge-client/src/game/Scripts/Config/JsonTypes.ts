export type JsonRaw<T> = T & { [key: string]: unknown };

export class Item {
    id: number = 0;
    num: number = 0;

    static parseArray(raw: Array<JsonRaw<Item> | Item>): Item[] {
        const arr: Item[] = [];
        if (!raw) return arr;
        for (const item of raw) {
            const i = new Item();
            i.id = item['id'];
            i.num = item['num'];
            arr.push(i);
        }
        return arr;
    }
}

export class RateItem extends Item {
    rate: number = 0;

    static parseArray(raw: Array<JsonRaw<RateItem> | RateItem>): RateItem[] {
        const arr: RateItem[] = [];
        if (!raw) return arr;
        for (const item of raw) {
            const i = new RateItem();
            i.id = item['id'];
            i.num = item['num'];
            i.rate = item['rate'] ?? 0;
            arr.push(i);
        }
        return arr;
    }
}

export class TBLanguage {
    data: { [key: string]: string } = {};

    constructor(raw?: JsonRaw<TBLanguage>) {
        if (!raw) return;
        for (const key in raw) {
            this.data[key] = raw[key] as string;
        }
    }

    getText(key: string): string {
        return this.data[key] || '';
    }
}

export class TBArea {
    id = 0;
    name: string = '';
    level: number = 0;
    coin: Item[] = [];
    lot: number = 0;
    building: number = 0;
    pos: number[] = [];
    juese: number = 0;
    image: number = 0;
    last_task: number = 0;
    offset: string = '';

    constructor(raw?: JsonRaw<TBArea>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.lot = raw['lot'];
        this.building = raw['building'];
        this.pos = raw['pos'] || [];
        this.juese = Number(raw['juese']) || 0;
        this.image = Number(raw['image']) || 0;
        this.last_task = Number(raw['last_task']) || 0;
        this.offset = typeof raw['offset'] === 'string' ? raw['offset'] : '';
        this.coin = Item.parseArray(raw['coin']);
    }
}

export class TBStory {
    id = 0;
    area = 0;
    role = '';
    image = '';
    copy = '';

    constructor(raw?: JsonRaw<TBStory>) {
        if (!raw) return;
        this.id = raw['id'];
        this.area = raw['area'];
        this.role = raw['role'] || '';
        this.image = raw['image'] || '';
        this.copy = raw['copy'] || '';
    }
}

export class TBBoard {
    id: number = 0;
    pos: string = '';
    itemid: number = 0;
    iteminfo: Item[] = [];
    mask: number = 0;

    constructor(raw?: JsonRaw<TBBoard>) {
        if (!raw) return;
        this.id = raw['id'];
        this.pos = raw['pos'];
        this.itemid = raw['itemid'];
        this.mask = raw['mask'];
        this.iteminfo = Item.parseArray(raw['iteminfo']);
    }
}

export class TBBubble {
    id: number = 0;
    name: string = '';
    desc: string = '';
    price: Item[] = [];
    discount: Item[] = [];
    time: number = 0;
    ad: number = 0;

    constructor(raw?: JsonRaw<TBBubble>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.desc = raw['desc'];
        this.discount = Item.parseArray(raw['discount']);
        this.time = raw['time'];
        this.price = Item.parseArray(raw['price']);
        this.ad = raw['ad'];
    }
}

export class TBBuilding {
    id: number = 0;
    name: string = '';
    desc: string = '';
    itemid: string = '';
    type: number = 0;
    coin: Item[] = [];
    sell: Item[] = [];
    lotx: number = 0;
    loty: number = 0;
    level: number = 0;
    prosperity: number = 0;
    tab: number = 0;

    constructor(raw?: JsonRaw<TBBuilding>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.desc = raw['desc'] || '';
        this.itemid = raw['itemid'];
        this.type = raw['type'];
        this.lotx = raw['lotx'];
        this.loty = raw['loty'];
        this.level = raw['level'];
        this.prosperity = raw['prosperity'];
        this.tab = raw['tab'] ?? 0;
        this.coin = Item.parseArray(raw['coin']);
        this.sell = Item.parseArray(raw['sell']);
    }
}

export class TBBuildingLevel {
    id: number = 0;
    build_id: number = 0;
    level: number = 0;
    name: string = '';
    desc: string = '';
    itemid: string = '';
    coin: Item[] = [];
    sell: Item[] = [];
    prosperity: number = 0;

    constructor(raw?: JsonRaw<TBBuildingLevel>) {
        if (!raw) return;
        this.id = raw['id'];
        this.build_id = raw['build_id'];
        this.level = raw['level'];
        this.name = raw['name'];
        this.desc = raw['desc'] || '';
        this.itemid = raw['itemid'];
        this.prosperity = raw['prosperity'];
        this.coin = Item.parseArray(raw['coin']);
        this.sell = Item.parseArray(raw['sell']);
    }
}

export class TBChess {
    id: number = 0;
    series: number = 0;
    subseries: number = 0;
    name: string = '';
    level: number = 0;
    desc: string = '';
    price: Item[] = [];
    energy: number = 0;
    max_energy: number = 0;
    box_chess_id: number = 0;
    airplane: number = 0;
    pvp_order: number = 0;
    match_order: number = 0;

    constructor(raw?: JsonRaw<TBChess>) {
        if (!raw) return;
        this.id = raw['id'];
        this.series = raw['series'];
        this.subseries = raw['subseries'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.desc = raw['desc'];
        this.energy = raw['energy'];
        this.max_energy = raw['max_energy'];
        this.box_chess_id = raw['box_chess_id'];
        this.airplane = raw['airplane'];
        this.pvp_order = raw['pvp_order'];
        this.match_order = raw['match_order'];
        this.price = Item.parseArray(raw['price']);
    }
}

export class TBDecoration {
    id: number = 0;
    name: string = '';
    itemid: string = '';
    lotx: number = 1;
    loty: number = 1;

    constructor(raw?: JsonRaw<TBDecoration>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.itemid = raw['itemid'];
        this.lotx = raw['lotx'] || 1;
        this.loty = raw['loty'] || 1;
    }
}

export class TBGemCost {
    time: number = 0;
    gem: number = 0;

    constructor(raw?: JsonRaw<TBGemCost>) {
        if (!raw) return;
        this.time = raw['time'];
        this.gem = raw['gem'];
    }
}

export class TBGenerator {
    id: number = 0;
    series: number = 0;
    name: string = '';
    level: number = 0;
    desc: string = '';
    pro: number = 0;
    chess1: Item[] = [];
    chess2: Item[] = [];
    chess4: Item[] = [];
    chess8: Item[] = [];
    weight: Item[] = [];
    add: string = '';
    update: string = '';
    ttl_amount: number = 0;
    time: number = 0;
    type: number = 0;
    anime: number = 0;
    lucky: Item[] = [];
    super_lucky: Item[] = [];
    show: string = '';
    constructor(raw?: JsonRaw<TBGenerator>) {
        if (!raw) return;
        this.id = raw['id'];
        this.series = raw['series'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.desc = raw['desc'];
        this.pro = raw['pro'];
        this.add = raw['add'];
        this.update = raw['update'];
        this.ttl_amount = raw['ttl_amount'];
        this.time = raw['time'];
        this.type = raw['type'];
        this.anime = raw['anime'] ?? 0;
        this.chess1 = Item.parseArray(raw['chess1']);
        this.chess2 = Item.parseArray(raw['chess2']);
        this.chess4 = Item.parseArray(raw['chess4']);
        this.chess8 = Item.parseArray(raw['chess8']);
        this.weight = Item.parseArray(raw['weight']);
        this.lucky = Item.parseArray(raw['lucky']);
        this.super_lucky = Item.parseArray(raw['super_lucky']);
        this.show = raw['show'];
    }
}

export class TBGlobal {
    on_hook_max_energy: number = 0;
    on_hook_time: number = 0;
    warehouse_cost: Item[] = [];
    lottery_count: number = 0;
    lottery_cost: Item[] = [];
    lottery_buy: number = 0;
    ad_max: number = 0;
    power_max_speed: number = 0;
    delivery_point: number = 0; // 火焰光热换算比例
    energy_buy = 0;
    energy_activity = 0;
    long_order = 0;
    ad_speedup = 0;
    ad_bubble = 0;
    share_count = 0;
    guideoff = 0;
    build_free = 1;
    subscribe_reward: Item[] = [];
    new_reward_start: number = 0;
    card_update_reward: RateItem[] = [];
    constructor(raw?: JsonRaw<TBGlobal>) {
        if (!raw) return;
        this.on_hook_max_energy = raw['on_hook_max_energy'];
        this.on_hook_time = raw['on_hook_time'];
        this.lottery_count = raw['lottery_count'];
        this.lottery_buy = raw['lottery_buy'];
        this.ad_max = raw['ad_max'];
        this.power_max_speed = raw['power_max_speed'];
        this.delivery_point = raw['delivery_point'];
        this.energy_buy = raw['energy_buy'];
        this.energy_activity = raw['energy_activity'];
        this.long_order = raw['long_order'];
        this.warehouse_cost = Item.parseArray(raw['warehouse_cost']);
        this.lottery_cost = Item.parseArray(raw['lottery_cost']);
        this.ad_speedup = raw['ad_speedup'];
        this.ad_bubble = raw['ad_bubble'];
        this.share_count = raw['share_count'];
        this.guideoff = raw['guideoff'];
        this.build_free = raw['build_free'] ?? 1;
        this.subscribe_reward = Item.parseArray(raw['subscribe_reward']);
        this.new_reward_start = raw['new_reward_start'] ?? 0;
        this.card_update_reward = RateItem.parseArray(raw['card_update_reward']);
    }
}

export class TBIce {
    id: number = 0;
    fromid: Item[] = [];
    desc: string = '';
    time: number = 0;

    constructor(raw?: JsonRaw<TBIce>) {
        if (!raw) return;
        this.id = raw['id'];
        this.desc = raw['desc'];
        this.time = raw['time'];
        this.fromid = Item.parseArray(raw['fromid']);
    }
}

export class TBItem {
    id: number = 0;
    name: string = '';
    level: number = 0;
    res: number = 0;
    document: string = '';
    desc: string = '';
    cate: number = 0;
    update: number = 0;
    price: Item[] = [];
    special: string = '';

    constructor(raw?: JsonRaw<TBItem>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.res = raw['res'];
        this.document = raw['document'];
        this.desc = raw['desc'];
        this.cate = raw['cate'];
        this.update = raw['update'];
        this.special = raw['special'];
        this.price = Item.parseArray(raw['price']);
    }
}

export class TBLevel {
    id: number = 0;
    exp: Item[] = [];
    max_order: number = 0;
    ttl_order: number = 0;
    order_count: number = 0;
    smile_reward: Item[] = [];
    reward: Item[] = [];
    lock: number[] = [];
    action: Item[] = [];
    delivery: Item[] = [];
    constructor(raw?: JsonRaw<TBLevel>) {
        if (!raw) return;
        this.id = raw['id'];
        this.max_order = raw['max_order'];
        this.ttl_order = raw['ttl_order'];
        this.order_count = raw['order_count'];
        this.exp = Item.parseArray(raw['exp']);
        this.smile_reward = Item.parseArray(raw['smile_reward']);
        this.reward = Item.parseArray(raw['reward']);
        this.lock = raw['lock'];
        this.action = Item.parseArray(raw['action']);
        this.delivery = Item.parseArray(raw['delivery']);
    }
}

export class TBLineTask {
    id: number = 0;
    next: number = 0;
    level: number = 0;
    cate: number = 0;
    value: number = 0;
    Building: number[] = [];
    pos: string = '';
    name: string = '';
    exp_rewards: Item[] = [];
    chess_rewards: Item[] = [];
    show: string = '';
    new_content: string = '';
    miniarea = 0;

    constructor(raw?: JsonRaw<TBLineTask>) {
        if (!raw) return;
        this.id = raw['id'];
        this.next = raw['next'];
        this.level = raw['level'];
        this.cate = raw['cate'];
        this.value = raw['value'];
        this.Building = raw['Building'] || [];
        this.pos = raw['pos'] || '';
        this.name = raw['name'];
        this.show = raw['show'] || '';
        this.new_content = raw['new_content'] || '';
        this.miniarea = Number(raw['miniarea']) || 0;
        this.exp_rewards = Item.parseArray(raw['exp_rewards']);
        this.chess_rewards = Item.parseArray(raw['chess_rewards']);
    }
}

export class TBLottery {
    id: number = 0;
    name: string = '';
    res: string = '';
    pro: number = 0;

    constructor(raw?: JsonRaw<TBLottery>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.res = raw['res'];
        this.pro = raw['pro'];
    }
}

export class TBLotteryReward {
    id: number = 0;
    name: string = '';
    res: number = 0;
    points: number = 0;
    document: string = '';
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBLotteryReward>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.res = raw['res'];
        this.points = raw['points'];
        this.document = raw['document'];
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBLotteryRule {
    id: number = 0;
    order: number = 0;
    name: string = '';
    rule: number = 0;
    desc: string = '';

    constructor(raw?: JsonRaw<TBLotteryRule>) {
        if (!raw) return;
        this.id = raw['id'];
        this.order = raw['order'];
        this.name = raw['name'];
        this.rule = raw['rule'];
        this.desc = raw['desc'];
    }
}

export class TBActivity {
    id: number = 0; // 活动id
    type: number = 0; // 活动类型 1 限定时间内打开棋盘开始计时 2 不用打开棋盘就计时
    name: string = ''; // 活动名字
    level: number = 0; // 解锁等级
    desc: string = ''; // 活动描述
    last: number = 0; // 持续时长（分钟）
    res: string = ''; // 活动图标名称
    popup: number = 0; // 弹窗类型
    popup_order: number = 0; // 弹窗排序优先级，数值越小越优先
    popup_location: number = 0; // 弹窗位置
    regular: number = 0; // 是否常驻
    location: number = 0; // 活动位置 0为局外不显示；1为显示在左边；2为显示在右边；3为显示在底部
    offset: string = '0,0'; // 主界面图标相对初始位置的偏移（x,y）
    preview: number = 0; // 0 无预告 1 有预告
    pre_desc: string = ''; // 预告描述

    constructor(raw?: JsonRaw<TBActivity>) {
        if (!raw) return;
        this.id = raw['id'];
        this.type = raw['type'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.desc = raw['desc'];
        this.last = raw['last'];
        this.res = raw['res'];
        this.popup = raw['popup'];
        this.popup_location = raw['popup_location'] ?? 0;
        this.popup_order = raw['popup_order'] ?? 0;
        this.regular = raw['regular'];
        this.location = raw['location'];
        this.offset = raw['offset'] ?? '0,0';
        this.preview = raw['preview'] ?? 0;
        this.pre_desc = raw['pre_desc'] ?? '';
    }
}

export class TBGift {
    id: number = 0; // 礼包配置id
    gift_id: number = 0; // 礼包入口/类型id
    group: number = 0;
    name: string = '';
    res: string = ''; // 主界面入口图标资源名
    cate: number = 0;
    type: number = 0;
    value: number[] = [];
    last: number = 0;
    price: Item[] = [];
    price_before: Item[] = [];
    reward: Item[] = [];
    popup: number = 0;
    max: number = 0;
    cd: number = 0;

    constructor(raw?: JsonRaw<TBGift>) {
        if (!raw) return;
        this.id = raw['id'];
        this.gift_id = raw['gift_id'];
        this.group = raw['group'];
        this.name = raw['name'];
        this.res = raw['res'] || '';
        this.cate = raw['cate'];
        this.type = raw['type'];
        this.value = raw['value'] || [];
        this.last = raw['last'];
        this.price = Item.parseArray(raw['price']);
        this.price_before = Item.parseArray(raw['price_before']);
        this.reward = Item.parseArray(raw['reward']);
        this.popup = raw['popup'];
        this.max = raw['max'];
        this.cd = raw['cd'];
    }
}

export class TBGiftInfinite extends TBGift {
    extra_reward: Item[] = []; // 无限礼包的额外奖励

    constructor(raw?: JsonRaw<TBGiftInfinite>) {
        super(raw);
        if (!raw) return;
        this.extra_reward = Item.parseArray(raw['extra_reward']);
    }
}

export class TBCoinBattle {
    id: number = 0; // 关卡id
    round: string = ''; // 关卡名称
    coins: number = 0; // 过关所需金币
    reward: Item[] = []; // 基础奖励
    extra_reward: Item[] = []; // 额外奖励

    constructor(raw?: JsonRaw<TBCoinBattle>) {
        if (!raw) return;
        this.id = raw['id'];
        this.round = raw['round'];
        this.coins = raw['coins'];
        this.reward = Item.parseArray(raw['reward']);
        this.extra_reward = Item.parseArray(raw['extra_reward']);
    }
}

export class TBRobot {
    id: number = 0; // 机器人配置id
    image: number = 0; // 头像配置id（关联 tbrobot_image.id）
    tpye: number = 0; // 机器人类型 1 到不了终点 2 能到终点
    round: number[] = []; // 到达回合时间

    constructor(raw?: JsonRaw<TBRobot>) {
        if (!raw) return;
        this.id = raw['id'];
        this.image = raw['image'];
        this.tpye = raw['tpye'];
        this.round = raw['round'] || [];
    }
}

export class TBRobotImage {
    id: number = 0; // 头像id
    name: string = ''; // 名字
    profile: string = ''; // 头像URL
    type: number = 0; // 头像类型

    constructor(raw?: JsonRaw<TBRobotImage>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.profile = raw['profile'];
        this.type = raw['type'];
    }
}

export class TBCard {
    id: number = 0; // 卡牌id
    group: number = 0; // 所属卡组id（tbcard_group.id）
    star: number = 0; // 星级

    constructor(raw?: JsonRaw<TBCard>) {
        if (!raw) return;
        this.id = raw['id'];
        this.group = raw['group'];
        this.star = raw['star'];
    }
}

export class TBCardGroup {
    id: number = 0; // 卡组id
    season: number = 0; // 活动主题
    name: string = ''; // 卡组名称
    type: number = 0; // 类型 1 普通卡组 2 整套奖励
    res: string = ''; // 卡组封面资源
    document: string = ''; // 卡组资源
    res2: string = ''; // 卡组资源2
    reward: Item[] = []; // 集齐奖励
    update_reward: Item[] = [];

    constructor(raw?: JsonRaw<TBCardGroup>) {
        if (!raw) return;
        this.id = raw['id'];
        this.season = raw['season'];
        this.name = raw['name'];
        this.type = raw['type'];
        this.res = raw['res'] || '';
        this.document = raw['document'];
        this.res2 = raw['res2'];
        this.reward = Item.parseArray(raw['reward']);
        this.update_reward = Item.parseArray(raw['update_reward']);
    }
}

export class TBCardRule {
    id: number = 0; // 卡包规则id
    name: string = ''; // 卡包名称
    res: string = ''; // 卡包资源
    count: number = 0; // 开包数量
    fix_reward: Item[] = []; // 固定奖励
    radom_reward: number[] = []; // 随机星级权重（表字段拼写为 radom_reward）
    energy: Item[] = []; // 能量消耗
    fx: number = 0; // 特效id

    constructor(raw?: JsonRaw<TBCardRule>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.res = raw['res'];
        this.count = raw['count'];
        this.fix_reward = Item.parseArray(raw['fix_reward']);
        this.radom_reward = raw['radom_reward'] || [];
        this.energy = Item.parseArray(raw['energy']);
        this.fx = raw['fx'];
    }
}

export class TBCardStation {
    id: number = 0; // 站点礼盒id
    name: string = ''; // 礼盒名称
    point: number = 0; // 所需积分
    reward: Item[] = []; // 奖励

    constructor(raw?: JsonRaw<TBCardStation>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.point = raw['point'];
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBOriginOrder {
    id: number = 0;
    next: number = 0;
    type: number = 0;
    chess_ids: string = '';
    animal: number = 0;
    rewards: Item[] = [];
    long_reward: Item[] = [];
    content_start: string = '';
    content_end: string = '';

    constructor(raw?: JsonRaw<TBOriginOrder>) {
        if (!raw) return;
        this.id = raw['id'];
        this.next = raw['next'];
        this.type = raw['type'];
        this.chess_ids = raw['chess_ids'];
        this.animal = raw['animal'];
        this.rewards = Item.parseArray(raw['rewards']);
        this.long_reward = Item.parseArray(raw['long_reward']);
        this.content_start = raw['content_start'] || '';
        this.content_end = raw['content_end'] || '';
    }
}

export class TBSpeed {
    id: number = 0;
    next: number = 0;
    level: number = 0;
    energy: number = 0;
    lucky: number = 0;

    constructor(raw?: JsonRaw<TBSpeed>) {
        if (!raw) return;
        this.id = raw['id'];
        this.next = raw['next'];
        this.level = raw['level'];
        this.energy = raw['energy'];
        this.lucky = raw['lucky'];
    }
}

export class TBTask {
    id: number = 0;
    sneed: number = 0;
    need: number = 0;
    cate: number = 0;
    name: string = '';
    desc: string = '';
    res: string = '';
    if_lolmtask: number = 0;
    reward_daily: number = 0;
    rank: number = 0;
    point: number = 0;
    rewards: Item[] = [];
    parameters: number = 0;

    constructor(raw?: JsonRaw<TBTask>) {
        if (!raw) return;
        this.id = raw['id'];
        this.sneed = raw['sneed'];
        this.need = raw['need'];
        this.cate = raw['cate'];
        this.name = raw['name'];
        this.desc = raw['desc'];
        this.res = raw['res'];
        this.if_lolmtask = raw['if_lolmtask'];
        this.reward_daily = raw['reward_daily'];
        this.rank = raw['rank'];
        this.point = raw['point'];
        this.parameters = raw['parameters'];
        this.rewards = Item.parseArray(raw['rewards']);
    }
}

export class TBRoleText {
    desc: string = '';

    constructor(raw?: JsonRaw<TBRoleText> | TBRoleText) {
        if (!raw) return;
        this.desc = raw['desc'] || '';
    }

    static parseArray(raw: Array<JsonRaw<TBRoleText> | TBRoleText>): TBRoleText[] {
        return raw ? raw.map(item => new TBRoleText(item)) : [];
    }
}

export class TBRole {
    id: number = 0;
    name: string = '';
    prefab: string = '';
    /** 角色移动速度区间，居民生成时在区间内随机取值。 */
    speed: number[] = [];
    image: number = 0;
    roletext: TBRoleText[] = [];

    constructor(raw?: JsonRaw<TBRole>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.prefab = raw['prefab'] || '';
        this.speed = raw['speed'];
        this.image = raw['image'];
        this.roletext = TBRoleText.parseArray(raw['roletext']);
    }
}

export class TBAirplane {
    id: number = 0;
    name: string = '';
    level: number = 0;
    point: number = 0;
    chess_level: number = 0;
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBAirplane>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.level = raw['level'];
        this.point = raw['point'];
        this.chess_level = raw['chess_level'];
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBFogItem {
    id: number = 0;
    name: string = '';
    name_1: string = '';
    series: number = 0;
    level: number = 0;
    res: number = 0;
    document: string = '';
    desc: string = '';
    cate: number = 0;
    update: number = 0;
    point: number = 0;
    price: Item[] = [];
    special: string = '';

    constructor(raw?: JsonRaw<TBFogItem>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.name_1 = raw['name_1'] ?? '';
        this.series = raw['series'];
        this.level = raw['level'];
        this.res = raw['res'];
        this.document = raw['document'];
        this.desc = raw['desc'];
        this.cate = raw['cate'];
        this.update = raw['update'];
        this.point = raw['point'];
        this.price = Item.parseArray(raw['price']);
        this.special = raw['special'];
    }
}

export class TBFogHandbook {
    id: number = 0;
    type: number = 0;
    itemseries: number = 0;
    name: string = '';
    name_1: string = '';
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBFogHandbook>) {
        if (!raw) return;
        this.id = raw['id'];
        this.type = raw['type'];
        this.itemseries = raw['itemseries'];
        this.name = raw['name'];
        this.name_1 = raw['name_1'] ?? '';
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBFogReward {
    id: number = 0;
    point: number = 0;
    ttl_point: number = 0;
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBFogReward>) {
        if (!raw) return;
        this.id = raw['id'];
        this.point = raw['point'];
        this.ttl_point = raw['ttl_point'];
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBFogTaskReward {
    id: number = 0;
    name: string = '';
    rewards: Item[] = [];
    rewards_vip: Item[] = [];
    need: number = 0;

    constructor(raw?: JsonRaw<TBFogTaskReward>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.rewards = Item.parseArray(raw['rewards']);
        this.rewards_vip = Item.parseArray(raw['rewards_vip']);
        this.need = raw['need'];
    }
}

export class TBGuide {
    id: number = 0;
    next: string = '';
    group: number = 0;
    pos: string = '';
    desc: string = '';
    jump: number = 0;
    strong: number = 0;
    cate: number = 0;
    value: number = 0;
    need: number = 0;
    prefab: number = 0;

    constructor(raw?: JsonRaw<TBGuide>) {
        if (!raw) return;
        this.id = raw['id'];
        this.next = raw['next'] || '';
        this.group = raw['group'];
        this.pos = raw['pos'] || '';
        this.desc = raw['desc'];
        this.jump = raw['jump'] || 0;
        this.strong = raw['strong'];
        this.cate = raw['cate'];
        this.value = raw['value'];
        this.need = raw['need'];
        this.prefab = raw['prefab'] || 0;
    }
}

export class TBGuideTriggerItem {
    sub_id: number = 0;
    value: string = '';
    pos: string = '';
    prefab: number = 0;
    jump: number = 0;
    desc: string = '';
    strong: number = 0;

    constructor(raw?: JsonRaw<TBGuideTriggerItem> | TBGuideTriggerItem) {
        if (!raw) return;
        this.sub_id = raw['sub_id'];
        this.value = raw['value'] || '';
        this.pos = raw['pos'] || '';
        this.prefab = raw['prefab'] || 0;
        this.jump = raw['jump'] || 0;
        this.desc = raw['desc'] || '';
        this.strong = raw['strong'];
    }
}

export class TBGuideTrigger {
    id: number = 0;
    image: string = '';
    guidetrigger: TBGuideTriggerItem[] = [];

    constructor(raw?: JsonRaw<TBGuideTrigger>) {
        if (!raw) return;
        this.id = raw['id'];
        this.image = raw['image'] || '';
        this.guidetrigger = (raw['guidetrigger'] || []).map(
            (item: JsonRaw<TBGuideTriggerItem> | TBGuideTriggerItem) => new TBGuideTriggerItem(item),
        );
    }
}

export class TBDailyReward {
    id: number = 0;
    name: string = '';
    type: number = 0;
    point: number = 0;
    reward: Item[] = [];
    show_reward: number = 0;
    show_number: number = 0;

    constructor(raw?: JsonRaw<TBDailyReward>) {
        if (!raw) return;
        this.id = raw['id'];
        this.name = raw['name'];
        this.type = raw['type'];
        this.point = raw['point'];
        this.reward = Item.parseArray(raw['reward']);
        this.show_reward = raw['show_reward'];
        this.show_number = raw['show_number'];
    }
}

export class TBSeasonReward {
    id: number = 0;
    point: number = 0;
    type: number = 0;
    rewards: Item[] = [];
    rewards_vip: Item[] = [];

    constructor(raw?: JsonRaw<TBSeasonReward>) {
        if (!raw) return;
        this.id = raw['id'];
        this.point = raw['point'];
        this.type = raw['type'];
        this.rewards = Item.parseArray(raw['rewards']);
        this.rewards_vip = Item.parseArray(raw['rewards_vip']);
    }
}

export class TBSeasonTask {
    id: number = 0;
    cate: number = 1;
    name: string = '';
    res: string = '';
    type: number = 0;
    need: number = 0;
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBSeasonTask>) {
        if (!raw) return;
        this.id = raw['id'];
        this.cate = raw['cate'];
        this.name = raw['name'];
        this.res = raw['res'];
        this.type = raw['type'];
        this.need = raw['need'];
        this.reward = Item.parseArray(raw['reward']);
    }
}

export class TBPvp {
    id: number = 0;
    round: string = '';
    points: number = 0;
    reward: Item[] = [];

    constructor(raw?: JsonRaw<TBPvp>) {
        if (!raw) return;
        this.id = raw['id'];
        this.round = raw['round'];
        this.points = raw['points'];
        this.reward = Item.parseArray(raw['reward']);
    }
}
