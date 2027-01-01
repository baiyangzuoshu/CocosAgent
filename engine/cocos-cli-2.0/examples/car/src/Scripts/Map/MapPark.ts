import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { ParkState } from '../Constant';

export default class MapPark extends UIComponent {
    private state: number = ParkState.Idle;
    private lockNode: cc.Node | undefined;
    private index = 0;
    // LIFE-CYCLE CALLBACKS:

    playMZAction() {
        const FX_manzaiNode = this.getChildByUrl('FX_manzai');

        FX_manzaiNode.active = true;
        FX_manzaiNode.getComponent(cc.Animation).play('manzai');
        cc.tween(FX_manzaiNode)
            .delay(0.6)
            .call(() => {
                FX_manzaiNode.active = false;
            })
            .start();

        this.setState(ParkState.Idle);
    }

    playDelayMZAction() {
        const FX_manzaiNode = this.getChildByUrl('FX_manzai');

        cc.tween(FX_manzaiNode)
            .delay(1.0)
            .call(() => {
                FX_manzaiNode.active = true;
                FX_manzaiNode.getComponent(cc.Animation).play('manzai');
                this.setState(ParkState.Idle);
            })
            .delay(0.6)
            .call(() => {
                FX_manzaiNode.active = false;
            })
            .start();
    }

    public isBusy() {
        return this.state === ParkState.Busy;
    }

    public isLock() {
        return this.state === ParkState.Lock;
    }

    public inIdle() {
        this.setState(ParkState.Idle);
    }

    public getState(): number {
        return this.state;
    }

    public isActive() {
        return this.state === ParkState.Idle;
    }

    public setState(s: number) {
        this.state = s;
        if (!this.lockNode) return;

        const isLocked = this.state === ParkState.Lock;
        const isPC = util.isAppPCGame();
        this.lockNode.active = isLocked && !isPC;
        const pcNode = this.getChildByUrl('pc');
        if (pcNode) {
            pcNode.active = isLocked && isPC;
        }
    }

    public setIndex(i: number) {
        this.index = i;
    }

    public getIndex(): number {
        return this.index;
    }

    onLoad() {
        super.onLoad();

        this.lockNode = this.getChildByUrl('lock');
    }

    // update (dt) {}
}
