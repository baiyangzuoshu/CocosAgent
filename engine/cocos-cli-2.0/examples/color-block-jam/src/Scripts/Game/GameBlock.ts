import { quietLog } from "../../platform/log";
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import {
    ArtPath,
    BloackScale,
    BLOCK_SIZE,
    BlockPropertyName,
    BundleName,
    GameType,
    GKIDs,
    SoundID,
    UIEventName,
} from '../Constant';
import GameManager from '../Manager/GameManager';
import PlayerManager from '../Manager/PlayerManager';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';
import NarrowPlay from '../Play/NarrowPlay';
import { BlockData } from '../types';
import BlockAction from './BlockAction';

interface NianheSeam {
    pos: cc.Vec3;
    angle: number;
}

export class GameBlock extends UIComponent {
    public static ID = 0;

    private fenceState = true;
    private isShake = false;
    private c4StepEnabled = false;
    public lightStateEnabled = false;
    private clockTimeEnabled = false;
    public isRemove = false;
    public bianckState = false;
    public narrow: NarrowPlay | null = null;

    private nianheCnt = 0;
    private unionMarkCnt = 0;
    private _nianheSeams: NianheSeam[] = [];
    private _unionSeams: NianheSeam[] = [];

    private cutNode: cc.Node[] = []; // 已经“剪断表现”的绳子节点
    private tangleNodes: cc.Node[] = []; //绳子总数
    private tangleShow: cc.Node[] = []; //显示的绳子
    public info: BlockData = new BlockData();
    public sleepTime = 0;
    private action!: BlockAction;

    public get id() {
        return this.info['id'];
    }

    public isSleep() {
        return this.sleepTime > 0;
    }

    public startSleep(time: number) {
        this.sleepTime = time;
    }

    update(dt: number): void {
        if (this.sleepTime > 0) {
            this.sleepTime -= dt;
        }
    }

    public resetNianheMark() {
        this.nianheCnt = 0;
        this._nianheSeams = [];
    }

    public addNianheMark(delta: number) {
        this.nianheCnt = this.nianheCnt + delta;
    }

    public resetUnionMark() {
        this.unionMarkCnt = 0;
        this._unionSeams = [];
    }

    public addUnionMark(delta: number) {
        this.unionMarkCnt = this.unionMarkCnt + delta;
    }

    public hasNianheMark(): boolean {
        return this.nianheCnt > 0 || this.unionMarkCnt > 0;
    }

    public addNianheSeamLocal(pos: cc.Vec3, angle: number) {
        this._nianheSeams.push({ pos: cc.v3(pos.x, pos.y, 0), angle });
    }

    public addUnionSeamLocal(pos: cc.Vec3, angle: number) {
        this._unionSeams.push({ pos: cc.v3(pos.x, pos.y, 0), angle });
    }

    /** 平均位置 + 方向（取多数方向：0 或 90） */
    public getNianheFxInfo(): { pos: cc.Vec3; angle: number } {
        const seams = [...this._nianheSeams, ...this._unionSeams];
        if (!seams.length) return { pos: cc.v3(0, 0, 0), angle: 0 };

        let x = 0,
            y = 0;
        let cnt0 = 0,
            cnt90 = 0;

        for (const s of seams) {
            x += s.pos.x;
            y += s.pos.y;
            if (Math.abs((s.angle % 180) - 90) < 1e-3) cnt90++;
            else cnt0++;
        }

        const pos = cc.v3(x / seams.length, y / seams.length, 0);
        const angle = cnt90 > cnt0 ? 90 : 0;
        return { pos, angle };
    }

    public async playFX_nianhekuai(isRemove = false) {
        const info = this.getNianheFxInfo();
        const FX_ui_nianhekuai = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_nianhekuai,
            cc.Prefab,
        )) as cc.Prefab;

        const fx = cc.instantiate(FX_ui_nianhekuai) as cc.Node;
        fx.parent = this.node.parent.parent;

        const worldPos = this.node.convertToWorldSpaceAR(info.pos);
        const nodePos = this.node.parent.parent.convertToNodeSpaceAR(worldPos);
        fx.setPosition(nodePos);
        fx.angle = info.angle;

        fx.zIndex = 9999;

        const anim = fx.getComponent(cc.Animation);
        anim.play('nianhekuai');
        anim.once(
            cc.Animation.EventType.FINISHED,
            () => {
                fx.destroy();
                if (isRemove) {
                    this.node.removeFromParent();
                }
            },
            this,
        );
    }

    public isSpecialBlock() {
        if (
            this.info['dir'] ||
            this.info['starTag'] ||
            this.info['lockNum'] ||
            this.info['keyTag'] ||
            this.info['woodID'] > 0 ||
            this.info['color2'] > 0 ||
            this.info['mergeId'] > 0 ||
            this.info['bombTime'] > 0 ||
            this.info['woodHp'] > 0 ||
            this.info['color'] >= 11 ||
            this.info['pinTag'] > 0 ||
            this.info['iceLevel'] ||
            this.info['fenceTag'] ||
            this.info['scissorsTag'] ||
            this.info['tangleNum'] ||
            (this.info['unionLinks']?.length ?? 0) > 0 ||
            this.info['breadID'] > 0 ||
            this.info['breadHp'] > 0 ||
            this.c4StepEnabled ||
            this.lightStateEnabled ||
            this.clockTimeEnabled ||
            this.info['swapColor'] ||
            this.info['shiftColor'] ||
            this.info['tfColor'] ||
            this.info['tfColor90']
        ) {
            return true;
        }
        return false;
    }

    public async playDoorAnim() {
        if (this.narrow) return; // 窄门消除时已切换，不能再恢复旧的长口。
        const inDoor = this.node.getChildByName('indoor');
        inDoor.active = true;
        const door = this.node.getChildByName('door');
        door.active = false;
        await this.delay(0.5);
        inDoor.active = false;
        door.active = true;
    }

    public copyDataFrom(blockInfo: BlockData, scaleCasualBombTime = true) {
        this.setId(blockInfo['id']);
        this.setPos({ x: blockInfo['pos']['x'] / 100, y: blockInfo['pos']['y'] / 100 });
        this.setChannel(blockInfo['channelTag']);
        this.setColor(blockInfo['color']);
        this.setDoubleColor(blockInfo['color2']);
        this.setDir(blockInfo['dir']);
        this.setTag(blockInfo['starTag']);
        const bombTime = Number(blockInfo['bombTime'] || 0);
        this.setBomb(
            scaleCasualBombTime && PlayerManager.getInstance().type === GameType.Stage ? bombTime * 3 : bombTime,
        );
        this.setIce(blockInfo['iceLevel']);
        this.setBlack(blockInfo['blackLevel']);
        this.setNoColor(blockInfo['noColor']);
        this.setPin(blockInfo['pinTag']);
        this.setKey(blockInfo['keyTag']);
        this.setScissors(blockInfo['scissorsTag']);
        this.setFence(blockInfo['fenceTag']);
        this.setLock(blockInfo['lockNum']);
        this.setTangle(blockInfo['tangleColors']);
        this.setMergeId(blockInfo['mergeId']);
        this.setUnionLinks(blockInfo['unionLinks'] || []);
        this.setTangleLevel(blockInfo['tangleLevel'] || 0);
        this.c4StepEnabled = (blockInfo['c4Step'] ?? 0) > 0;
        this.setStepCount(blockInfo['c4Step'] || 0);
        this.lightStateEnabled = (blockInfo['lightState'] ?? 0) > 0;
        this.setLightState(blockInfo['lightState'] || 0);
        this.setPath(blockInfo['path'] || []);
        this.setDoorCoors(blockInfo['doorCoors'] || []);
        this.setDirDoor(blockInfo['dirDoor'] || 0);
        this.setWoodID(blockInfo['woodID'] || 0);
        this.setBreadID(blockInfo['breadID'] || 0);
        this.setBianckTag(blockInfo['bianckTag'] || 0, blockInfo['bianckState'] || 0);
        const clockTime = PlayerManager.getInstance().type === GameType.Stage ? 0 : blockInfo['clockTime'] || 0;
        this.clockTimeEnabled = clockTime > 0;
        this.setClockTime(clockTime);
        this.setSwapColor(blockInfo['swapColor'] || 0);
        this.setShiftColor(blockInfo['shiftColor'] || 0);
        this.setTfColor(blockInfo['tfColor'] || 0);
        this.setTfColor90(blockInfo['tfColor90'] || 0);
        const narrowColor = Number(blockInfo['narrowDoorColor'] ?? 0);
        const narrowState = Number(blockInfo['narrowDoorState'] ?? 0);
        this.info['narrowDoorColor'] = Number.isInteger(narrowColor) && narrowColor >= 1 && narrowColor <= 10
            ? narrowColor : 0;
        this.info['narrowDoorState'] = this.info['narrowDoorColor'] && (narrowState === 1 || narrowState === 2)
            ? narrowState : 0;
        this.info['narrowDir'] = this.info['narrowDoorState'] ? NarrowPlay.resolveDir(this.node.name, blockInfo) : 0;
        const doorGridMode = Number(blockInfo['doorGridMode'] ?? 0);
        this.info.doorGridMode = doorGridMode === 1 || doorGridMode === 2 ? doorGridMode : 0;
        const oppositeGirdData = blockInfo['oppositeGirdData'];
        this.info['oppositeGirdData'] = Array.isArray(oppositeGirdData)
            ? oppositeGirdData.map(value => (Number(value) === 0 ? 0 : 1))
            : [];
        const invertGirdData = blockInfo['invertGirdData'];
        this.info['invertGirdData'] = Array.isArray(invertGirdData)
            ? invertGirdData.map(value => (Number(value) === 0 ? 0 : 1))
            : [];
        this.setGodTag(0);
    }

    async playBomb() {
        SoundManager.Instance.PlaySound(SoundID.bomb);

        const FX_ui_baozha = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_baozha,
            cc.Prefab,
        )) as cc.Prefab;
        const baozha = cc.instantiate(FX_ui_baozha) as cc.Node;
        baozha.parent = this.node;
        baozha.setPosition(cc.v3(0, 0, 0));
        baozha.getComponent(cc.Animation).play('baozha');
        baozha.getComponent(cc.Animation).on(
            'finished',
            () => {
                baozha.removeFromParent();
            },
            this,
        );
        this.node.getChildByName('bomb').active = false;
    }

    public setPath(path: string[]) {
        this.info['path'] = path || [];
        for (const p of this.info['path']) {
            const node = this.getChildByUrl(p);
            if (node) node.active = true;
        }

        if (this.node.name === 'wall18') {
            const ret = this.info['path'][0].split('-');
            if (ret.length === 4) {
                const node = this.getChildByUrl(`${ret[0]}-${ret[1]}-${ret[2]}`);
                if (node) {
                    node.active = true;
                    node.scaleX = -1;
                }
            }

            //
            if (GKIDs.includes(GameManager.getInstance().gameMap['id'])) {
                if ('big2' === ret[1]) {
                    if ('1' === ret[2] && this.getChildByUrl('bk-big2-1/nbk-big2-1')) {
                        this.getChildByUrl('bk-big2-1/nbk-big2-1').active = true;
                    }
                    if ('7' === ret[2] && this.getChildByUrl('bk-big2-7/bk-big2-7/nbk-big2-7')) {
                        this.getChildByUrl('bk-big2-7/bk-big2-7/nbk-big2-7').active = true;
                    }
                }
            }
        }

        if (this.node.name === 'wall1002' && this.info['path'].length > 0) {
            const ret = this.info['path'][0].split('-');
            if (ret.length === 2) {
                const node = this.getChildByUrl(ret[0]);
                if (node) {
                    node.active = true;
                    if (ret[1] === '1') {
                        node.scaleX = -1;
                        const arr = ['bk3', 'bk7'];
                        if (arr.indexOf(node.name) >= 0 && node.getChildByName('yingzi')) {
                            //node.getChildByName("yingzi").setPosition(cc.v2(-0.1,-17));
                        }

                        if (35 === PlayerManager.getInstance().getMapID()) {
                            if ('bk11' === node.name && node.getChildByName('yingzi')) {
                                //node.getChildByName("yingzi").setPosition(cc.v2(1.1,-17));
                            }
                        }
                    }
                }
            }
        }
    }

    public setDoorCoors(d: string[]) {
        this.info['doorCoors'] = d || [];
        if (this.info['doorCoors'].length > 0) {
            this.action.setDoorCoors(Number(this.info['doorCoors'][1]));
        }
    }

    public async changeDoorCoors(curColors: number[]) {
        const enabled = new Set(curColors.map(Number));

        const all: number[] = (this.info['doorCoors'] ?? []).map((v: string) => Number(v));
        if (all.length === 0) return;

        // 启用色（保持原始顺序）
        const enabledList = all.filter(c => enabled.has(c));
        if (enabledList.length === 0) return;

        const current = Number(this.info['color']);

        // current 在原始序列中的位置；找不到就从 -1 开始（等价于从头找）
        let basePos = all.indexOf(current);
        if (basePos < 0) basePos = -1;

        // 从 basePos 往后找第 k 个启用色（k=0 => next, k=1 => preview）
        const pickKthEnabledAfter = (k: number): number => {
            let pos = basePos;
            let found = -1;

            // 最多转两圈兜底，避免异常数据死循环
            for (let step = 0; step < all.length * 2; step++) {
                pos = (pos + 1) % all.length;
                const c = all[pos];
                if (enabled.has(c)) {
                    found++;
                    if (found === k) return c;
                }
            }
            // 极端兜底
            return enabledList[0];
        };

        // 只有一种启用色：直接定色并隐藏
        if (enabledList.length === 1) {
            this.action.playDoorCoors(enabledList[0]);
            await this.delay(0.27);
            this.setColor(enabledList[0]);
            return;
        }

        const nextColor = pickKthEnabledAfter(0);
        const previewColor = pickKthEnabledAfter(1);

        const doorNode = this.node.getChildByName('doorCoorsTag');
        if (doorNode) doorNode.active = true;

        this.action.playDoorCoors(previewColor);

        this.startSleep(0.27);
        // 先写入 info（方便外部逻辑同步读取）
        this.info['color'] = nextColor;

        await this.delay(0.27);

        // 真正落色
        this.setColor(nextColor);
    }

    private ensureTangleColors() {
        if (!this.info['tangleColors']) {
            this.info['tangleColors'] = [];
        }

        // 如果关卡里只填了 tangleNum 没有颜色，就默认全部用本块颜色
        if (this.info['tangleColors'].length === 0 && this.info['tangleNum'] > 0) {
            const baseColor = this.info['color'] || 0;
            this.info['tangleColors'] = [];
            for (let i = 0; i < this.info['tangleNum']; i++) {
                this.info['tangleColors'].push(baseColor);
            }
        } else {
            // 否则就让 tangleNum 跟数组长度保持一致
            this.info['tangleNum'] = this.info['tangleColors'].length;
        }
    }

    public async playFX_fensui() {
        const max = 6;
        this.setNodeNameVisible('item', false, max - 1);
        this.setNodeNameVisible('lock', false, max - 1);
        this.setNodeNameVisible('tangle', false, max - 1);
        this.setNodeNameVisible('bomb', false, max - 1);

        this.setNodeNameVisible('box', true, max - 2);
        this.setNodeNameVisible('key', false, max - 2);
        this.setNodeNameVisible('scissors', false, max - 2);

        this.setNodeNameVisible('star', false, max - 3);
        this.setNodeNameVisible('dirRoot', false, max - 4);
        this.setNodeNameVisible('ice', false, max - 5);
        this.setNodeNameVisible('dirDoor', false, max - 6);
        this.setNodeNameVisible(BlockPropertyName.Yingzi, false, -10);
        this.node.getChildByName('rect').active = false;
        const path = [ArtPath.FX_fensui_1, ArtPath.FX_fensui_2, ArtPath.FX_fensui_3];
        let index: number;
        if (this.node.width >= BLOCK_SIZE * 3) index = 2;
        else if (this.node.width >= BLOCK_SIZE * 2) index = 1;
        else index = 0;

        const FX_ui_fensui_1 = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            path[index],
            cc.Prefab,
        );
        const node = cc.instantiate(FX_ui_fensui_1 as cc.Prefab) as cc.Node;
        const lizi = node.getChildByName('lizi');
        if (lizi.getChildByName('yan')) lizi.getChildByName('yan').active = false;
        const ps = lizi ? lizi.getComponent(cc.ParticleSystem) : null;
        if (ps) {
            ps.spriteFrame = SpriteAtlasManager.getInstance().fangkuaiSpriteAtlas.getSpriteFrame(
                `${this.info['color']}`,
            );
        }
        node.parent = this.node;
        node.setPosition(0, 0, 0);
        node.zIndex = 1000;
        node.rotation = 90;
    }

    public setTangleLevel(level: number) {
        this.info['tangleLevel'] = level || 0;
    }

    public async changeWoodHp(wood: number) {
        if (wood > 0) {
            this.setWoodHp(wood);
            const FX_ui_shuziguang = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_shuziguang,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui_shuziguang as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('num');
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('shanshuzi');
            cc.tween(node).delay(0.5).removeSelf().start();
            return;
        }

        this.node.getChildByName('num').getComponent(cc.Label).string = '0';
        this.node.active = true;

        this.info['woodHp'] = 0;
        await this.delay(0.5);
        SoundManager.Instance.PlaySound(SoundID.muBox);

        if (this.node.getComponent(cc.Sprite)) {
            this.node.getComponent(cc.Sprite).enabled = false;
        }
        this.getChildByUrl('wall').active = false;
        this.node.getChildByName('num').active = false;

        const FX_zhamuxiang = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_zhamuxiang,
            cc.Prefab,
        );
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            child.removeAllChildren();
            const node = cc.instantiate(FX_zhamuxiang as cc.Prefab) as cc.Node;
            child.addChild(node);
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('zhamuxiang');
            node.getComponent(cc.Animation).on(
                'finished',
                () => {
                    this.setWoodHp(0);
                    this.isRemove = true;
                    this.emitUI(UIEventName.SortBlock, {});
                },
                this,
            );
        }
    }

    /** 设置木块血量（仅木块 prefab 用） */
    public setWoodHp(hp: number) {
        this.info['woodHp'] = hp || 0;

        const wood = this.node;
        wood.active = this.info['woodHp'] > 0;

        const numNode = wood.getChildByName('num');
        if (numNode) {
            const label = numNode.getComponent(cc.Label);
            if (label) label.string = `${this.info['woodHp']}`;
        }
    }

    /** 设置挡板状态（barrier 专用） */
    public async setBarrierState(state: number) {
        this.info['barrierState'] = state || 0;
        // barrierState: 0=非挡板, 1=开(阻挡移动), 2=关(不可占据)
        // 展示/隐藏由 prefab 子节点控制
        const openNode = this.node.getChildByName('open');
        const closeNode = this.node.getChildByName('close');
        if (openNode) openNode.active = state === 1;
        if (closeNode) closeNode.active = state === 2;
        this.node.active = state > 0;

        const barrierNodeName = 'barrierState';
        const oldNode = this.node.getChildByName(barrierNodeName);
        if (state <= 0) {
            if (oldNode) oldNode.removeFromParent();
            return;
        }

        const barrierInfo = this.getBarrierInfo(this.node.name);
        if (!barrierInfo) {
            console.error('!barrierInfo ', this.node.name);
            return;
        }

        let barrierNode = oldNode;
        if (!barrierNode) {
            const barrierPrefab = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                barrierInfo.path,
                cc.Prefab,
            )) as cc.Prefab;
            if (Number(this.info['barrierState'] ?? 0) !== state) return;

            barrierNode = cc.instantiate(barrierPrefab) as cc.Node;
            barrierNode.name = barrierNodeName;
            this.node.addChild(barrierNode);
            barrierNode.setPosition(cc.v3(barrierInfo.diffX, barrierInfo.diffY, 0));
        }
        barrierNode.zIndex = 10000;

        const anim = barrierNode.getComponent(cc.Animation);
        if (anim) anim.play(state === 1 ? barrierInfo.open : barrierInfo.close);
    }

    getBarrierInfo(name: string) {
        if ('barrier1' === name) {
            return ArtPath.barrier1;
        } else if ('barrier2' === name) {
            return ArtPath.barrier2;
        } else if ('barrier3' === name) {
            return ArtPath.barrier3;
        } else if ('barrier4' === name) {
            return ArtPath.barrier4;
        } else if ('barrier5' === name) {
            return ArtPath.barrier5;
        } else if ('barrier6' === name) {
            return ArtPath.barrier6;
        } else if ('barrier7' === name) {
            return ArtPath.barrier7;
        } else if ('barrier8' === name) {
            return ArtPath.barrier8;
        } else if ('barrier9' === name) {
            return ArtPath.barrier9;
        } else if ('barrier10' === name) {
            return ArtPath.barrier10;
        } else if ('barrier11' === name) {
            return ArtPath.barrier11;
        } else if ('barrier12' === name) {
            return ArtPath.barrier12;
        }

        return null;
    }

    public async changeBreadHp(hp: number) {
        if (hp > 0) {
            this.setBreadHp(hp);
            const FX_ui_shuziguang = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_shuziguang,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui_shuziguang as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('num');
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('shanshuzi');
            cc.tween(node).delay(0.5).removeSelf().start();
            return;
        }

        this.node.getChildByName('num').getComponent(cc.Label).string = '0';
        this.node.active = true;

        this.info['breadHp'] = 0;
        await this.delay(0.5);
        SoundManager.Instance.PlaySound(SoundID.muBox);

        if (this.node.getComponent(cc.Sprite)) {
            this.node.getComponent(cc.Sprite).enabled = false;
        }
        this.getChildByUrl('wall').active = false;
        this.node.getChildByName('num').active = false;

        const FX_zhabread = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_zhabread,
            cc.Prefab,
        );
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            child.removeAllChildren();
            const node = cc.instantiate(FX_zhabread as cc.Prefab) as cc.Node;
            child.addChild(node);
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('zhaqiakeli');
            node.getComponent(cc.Animation).on(
                'finished',
                () => {
                    this.setBreadHp(0);
                    this.isRemove = true;
                    this.emitUI(UIEventName.SortBlock, {});
                },
                this,
            );
        }
    }

    public setBreadHp(hp: number) {
        this.info['breadHp'] = hp || 0;

        const bread = this.node;
        bread.active = this.info['breadHp'] > 0;

        const numNode = bread.getChildByName('num');
        if (numNode) {
            const label = numNode.getComponent(cc.Label);
            if (label) label.string = `${this.info['breadHp']}`;
        }
    }

    public setId(id: number) {
        this.info['id'] = id || 0;
        if (GameBlock.ID <= id) GameBlock.ID = id + 1;
    }

    public setPos(pos: { x: number; y: number }) {
        this.info['pos'] = pos;
    }

    public async changeBlack(b: number) {
        if (b > 0) {
            this.setBlack(b);
            const FX_ui_shuziguang = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_shuziguang,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui_shuziguang as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('blackNum');
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('shanshuzi');
            cc.tween(node).delay(0.5).removeSelf().start();
            return;
        }

        const FX_zhabingkuai = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_wenhaokuai,
            cc.Prefab,
        );
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            const node = cc.instantiate(FX_zhabingkuai as cc.Prefab) as cc.Node;
            child.addChild(node);
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('wenhaokuai');
        }

        this.setBlack(b);
    }

    public async changeIce(ice: number) {
        if (ice > 0) {
            this.setIce(ice);
            const FX_ui_shuziguang = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_shuziguang,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui_shuziguang as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('ice').getChildByName('num');
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('shanshuzi');
            cc.tween(node).delay(0.5).removeSelf().start();
            return;
        }

        SoundManager.Instance.PlaySound(SoundID.ice);
        const FX_zhabingkuai = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_zhabingkuai,
            cc.Prefab,
        );
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            const node = cc.instantiate(FX_zhabingkuai as cc.Prefab) as cc.Node;
            child.addChild(node);
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('zhabingkuai');
        }

        this.setIce(ice);
    }

    public setIce(ice: number) {
        this.info['iceLevel'] = ice || 0;

        if (this.node.getChildByName('ice')) {
            this.node.getChildByName('ice').active = false;
        }
        if (this.info['iceLevel'] > 0 && this.node.getChildByName('ice')) {
            this.node.getChildByName('ice').active = true;
            this.node.getChildByName('ice').getChildByName('num').getComponent(cc.Label).string =
                this.info['iceLevel'].toString();

            if (this.getChildByUrl('door')) this.getChildByUrl('door').active = false;
            if (this.getChildByUrl('item')) this.getChildByUrl('item').active = false;
        } else {
            if (this.getChildByUrl('item')) this.getChildByUrl('item').active = true;
            if (this.getChildByUrl('door')) this.getChildByUrl('door').active = true;
        }
    }

    public setBlack(b: number) {
        this.info['blackLevel'] = b || 0;

        if (this.node.getChildByName('black')) {
            this.node.getChildByName('black').active = false;
            this.node.getChildByName('blackNum').active = false;
            this.node.getChildByName('black').getChildByName('num').active = false;
        }
        if (this.info['blackLevel'] > 0 && this.node.getChildByName('black')) {
            this.node.getChildByName('black').active = true;
            this.node.getChildByName('blackNum').active = true;
            this.node.getChildByName('black').getChildByName('num').getComponent(cc.Label).string =
                this.info['blackLevel'].toString();
            this.node.getChildByName('blackNum').getComponent(cc.Label).string = this.info['blackLevel'].toString();

            if (this.getChildByUrl('door')) this.getChildByUrl('door').active = false;
            if (this.getChildByUrl('item')) this.getChildByUrl('item').active = false;
        } else {
            if (this.getChildByUrl('item')) this.getChildByUrl('item').active = true;
            if (this.getChildByUrl('door')) this.getChildByUrl('door').active = true;
        }
    }

    /** 设置无颜色 */
    public setNoColor(noColor: number) {
        this.info['noColor'] = noColor || 0;
        const NoColorRoot = 'NoColorRoot';
        let root = this.node.getChildByName(NoColorRoot);
        if (!root) {
            root = new cc.Node(NoColorRoot);
            this.node.addChild(root);
            root.setPosition(0, 0, 0);
        }
        root.removeAllChildren();
        if (this.info['noColor'] > 0) {
            ResManager.getInstance()
                .IE_GetAsset(
                    BundleName.BundleMain,
                    `${SpriteAtlasManager.getInstance().getPath()}Block/noColor`,
                    cc.Prefab,
                )
                .then(asset => {
                    const lineNode = cc.instantiate(asset as cc.Prefab) as cc.Node;
                    root.addChild(lineNode);
                    lineNode.setPosition(0, 0, 0);
                })
                .catch(err => {
                    console.warn('[Block.setNoColor] load line prefab failed', err);
                });
        }
    }

    public changePin(pinTag: number) {
        if (pinTag > 0) return;
        this.info['pinTag'] = pinTag || 0;
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            child.children[0].getChildByName('pin').active = false;
            child.children[0].getChildByName('luosi').active = true;
            child.children[0].getComponent(cc.Animation).play('luosi');
        }
    }

    /** 设置钉子标签 */
    public setPin(pinTag: number) {
        this.info['pinTag'] = pinTag || 0;

        if (this.info['pinTag'] > 0) {
            ResManager.getInstance()
                .IE_GetAsset(BundleName.BundleMain, ArtPath.FX_luosi, cc.Prefab)
                .then(asset => {
                    const rect = this.node.getChildByName('rect');
                    for (const child of rect.children) {
                        const lineNode = cc.instantiate(asset as cc.Prefab) as cc.Node;
                        child.addChild(lineNode);
                        lineNode.setPosition(0, 0, 0);
                    }
                })
                .catch(err => {
                    console.warn('[Block.setPin] load line prefab failed', err);
                });
        } else {
            const rect = this.node.getChildByName('rect');
            if (!rect) return;
            for (const child of rect.children) {
                child.removeAllChildren();
            }
        }
    }

    public async changeLock(lock: number) {
        this.info['lockNum'] = lock || 0;

        await this.delay(0.5);
        if (lock > 0) {
            this.node
                .getChildByName('lock')
                .getChildByName('suolian-1')
                .getChildByName('num')
                .getComponent(cc.Label).string = this.info['lockNum'].toString();
        }

        const FX_ui_yaoshi = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_ui_yaoshi,
            cc.Prefab,
        );
        const node2 = cc.instantiate(FX_ui_yaoshi as cc.Prefab) as cc.Node;
        this.node.getChildByName('lock').addChild(node2);
        node2.setPosition(0, 0, 0);
        node2.getComponent(cc.Animation).play('yaoshi');
        node2.zIndex = 9999;
        await this.delay(0.7);
        SoundManager.Instance.PlaySound(SoundID.key);
        await this.delay(0.3);

        node2.removeFromParent();
        if (lock > 0) {
            const FX_ui_shuziguang = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_shuziguang,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui_shuziguang as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('lock').getChildByName('suolian-1').getChildByName('num');
            node.setPosition(0, 0, 0);
            node.getComponent(cc.Animation).play('shanshuzi');
            cc.tween(node).delay(0.5).removeSelf().start();
            return;
        }
        SoundManager.Instance.PlaySound(SoundID.unLock);
        const FX_zhasuolian = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_zhasuolian,
            cc.Prefab,
        );
        const rect = this.node.getChildByName('rect');
        for (const child of rect.children) {
            const node = cc.instantiate(FX_zhasuolian as cc.Prefab) as cc.Node;
            child.addChild(node);
            node.setPosition(0, 0, 0);
            node.scale = 1.1;
            node.getComponent(cc.Animation).play('zhasuolian');
        }

        this.setLock(lock);
    }

    /** 设置木头id */
    public setWoodID(woodID: number) {
        this.info['woodID'] = woodID || 0;
    }
    public setBreadID(breadID: number) {
        this.info['breadID'] = breadID || 0;
    }

    public async changeDirDoor(dirDoor: number) {
        let index = 0;
        if (this.node.name === 'door1' || this.node.name === 'door7') {
            index = 0;
        } else if (this.node.name === 'door2' || this.node.name === 'door8') {
            index = 1;
        } else if (this.node.name === 'door3' || this.node.name === 'door9') {
            index = 2;
        } else if (this.node.name === 'door4' || this.node.name === 'door10') {
            index = 4;
        } else if (this.node.name === 'door5' || this.node.name === 'door11') {
            index = 5;
        } else if (this.node.name === 'door6' || this.node.name === 'door12') {
            index = 3;
        }

        let scaleX = 1;
        let scaleY = 1;
        if (this.node.name === 'door1' || this.node.name === 'door2' || this.node.name === 'door3') {
            scaleX = this.info['dirDoor'] === 2 ? 1 : -1;
        }
        if (this.node.name === 'door7' || this.node.name === 'door8' || this.node.name === 'door9') {
            scaleX = this.info['dirDoor'] === 1 ? 1 : -1;
        }
        if (this.node.name === 'door4' || this.node.name === 'door5' || this.node.name === 'door6') {
            scaleY = this.info['dirDoor'] === 2 ? 1 : -1;
        }
        if (this.node.name === 'door10' || this.node.name === 'door11' || this.node.name === 'door12') {
            scaleY = this.info['dirDoor'] === 1 ? 1 : -1;
        }

        this.info['dirDoor'] = dirDoor;
        const path = [
            ArtPath.FX_chukousaoguang1,
            ArtPath.FX_chukousaoguang2,
            ArtPath.FX_chukousaoguang3,
            ArtPath.FX_chukousaoguangshu1,
            ArtPath.FX_chukousaoguangshu2,
            ArtPath.FX_chukousaoguangshu3,
        ];

        const FX_chukousaoguang = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            path[index],
            cc.Prefab,
        );
        const nodeFX_chukousaoguang = cc.instantiate(FX_chukousaoguang as cc.Prefab) as cc.Node;
        this.node.addChild(nodeFX_chukousaoguang);
        util.Log('dirDoor=', this.info['dirDoor']);
        nodeFX_chukousaoguang.setScale(cc.v2(scaleX, scaleY));
        nodeFX_chukousaoguang.zIndex = 99;

        if (index < 3) {
            nodeFX_chukousaoguang.getComponent(cc.Animation).play('chukouguang');
            if (this.node.name === 'door1' || this.node.name === 'door2' || this.node.name === 'door3') {
                nodeFX_chukousaoguang.setPosition(0, -20, 0);
            } else {
                nodeFX_chukousaoguang.setPosition(0, 25, 0);
            }
        } else if (index >= 3) {
            nodeFX_chukousaoguang.getComponent(cc.Animation).play('chukouguangshu');
            if (this.node.name === 'door4' || this.node.name === 'door5' || this.node.name === 'door6') {
                nodeFX_chukousaoguang.setPosition(25, 0, 0);
            } else {
                nodeFX_chukousaoguang.setPosition(-25, 10, 0);
            }
        }

        await this.delay(0.25);

        this.setDirDoor(dirDoor);
    }

    public async playJumpDoorDirAnim(dirDoor: number) {
        let index = 0;
        if (this.node.name === 'door1' || this.node.name === 'door7') index = 0;
        else if (this.node.name === 'door2' || this.node.name === 'door8') index = 1;
        else if (this.node.name === 'door3' || this.node.name === 'door9') index = 2;
        else if (this.node.name === 'door4' || this.node.name === 'door10') index = 4;
        else if (this.node.name === 'door5' || this.node.name === 'door11') index = 5;
        else if (this.node.name === 'door6' || this.node.name === 'door12') index = 3;

        let scaleX = 1;
        let scaleY = 1;
        if (this.node.name === 'door1' || this.node.name === 'door2' || this.node.name === 'door3') {
            scaleX = dirDoor === 2 ? 1 : -1;
        }
        if (this.node.name === 'door7' || this.node.name === 'door8' || this.node.name === 'door9') {
            scaleX = dirDoor === 1 ? 1 : -1;
        }
        if (this.node.name === 'door4' || this.node.name === 'door5' || this.node.name === 'door6') {
            scaleY = dirDoor === 2 ? 1 : -1;
        }
        if (this.node.name === 'door10' || this.node.name === 'door11' || this.node.name === 'door12') {
            scaleY = dirDoor === 1 ? 1 : -1;
        }

        const path = [
            ArtPath.FX_chukousaoguang1,
            ArtPath.FX_chukousaoguang2,
            ArtPath.FX_chukousaoguang3,
            ArtPath.FX_chukousaoguangshu1,
            ArtPath.FX_chukousaoguangshu2,
            ArtPath.FX_chukousaoguangshu3,
        ];
        const prefab = await ResManager.getInstance().IE_GetAsset(BundleName.BundleMain, path[index], cc.Prefab);
        const effect = cc.instantiate(prefab as cc.Prefab) as cc.Node;
        this.node.addChild(effect);
        effect.setScale(cc.v2(scaleX, scaleY));
        effect.zIndex = 99;

        if (index < 3) {
            effect.getComponent(cc.Animation).play('chukouguang');
            effect.setPosition(
                0,
                this.node.name === 'door1' || this.node.name === 'door2' || this.node.name === 'door3' ? -20 : 25,
                0,
            );
        } else {
            effect.getComponent(cc.Animation).play('chukouguangshu');
            effect.setPosition(
                this.node.name === 'door4' || this.node.name === 'door5' || this.node.name === 'door6' ? 25 : -25,
                this.node.name === 'door4' || this.node.name === 'door5' || this.node.name === 'door6' ? 0 : 10,
                0,
            );
        }

        await this.delay(0.25);
    }

    public async setGodTag(tag: number) {
        this.info['godTag'] = tag || 0;
        if (this.info['godTag'] > 0) {
            const FX_caikuai = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_caikuai,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_caikuai as cc.Prefab) as cc.Node;
            this.getChildByUrl('item').addChild(node);
            node.setPosition(cc.v2(0, 0));
            if ('box1' === this.node.name || 'box2' === this.node.name) {
                node.setPosition(cc.v2(0, -3));
            }
            const sprite = this.getChildByUrl('item/11').getComponent(cc.Sprite);
            this.getChildByUrl('item/11').active = true;
            node.getChildByName('zhezhao').getComponent(cc.Mask).spriteFrame = sprite.spriteFrame;
            node.getChildByName('zhezhao').width = sprite.node.width;
            node.getChildByName('zhezhao').height = sprite.node.height;
            node.getComponent(cc.Animation).play('caihong');
            this.getChildByUrl('box').active = false;
            this.getChildByUrl('clock').active = false;
            this.getChildByUrl('item').active = true;
        }
    }

    public changeBianckState() {
        this.bianckState = !this.bianckState;
        this.action.playBianckAction(this.bianckState, this.info['bianckTag']);
    }

    public setBianckTag(tag: number, state: number) {
        this.info['bianckTag'] = tag || 0;
        this.info['bianckState'] = state || 0;

        if (this.info['bianckTag'] > 0) {
            this.bianckState = state === 1;
            this.action.initBianckNormal(this.info['bianckTag'], this.node, state);
        }
    }

    public setDirDoor(dirDoor: number) {
        this.info['dirDoor'] = dirDoor || 0;
        const dirDoorNode = this.node.getChildByName('dirDoor');
        if (!dirDoorNode) return;

        dirDoorNode.active = this.info['dirDoor'] > 0;
        dirDoorNode.getChildByName('1').active = dirDoor === 1;
        dirDoorNode.getChildByName('2').active = dirDoor === 2;

        this.getChildByUrl('dir').active = dirDoor <= 0;
    }

    public setLock(lock: number) {
        this.info['lockNum'] = lock || 0;

        if (this.node.getChildByName('lock')) {
            this.node.getChildByName('lock').active = false;
        }
        if (this.info['lockNum'] > 0 && this.node.getChildByName('lock')) {
            this.node.getChildByName('lock').active = true;
            this.node
                .getChildByName('lock')
                .getChildByName('suolian-1')
                .getChildByName('num')
                .getComponent(cc.Label).string = this.info['lockNum'].toString();
        }
    }

    /** 兼容老接口：既可以传数量，也可以直接传颜色数组 */
    public setTangle(tangle: number[]) {
        this.info['tangleColors'] = (tangle || []).filter(c => c > 0);
        this.info['tangleNum'] = this.info['tangleColors'].length;
        if (this.info['tangleColors'].length > 0) {
            this.getChildByUrl('tangle/num').getComponent(cc.Label).string = this.info['tangleNum'].toString();
            this.getChildByUrl('tangle').active = true;
            this.showTangle();
        }
    }

    public showTangle() {
        this.ensureTangleVisualCapacity(this.info['tangleColors'].length);
        this.tangleShow = [];
        for (const t of this.tangleNodes) {
            t.active = false;
        }

        if (this.info['tangleColors'].length > this.tangleNodes.length) {
            this.getChildByUrl('tangle').active = false;
            console.error('关卡绳子异常 ', this.info['id'], this.info['tangleColors'].length > this.tangleNodes.length);
            return;
        }

        for (let i = 0; i < this.info['tangleColors'].length; i++) {
            const t = this.tangleNodes[i];
            const c = this.info['tangleColors'][i];

            for (let i = 1; i < 11; i++) {
                t.getChildByName(`${i}`).active = i === c;
            }

            t.active = true;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (t as any).__tangleColor = c; // ★剪线按颜色精确匹配
            this.tangleShow.push(t);
        }
    }

    private ensureTangleVisualCapacity(count: number) {
        const groups = [this.getChildByUrl('tangle/v'), this.getChildByUrl('tangle/h')].filter(
            node => node && node.children.length > 0,
        );
        const resized = new Set<cc.Node>();
        while (this.tangleNodes.length < count && groups.length > 0) {
            const group = groups.reduce((a, b) => (a.children.length <= b.children.length ? a : b));
            const line = cc.instantiate(group.children[0]);
            line.name = `extra${this.tangleNodes.length + 1}`;
            line.active = false;
            group.addChild(line);
            this.tangleNodes.push(line);
            resized.add(group);
        }
        // Keep existing layouts untouched unless another line is required.
        for (const group of resized) {
            const horizontal = group.name === 'h';
            const span = (horizontal ? group.height : group.width) * 0.55;
            group.children.forEach((line, index) => {
                const offset = ((index + 1) / (group.children.length + 1) - 0.5) * span;
                line.setPosition(horizontal ? line.x : offset, horizontal ? offset : line.y);
            });
        }
    }

    /**
     * 剪掉一根缠线：
     *  - color 有值：只剪掉第一根对应颜色的线
     *  - color 省略：退化为普通减一（尾部 pop）
     *  - 返回：是否真的剪掉了一根线
     */
    public cutTangleLine(color?: number): boolean {
        this.ensureTangleColors();
        const before = this.info['tangleColors'].length;

        if (before === 0) return false;

        let removedColor: number | undefined;

        if (!color || color <= 0) {
            removedColor = this.info['tangleColors'].pop();
        } else {
            const idx = this.info['tangleColors'].indexOf(color);
            if (idx === -1) return false;
            removedColor = this.info['tangleColors'][idx];
            this.info['tangleColors'].splice(idx, 1);
        }

        const changed = this.info['tangleColors'].length !== before;
        if (!changed) return false;

        this.info['tangleNum'] = this.info['tangleColors'].length;

        for (const child of this.tangleShow) {
            if (this.cutNode.indexOf(child) !== -1) continue;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const c = (child as any).__tangleColor as number | undefined;

            if (c === removedColor && removedColor) {
                this.playFX_luobodao(child, removedColor);
                break;
            }
        }

        return true;
    }

    playFX_luobodao(child: cc.Node, removedColor: number) {
        this.cutNode.push(child);

        this.action.playFX_luobodao(child, removedColor, this.info['tangleNum']);
    }

    public setBomb(bomb: number) {
        bomb = bomb || 0;
        this.info['bombTime'] = bomb;

        if (this.node.getChildByName('bomb')) {
            this.node.getChildByName('bomb').active = false;
        }
        this.action.playBomb(bomb);
    }

    public hasStepCount(): boolean {
        return this.c4StepEnabled;
    }

    public async setStepCount(c4Step: number) {
        if (!this.node.name.startsWith('box')) return;

        this.info['c4Step'] = c4Step || 0;
        if (this.info['c4Step'] > 0) {
            this.c4StepEnabled = true;
            quietLog(this.node.name);
            this.node.getChildByName('zhaoyao').removeAllChildren();
            const FX_ui = await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                `${SpriteAtlasManager.getInstance().getPath()}Block/zhayao`,
                cc.Prefab,
            );
            const node = cc.instantiate(FX_ui as cc.Prefab) as cc.Node;
            node.parent = this.node.getChildByName('zhaoyao');
            node.setPosition(0, 0, 0);

            const num = node.getChildByName('num');
            num.getComponent(cc.Label).string = `${c4Step}`;
        } else if (this.node.getChildByName('zhaoyao')) {
            this.c4StepEnabled = false;
            this.node.getChildByName('zhaoyao').removeAllChildren();
        }
    }

    public async changeStepCount(c4Step: number) {
        if (!this.node.name.startsWith('box')) return;
        this.info['c4Step'] = c4Step || 0;

        const num = this.node.getChildByName('zhaoyao').getChildByName('zhayao').getChildByName('num');
        num.getComponent(cc.Label).string = `${c4Step}`;
        if (c4Step <= 0) {
            SoundManager.Instance.PlaySound(SoundID.bomb);

            const FX_ui_baozha = (await ResManager.getInstance().IE_GetAsset(
                BundleName.BundleMain,
                ArtPath.FX_ui_baozha,
                cc.Prefab,
            )) as cc.Prefab;
            const baozha = cc.instantiate(FX_ui_baozha) as cc.Node;
            baozha.parent = this.node;
            baozha.setPosition(cc.v3(0, 0, 0));
            baozha.getComponent(cc.Animation).play('baozha');
            baozha.getComponent(cc.Animation).on(
                'finished',
                () => {
                    baozha.removeFromParent();
                },
                this,
            );
        }
    }

    public hasLightState(): boolean {
        return this.lightStateEnabled;
    }

    private syncLightStateNode(lightNode: cc.Node, lightState: number) {
        const openNode = lightNode.getChildByName('dengpao_01');
        const closeNode = lightNode.getChildByName('dengpao_02');

        openNode.active = lightState === 1;
        closeNode.active = lightState === 2;
    }

    public async setLightState(lightState: number) {
        if (!this.node.name.startsWith('box')) return;
        this.info['lightState'] = lightState || 0;

        if (this.info['lightState'] <= 0) return;

        const lightRoot = this.node.getChildByName('light');

        const FX_ui = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/light`,
            cc.Prefab,
        );

        const node = cc.instantiate(FX_ui as cc.Prefab) as cc.Node;
        lightRoot.addChild(node);
        node.setPosition(0, 0, 0);

        this.syncLightStateNode(node, this.info['lightState']);
    }

    public changeLightState(lightState: number) {
        this.info['lightState'] = lightState || 0;
        this.syncLightStateNode(this.node.getChildByName('light').getChildByName('light'), this.info['lightState']);
    }

    public canEliminateByLightState(): boolean {
        return Number(this.info['lightState'] ?? 0) !== 2;
    }

    public hasClockTime(): boolean {
        return this.clockTimeEnabled;
    }

    public async setClockTime(clockTime: number) {
        this.info['clockTime'] = clockTime || 0;

        if (this.info['clockTime'] <= 0) {
            this.clockTimeEnabled = false;
            return;
        }

        this.clockTimeEnabled = true;
        const FX_ui = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}Block/clock`,
            cc.Prefab,
        );

        const clockRoot = this.node.getChildByName('clock');
        const clockNode = cc.instantiate(FX_ui as cc.Prefab) as cc.Node;
        clockRoot.addChild(clockNode);
        clockNode.setPosition(0, 0, 0);
        const numNode = clockNode.getChildByName('num');
        numNode.getComponent(cc.Label).string = `+${clockTime}`;
    }

    public setTag(tag: number) {
        this.info['starTag'] = tag || 0;
        if (this.node.getChildByName('star')) {
            this.node.getChildByName('star').active = this.info['starTag'] > 0;
        }
    }

    public setKey(tag: number) {
        this.info['keyTag'] = tag || 0;
        if (this.node.getChildByName('key')) {
            this.node.getChildByName('key').active = this.info['keyTag'] > 0;
        }
    }

    public setScissors(tag: number) {
        this.info['scissorsTag'] = tag || 0;
        if (this.node.getChildByName('scissors')) {
            this.node.getChildByName('scissors').active = this.info['scissorsTag'] > 0;
            for (let i = 1; i < 11 && this.info['scissorsTag'] > 0; i++) {
                this.node.getChildByName('scissors').getChildByName(`${i}`).active = this.info['scissorsTag'] === i;
            }
        }
    }

    public async shake() {
        if (this.isShake) return;

        this.isShake = true;
        cc.tween(this.node)
            .to(0.1, { scale: 1.06 })
            .to(0.1, { scale: 1 })
            .to(0.1, { scale: 1.03 })
            .to(0.1, { scale: 1 })
            .call(() => {
                this.isShake = false;
            })
            .start();
    }

    public changeFenceState() {
        this.fenceState = !this.fenceState;
        this.action.playFenceAction(this.fenceState);
    }

    public async setFence(tag: number) {
        this.info['fenceTag'] = tag || 0;

        if (this.node.getChildByName('fence')) {
            this.node.getChildByName('fence').active = this.info['fenceTag'] > 0;
            this.fenceState = this.info['fenceTag'] === 1;

            if (this.info['fenceTag'] <= 0) return;

            const closeNode = this.node.getChildByName('fence').getChildByName('close');
            const openNode = this.node.getChildByName('fence').getChildByName('open');
            openNode.active = true;
            closeNode.active = false;
            openNode.getComponent(cc.Sprite).enabled = false;

            openNode.removeAllChildren();

            if ('door1' === this.node.name || 'door7' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji1_heng,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji1_h' : 'zhaji1_h-open');
            } else if ('door2' === this.node.name || 'door8' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji2_heng,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji2_h' : 'zhaji2_h-open');
            } else if ('door3' === this.node.name || 'door9' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji3_heng,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji3_h' : 'zhaji3_h-open');
            } else if ('door4' === this.node.name || 'door10' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji2_shu,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji2_shu' : 'zhaji2_shu-open');
            } else if ('door5' === this.node.name || 'door11' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji3_shu,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji3_shu' : 'zhaji3_shu-open');
            } else if ('door6' === this.node.name || 'door12' === this.node.name) {
                const FX = await ResManager.getInstance().IE_GetAsset(
                    BundleName.BundleMain,
                    ArtPath.FX_zhaji1_shu,
                    cc.Prefab,
                );
                const node = cc.instantiate(FX as cc.Prefab) as cc.Node;
                openNode.addChild(node);
                node.setPosition(0, 0, 0);
                node.getComponent(cc.Animation).play(!this.fenceState ? 'zhaji1_shu' : 'zhaji1_shu-open');
            }
        }
    }

    public setMergeId(id: number) {
        this.info['mergeId'] = id || 0;
    }

    public get mergeId() {
        return this.info['mergeId'];
    }

    public setUnionLinks(linkIds: number[]) {
        const ids = Array.isArray(linkIds)
            ? Array.from(new Set(linkIds.map(id => Math.max(0, Math.floor(id || 0))).filter(id => id > 0)))
            : [];
        this.info['unionLinks'] = ids;
    }

    public get unionLinks() {
        return (this.info['unionLinks'] || []) as number[];
    }

    public async setDoubleColor(c: number) {
        if (c <= 0 || !c) {
            this.info['color2'] = 0;
            return;
        }
        if ('pass' === this.node.name) {
            this.info['color2'] = 0;
            return;
        }

        const isDoor = this.node.name.indexOf('door') > -1;
        const idWall = this.node.name.indexOf('wall') > -1;
        if (isDoor || idWall) {
            this.info['color2'] = 0;
            console.warn('double color not support door or wall', this.node.name, this.info['id']);
            return;
        }

        this.info['color2'] = c;

        const box = this.node.getChildByName('box');
        if (!box) {
            this.info['color2'] = 0;
            console.warn('box not found', this.node.name, this.info['id']);
            return;
        }

        box.removeAllChildren();

        const dBox = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            `${SpriteAtlasManager.getInstance().getPath()}miniBox/${this.node.name}`,
            cc.Prefab,
        )) as cc.Prefab;
        const dBoxNode = cc.instantiate(dBox);
        box.addChild(dBoxNode);
        dBoxNode.setPosition(0, 0);
        dBoxNode.addComponent(GameBlock);
        const item = dBoxNode.getChildByName('item');
        if (item) {
            for (let i = 1; i < 11; i++) {
                item.getChildByName(`${i}`).active = i === c;
            }
        }

        const box2 = dBoxNode.getChildByName('box2');
        if (box2) box2.active = false;
        const box1 = dBoxNode.getChildByName('box1');
        if (box1) box1.active = false;
    }

    public setSwapColor(c: number) {
        if (c <= 0 || !c) {
            this.info['swapColor'] = 0;
            return;
        }
        if ('pass' === this.node.name) {
            this.info['swapColor'] = 0;
            return;
        }

        const isBox = this.node.name.indexOf('box') > -1;
        const idWall = this.node.name.indexOf('wall') > -1;
        if (isBox || idWall) {
            this.info['swapColor'] = 0;
            console.warn('double color not support door or wall', this.node.name, this.info['id']);
            return;
        }

        this.getChildByUrl('swap').active = true;
        this.info['swapColor'] = c;
        for (let i = 1; i < 11; i++) {
            this.getChildByUrl(`swap/${i}`).active = c === i;
        }
    }

    public async setShiftColor(c: number) {
        if (c <= 0 || !c) {
            this.info['shiftColor'] = 0;
            return;
        }
        const isBox = this.node.name.indexOf('box') > -1;
        if (!isBox) {
            this.info['shiftColor'] = 0;
            return;
        }
        this.info['shiftColor'] = c;

        const box = this.node.getChildByName('box');
        if (!box) {
            this.info['shiftColor'] = 0;
            console.warn('box not found', this.node.name, this.info['id']);
            return;
        }

        box.removeAllChildren();

        const dBox = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_biansejimu,
            cc.Prefab,
        )) as cc.Prefab;
        const dBoxNode = cc.instantiate(dBox);
        box.addChild(dBoxNode);
        box.setScale(BloackScale);

        const aNode = dBoxNode.getChildByName('a');
        const bNode = aNode.getChildByName('b');
        const a = dBoxNode.getChildByName(`${this.node.name}_a`);
        const b = dBoxNode.getChildByName(`${this.node.name}_b`);
        if (!a || !b) {
            console.warn('setShiftColor not found', `${this.node.name}_a`);
            return;
        }

        this.getChildByUrl('item').active = false;
        this.node.getChildByName('select').setPosition(cc.v2(0, 10));

        aNode.getComponent(cc.Mask).spriteFrame = a.getComponent(cc.Sprite).spriteFrame;
        aNode.width = a.width;
        aNode.height = a.height;

        bNode.getComponent(cc.Sprite).spriteFrame = b.getComponent(cc.Sprite).spriteFrame;
        bNode.color = this.getBlockColor(c);

        const item1 = this.getChildByUrl(`item/${this.info['color']}`);
        const item2 = this.getChildByUrl(`item/${c}`);

        dBoxNode.getChildByName('jimu1').getComponent(cc.Sprite).spriteFrame = item1.getComponent(
            cc.Sprite,
        ).spriteFrame;
        dBoxNode.getChildByName('jimu2').getComponent(cc.Sprite).spriteFrame = item2.getComponent(
            cc.Sprite,
        ).spriteFrame;

        dBoxNode.getComponent(cc.Animation).play('bianse');
    }

    getBlockColor(c: number) {
        switch (c) {
            case 1:
                return new cc.Color(0xd3, 0x21, 0x13, 255); //#d32113
            case 2:
                return new cc.Color(0xff, 0x91, 0x00, 255); //#ff9100
            case 3:
                return new cc.Color(0xff, 0xcc, 0x00, 255); //#ffcc00
            case 4:
                return new cc.Color(0x19, 0x5c, 0x15, 255); //#195c15
            case 5:
                return new cc.Color(0x68, 0xbf, 0x3c, 255); //#68bf3c
            case 6:
                return new cc.Color(0x6b, 0xea, 0xea, 255); //#6beaea
            case 7:
                return new cc.Color(0xa8, 0x69, 0x49, 255); //#A86949
            case 8:
                return new cc.Color(0x2d, 0x5b, 0xc5, 255); //#2d5bc5
            case 9:
                return new cc.Color(0x9c, 0x4f, 0xcf, 255); //#9c4fcf
            case 10:
                return new cc.Color(0xf1, 0x76, 0xff, 255); //#f176ff
            case 11:
                return new cc.Color(0x90, 0x90, 0x90, 255); //#909090
            default:
                return new cc.Color(0x90, 0x90, 0x90, 255); //#909090
        }
    }

    public hasShiftColor(): boolean {
        return Number(this.info['shiftColor'] ?? 0) > 0;
    }

    public changeShiftColor(c: number) {
        this.info['shiftColor'] = c;
        this.setShiftColor(c);
    }

    public shiftColorOnce() {
        const nextColor = Number(this.info['shiftColor'] ?? 0);
        if (nextColor <= 0) return;

        const curColor = Number(this.info['color'] ?? 0);
        this.changeColor(nextColor);
        this.changeShiftColor(curColor);
    }

    public async setTfColor(c: number) {
        const tagName = 'tfColor';
        const oldNode = this.node.getChildByName(tagName);
        if (oldNode) oldNode.removeFromParent();

        if (c <= 0 || !c) {
            this.info['tfColor'] = 0;
            return;
        }

        const isBox = this.node.name.indexOf('box') > -1;
        if (!isBox) {
            this.info['tfColor'] = 0;
            return;
        }

        this.info['tfColor'] = c;

        const tfPrefab = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            'TF',
            cc.Prefab,
        )) as cc.Prefab;
        if (Number(this.info['tfColor'] ?? 0) !== c) return;

        const tfNode = cc.instantiate(tfPrefab) as cc.Node;
        tfNode.name = tagName;
        this.node.addChild(tfNode);
        tfNode.setPosition(this.getChildByUrl('point').position);
        tfNode.zIndex = 20;

        for (let i = 1; i < 12; i++) {
            const colorNode = tfNode.getChildByName(`${i}`);
            if (colorNode) colorNode.active = i === c;
        }
    }

    public async setTfColor90(c: number) {
        const tagName = 'tfColor90';
        const oldNode = this.node.getChildByName(tagName);
        if (oldNode) oldNode.removeFromParent();

        if (c <= 0 || !c) {
            this.info['tfColor90'] = 0;
            return;
        }

        const isBox = this.node.name.indexOf('box') > -1;
        if (!isBox) {
            this.info['tfColor90'] = 0;
            return;
        }

        this.info['tfColor90'] = c;

        const tfPrefab = (await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            'TF',
            cc.Prefab,
        )) as cc.Prefab;
        if (Number(this.info['tfColor90'] ?? 0) !== c) return;

        const tfNode = cc.instantiate(tfPrefab) as cc.Node;
        tfNode.name = tagName;
        this.node.addChild(tfNode);
        tfNode.setPosition(this.getChildByUrl('point').position);
        tfNode.angle = 90;
        tfNode.zIndex = 20;

        for (let i = 1; i < 12; i++) {
            const colorNode = tfNode.getChildByName(`${i}`);
            if (colorNode) colorNode.active = i === c;
        }
    }

    public changeTfColor(c: number) {
        this.info['tfColor'] = c;
        this.setTfColor(c);
    }

    public changeTfColor90(c: number) {
        this.info['tfColor90'] = c;
        this.setTfColor90(c);
    }

    public tfColorOnce() {
        const nextColor = Number(this.info['tfColor'] ?? 0);
        if (nextColor <= 0) return;

        const curColor = Number(this.info['color'] ?? 0);
        this.changeColor(nextColor);
        this.changeTfColor(curColor);
    }

    public tfColor90Once() {
        const nextColor = Number(this.info['tfColor90'] ?? 0);
        if (nextColor <= 0) return;

        const curColor = Number(this.info['color'] ?? 0);
        this.changeColor(nextColor);
        this.changeTfColor90(curColor);
    }

    public changeColor(c: number) {
        const isWall = this.node.name.indexOf('wall') > -1;
        if (isWall) {
            this.node.getComponent(cc.Sprite).enabled = false;
            return;
        }

        const item = this.node.getChildByName('item');
        if (item) {
            for (let i = 1; i < 12; i++) {
                item.getChildByName(`${i}`).active = i === c;
            }
        }

        this.info['color'] = c;
    }

    public setChannel(c: number) {
        this.info['channelTag'] = c || 0;
    }

    public setColor(c: number) {
        const isWall = this.node.name.indexOf('wall') > -1;
        if (isWall && this.node.getComponent(cc.Sprite)) {
            this.node.getComponent(cc.Sprite).enabled = false;
            return;
        }

        const item = this.node.getChildByName('item');
        if (item) {
            for (let i = 1; i < 12; i++) {
                item.getChildByName(`${i}`).active = i === c;
            }
        }

        const box2 = this.node.getChildByName('box2');
        if (box2) box2.active = false;
        const box1 = this.node.getChildByName('box1');
        if (box1) box1.active = false;

        const door = this.node.getChildByName('door');
        if (door) {
            this.node.getComponent(cc.Sprite).enabled = false;
            for (let i = 1; i < 11; i++) {
                door.getChildByName(`${i}`).active = i === c;
            }
            for (let i = 1; i < 12; i++) {
                this.node.getChildByName('dir').getChildByName(`${i}`).active = i === c;
            }

            const inDoor = this.node.getChildByName('indoor');
            inDoor.active = false;
            for (let i = 1; i < 11; i++) {
                inDoor.getChildByName(`${i}`).active = i === c;
            }
            for (let i = 1; i < 12; i++) {
                inDoor.getChildByName('dir').getChildByName(`${i}`).active = i === c;
            }
        }

        if (this.info['channelTag'] > 0) {
            for (let i = 1; i < 11; i++) {
                this.node.getChildByName(`${i}`).active = i === c;
            }
        }

        this.info['color'] = c;
        this.narrow?.refresh();
        this.info['color2'] = 0;

        const box = this.node.getChildByName('box');
        if (box) box.removeAllChildren();
    }

    public setDir(dir: number) {
        const dirRoot = this.node.getChildByName('dirRoot');
        if (!dirRoot) return;
        dirRoot.setPosition(cc.v2(0, 5));
        dirRoot.active = dir > 0;
        dirRoot.getChildByName('leftRight').active = dir === 1;
        dirRoot.getChildByName('upBottom').active = dir === 2;

        this.info['dir'] = dir || 0;
    }

    public isFence() {
        return this.info['fenceTag'] > 0 && this.fenceState;
    }

    public setSelect(selected: boolean) {
        if (this.node.getChildByName('select11') && (this.info['color'] === 11 || this.info['blackLevel'] > 0)) {
            this.node.getChildByName('select11').active = selected;
        }

        if (this.node.getChildByName('select')) {
            this.node.getChildByName('select').active = selected;
        }
    }

    setNodeNameVisible(path: string, visible: boolean, index: number) {
        if (this.node.getChildByName(path)) {
            this.node.getChildByName(path).active = visible;
            this.node.getChildByName(path).zIndex = index;
        }
    }

    initData() {
        this.node.setScale(1, 1, 1);
        this.setSelect(false);
        if (this.node.getChildByName(BlockPropertyName.Yingzi)) {
            this.node.getChildByName(BlockPropertyName.Yingzi).scale = BloackScale;
            this.node.getChildByName(BlockPropertyName.Yingzi).setPosition(cc.v2(0, -10));
        }
        if (this.node.getChildByName('item')) {
            this.node.getChildByName('item').scale = BloackScale;
            this.node.getChildByName('item').setPosition(cc.v2(0, 5));
        }
        if (this.node.getChildByName('scissors')) this.node.getChildByName('scissors').scale = BloackScale;
        if (this.node.getChildByName('dirRoot')) this.node.getChildByName('dirRoot').scale = BloackScale;
        if (this.node.name.startsWith('wood')) this.node.getChildByName('wall').scale = BloackScale;
        if (this.node.name.startsWith('bread')) this.node.getChildByName('wall').scale = BloackScale;
        if (this.node.getChildByName('select11')) this.node.getChildByName('select11').scale = BloackScale;
        if (this.node.getChildByName('key')) this.node.getChildByName('key').scale = 0.6;

        if (this.getChildByUrl('box')) {
            this.getChildByUrl('box').setPosition(cc.v2(0, 11));
        }
        if (this.getChildByUrl('black')) {
            this.node.getChildByName('black').scale = BloackScale;
            this.getChildByUrl('black').setPosition(cc.v2(0, 5));
        }

        if (this.node.getChildByName('ice') && this.node.name.startsWith('box')) {
            const x = this.node.getChildByName('ice').scaleX;
            this.node.getChildByName('ice').setScale(x * BloackScale, BloackScale);
            this.node.getChildByName('ice').setPosition(cc.v2(0, 5));
        }
        if (this.node.getChildByName('select')) {
            const x = this.node.getChildByName('select').scaleX;
            const y = this.node.getChildByName('select').scaleY;
            this.node.getChildByName('select').setScale(x * BloackScale, BloackScale * y);
            this.node.getChildByName('select11').setScale(x * BloackScale, BloackScale * y);
            this.node.getChildByName('select').setPosition(cc.v2(0, 5));
            this.node.getChildByName('select11').setPosition(cc.v2(0, 5));
        }
        if (this.node.getChildByName('rect')) {
            const rect = this.node.getChildByName('rect');
            rect.active = true;
            for (const child of rect.children) {
                child.getComponent(cc.Sprite).enabled = false;
            }
        }
        if (this.node.getComponent(cc.Sprite)) {
            this.node.getComponent(cc.Sprite).enabled = false;
        }

        this.setNodeNameVisible(BlockPropertyName.Rect, true, 0);

        this.setNodeNameVisible(BlockPropertyName.Tangle, false, 6);
        this.setNodeNameVisible(BlockPropertyName.Bomb, false, 6);

        this.setNodeNameVisible(BlockPropertyName.Ice, false, 6);

        this.setNodeNameVisible(BlockPropertyName.Key, false, 5);
        this.setNodeNameVisible(BlockPropertyName.Scissors, false, 5);
        this.setNodeNameVisible(BlockPropertyName.Lock, false, 5);

        this.setNodeNameVisible(BlockPropertyName.Box, true, 5);

        this.setNodeNameVisible('fence', true, 8);
        this.setNodeNameVisible(BlockPropertyName.DirDoor, false, 7);

        this.setNodeNameVisible(BlockPropertyName.Star, false, 2);
        this.setNodeNameVisible(BlockPropertyName.Indoor, false, 2);

        this.setNodeNameVisible(BlockPropertyName.DirRoot, false, 1);
        this.setNodeNameVisible(BlockPropertyName.Black, false, 0);

        this.setNodeNameVisible(BlockPropertyName.Point, false, 0);
        this.setNodeNameVisible(BlockPropertyName.Select, false, -10);
        this.setNodeNameVisible(BlockPropertyName.Select11, false, -10);
        this.setNodeNameVisible(BlockPropertyName.Yingzi, false, -10);
        this.setNodeNameVisible('blackNum', false, 6);
        this.setNodeNameVisible('bianckRoot', true, 6);

        this.setNodeNameVisible(BlockPropertyName.DoorSwap, false, 0);

        if ('wall1001' === this.node.name) {
            this.setNodeNameVisible('wall', false, 0);
        }

        const tangleV = this.getChildByUrl('tangle/v');
        if (tangleV) {
            tangleV.active = true;
            const x = tangleV.scaleX;
            const y = tangleV.scaleY;
            tangleV.setScale(x * BloackScale, BloackScale * y);
            tangleV.setPosition(cc.v2(0, 5));
            for (const child of tangleV.children) {
                child.active = false;
                this.tangleNodes.push(child);
            }
        }
        const tangleH = this.getChildByUrl('tangle/h');
        if (tangleH) {
            tangleH.active = true;
            const x = tangleH.scaleX;
            const y = tangleH.scaleY;
            tangleH.setScale(x * BloackScale, BloackScale * y);
            tangleH.setPosition(cc.v2(0, 5));
            for (const child of tangleH.children) {
                child.active = false;
                this.tangleNodes.push(child);
            }
        }
    }

    onLoad() {
        super.onLoad();

        this.action = this.addComponent(BlockAction);

        this.initData();

        this.labelAllChildren(this.node, '');
    }

    private labelAllChildren(node: cc.Node, url: string): void {
        for (const child of node.children) {
            const name = child.name;
            if (child.getComponent(cc.Label)) {
                child.getComponent(cc.Label).enableBold = true;
            }

            this.labelAllChildren(child, `${url + name}/`);
        }
    }
}
