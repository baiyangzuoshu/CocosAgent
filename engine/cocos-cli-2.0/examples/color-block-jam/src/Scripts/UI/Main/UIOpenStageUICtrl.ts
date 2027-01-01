import UIPop from '../../../FrameWork/ui/UIPop';
import { UIName } from '../../Constant';

export default class UIOpenStageUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIOpenStage);
    }
}
