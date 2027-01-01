import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { util } from '../../FrameWork/Utils/util';
import { GameMagic, SoundID, StageType, UIName } from '../Constant';
import PlayerManager from '../Manager/PlayerManager';

export default class UIRewardInfoUICtrl extends UIComponent {
    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.AddButtonListener('bg/closeBtn', this.onBtnClick, this);

        let index = 1;
        if (PlayerManager.Instance.magic[GameMagic.refresh] > 0) {
            index = GameMagic.refresh;
        }
        if (PlayerManager.Instance.magic[GameMagic.clean] > 0) {
            index = GameMagic.clean;
        }
        if (PlayerManager.Instance.magic[GameMagic.sort] > 0) {
            index = GameMagic.sort;
        }

        this.getChildByUrl(`bg/${index}`).active = true;
    }
    protected adaptPC() {
        this.node.scale = 1.0;
    }

    initData(index: number, type: number) {
        this.getChildByUrl(`bg/${1}`).active = false;
        this.getChildByUrl(`bg/${2}`).active = false;
        this.getChildByUrl(`bg/${3}`).active = false;
        this.getChildByUrl('bg/32').active = type !== StageType.Day;
        this.getChildByUrl('bg/33').active = type === StageType.Day;

        this.getChildByUrl(`bg/${index}`).active = true;
    }

    onBtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);

        UIManager.Instance.DestroyUIView(UIName.UIRewardInfo);
    }

    // update (dt) {}
}
