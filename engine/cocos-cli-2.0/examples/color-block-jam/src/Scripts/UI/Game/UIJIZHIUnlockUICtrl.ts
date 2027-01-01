import { ResManager } from '../../../FrameWork/manager/ResManager';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { util } from '../../../FrameWork/Utils/util';
import { BundleName, GamePlayType, SoundID, UIEventName, ModelLevel, UIName } from '../../Constant';
import GameManager from '../../Manager/GameManager';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIJIZHIUnlockUICtrl extends UIPop {
    private curNum = 0;
    private FormData: string | number = '';
    onLoad() {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.init(UIName.UIGameJIZHIUnlock);

        this.getChildByUrl('2d').active = PlayerManager.getInstance().help === 0;
        this.getChildByUrl('3d').active = PlayerManager.getInstance().help === 1;
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    async initData(data: string | number) {
        this.FormData = data;
        this.AddButtonListener('cancleBtn', this.onCloseClick, this);
        const _node = this.getChildByUrl(`xx`);
        const prefab = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_xingxing',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab) return;
        const view = cc.instantiate(prefab);
        const prefab2 = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            'Art/prefab/FX_tongyong_gang',
            cc.Prefab,
        )) as cc.Prefab;
        if (!prefab2) return;
        const view2 = cc.instantiate(prefab2);
        view2.parent = _node;
        view.parent = _node;
        this.AddButtonListener('right', this.changeNum, this);
        this.AddButtonListener('left', this.changeNum, this);
        this.showData();
    }

    showData() {
        let arrData: number[];
        if (typeof this.FormData === 'string') {
            arrData = GameManager.getInstance().gamePlayArr;
        } else {
            arrData = [this.FormData];
        }

        if (arrData.length > 0) {
            this.getChildByUrl(`2d/${arrData[0]}`).active = true;
            this.getChildByUrl(`3d/${arrData[0]}`).active = true;
        }
        if (arrData.length > 1) {
            this.getChildByUrl(`right`).active = true;
            arrData.forEach((v: number, i: number) => {
                util.Log('offNode', v, i);
                this.getChildByUrl(`NodeGroup/offNode/${i}`).active = true;
            });
            this.getChildByUrl(`NodeGroup/offNode`).children[0].getChildByName('on').active = true;
        }

        this.getChildByUrl(`xx`).active = arrData[0] !== GamePlayType.PlayPass;
    }

    changeNum(node: { node: cc.Node }) {
        SoundManager.Instance.PlaySound(SoundID.point);
        const name = node.node.name;
        const arrData = GameManager.getInstance().gamePlayArr;
        this.getChildByUrl(`2d/${arrData[this.curNum]}`).active = false;
        this.getChildByUrl(`3d/${arrData[this.curNum]}`).active = false;
        this.getChildByUrl(`NodeGroup/offNode`).children[this.curNum].getChildByName('on').active = false;
        if (name === 'right') {
            this.curNum++;
            this.getChildByUrl(`left`).active = true;
            if (this.curNum + 1 >= arrData.length) {
                node.node.active = false;
            }
        } else if (name === 'left') {
            this.curNum--;
            this.getChildByUrl(`right`).active = true;
            if (this.curNum <= 0) {
                this.curNum = 0;
                node.node.active = false;
            }
        }

        this.getChildByUrl(`xx`).active = arrData[this.curNum] !== GamePlayType.PlayPass;

        this.getChildByUrl(`2d/${arrData[this.curNum]}`).active = true;
        this.getChildByUrl(`3d/${arrData[this.curNum]}`).active = true;
        this.getChildByUrl(`NodeGroup/offNode`).children[this.curNum].getChildByName('on').active = true;
    }

    onCloseClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.FormData !== 'formGame') {
            this.emitUI(UIEventName.UIGame_kongtou);
        }

        if (
            ModelLevel.God + 1 === PlayerManager.getInstance().getMapID() &&
            PlayerManager.getInstance().auto_open === 1
        ) {
            this.emitUI(UIEventName.UIWin_god);
        }

        this.closeSelf();
    }
}
