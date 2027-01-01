import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { PassType } from '../Constant';

export default class MapPass extends UIComponent {
    private type: number = PassType.None;
    private gold = 10;
    private FX_xc!: cc.Node;
    private colorNode!: cc.Node;
    private spNode!: cc.Node;
    private static color: string[] = [
        'xihongshi',
        'xiangjiao',
        'lanmei',
        'xilanhua',
        'qiezi',
        'taozi',
        'mihoutao',
        'pinggu',
    ];
    // LIFE-CYCLE CALLBACKS:

    //onLoad 回调会在节点首次激活时触发，比如所在的场景被载入，或者所在节点被激活的情况下
    onLoad() {
        this.init();
    }

    init() {
        super.onLoad();

        this.FX_xc = this.getChildByUrl('FX_xc');
        this.colorNode = this.getChildByUrl('color');
        this.spNode = this.getChildByUrl('icon');
        this.colorNode.active = false;
        this.spNode.active = true;
    }

    playAction() {
        this.colorNode.active = true;
        this.spNode.active = false;
        for (const c of MapPass.color) {
            this.colorNode.getChildByName(c).active = false;
        }

        const rand1 = Math.floor(Math.random() * MapPass.color.length);
        const rand2 = Math.floor(Math.random() * MapPass.color.length);
        const rand3 = Math.floor(Math.random() * MapPass.color.length);
        const rand4 = Math.floor(Math.random() * MapPass.color.length);

        this.colorNode.getChildByName(MapPass.color[rand1]).active = true;

        cc.tween(this.node)
            .delay(0.2)
            .call(() => {
                for (const c of MapPass.color) {
                    this.colorNode.getChildByName(c).active = false;
                }
                this.colorNode.getChildByName(MapPass.color[rand2]).active = true;
            })
            .delay(0.2)
            .call(() => {
                for (const c of MapPass.color) {
                    this.colorNode.getChildByName(c).active = false;
                }
                this.colorNode.getChildByName(MapPass.color[rand3]).active = true;
            })
            .delay(0.2)
            .call(() => {
                for (const c of MapPass.color) {
                    this.colorNode.getChildByName(c).active = false;
                }
                this.colorNode.getChildByName(MapPass.color[rand4]).active = true;
            })
            .delay(0.1)
            .call(() => {
                this.colorNode.active = false;
                this.spNode.active = true;
            })
            .start();
    }

    setType(t: number): void {
        this.type = t;
    }

    getType(): number {
        return this.type;
    }
    getGold(): number {
        return this.gold;
    }

    update() {
        if (this.FX_xc && this.node.active) {
            this.FX_xc.angle += 12;
        }
    }
}
