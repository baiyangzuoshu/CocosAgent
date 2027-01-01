import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { WallType } from '../Constant';

export default class MapWall extends UIComponent {
    private type: number = WallType.None;
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
    }

    setWallType(t: number): void {
        this.type = t;
    }

    getWallType(): number {
        return this.type;
    }
}
