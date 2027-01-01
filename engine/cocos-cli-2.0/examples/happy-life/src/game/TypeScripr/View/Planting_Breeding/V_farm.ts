import { GameData } from "../../Model/M_Basics/GameData";
import { DMB_Farm } from "../../Model/M_instance/DMB_Farm";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";
const { ccclass, property } = cc._decorator;
/** 养殖 */
@ccclass("V_farm") export default class V_farm extends UI_ctrl {

    // LIFE-CYCLE CALLBACKS:

    // 函数调用顺序为： onLoad -> onEnable -> start -> update -> lateUpdate -> onDisable -> onDestroy

    // onLoad () {}

    // start () { }

    // update (dt) {}

    // /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
    // onEnable() { }

    // /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
    // onDisable() {}

    // /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
    // onDestroy() {}

    start() {

        let self = this;
        let len = this.node.children.length;
        for (let index = 0; index < len; index++) {
            this.add_button_Listen(this.node.children[index].getChildByName("Btn"), this, function () {
                self.clickFunc(index)
            }, 0);
        }
        this.RefreshUI();
        UI_Events.instance.onEvents("V_farm_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.onEvents("V_farm_playAnimation", this.playAnimation, this);

    }

    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;

        UI_Events.instance.offEvents("V_farm_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.offEvents("V_farm_playAnimation", this.playAnimation, this);
    }

    /** 节点点击事件 */
    clickFunc(index: number) {
        UI_PlayMS.instance.playSound("button");
        cc.log(index);
        if (DMB_Farm.instance.Farm_Data.own[index] == 1) // 已购买
        {
            UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FarmPre", MainType: -1, Subtype: index });
        }
        else  // 未购买
        {
            UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 3, Subtype: index });
        }
    }

    /** 刷新UI */
    RefreshUI() {
        let len = this.node.children.length;
        for (let index = 0; index < len; index++) {
            if (DMB_Farm.instance.Farm_Data.own[index] == 1) // 已购买
            {
                this.node.children[index].getChildByName("item").active = true;
                this.node.children[index].getChildByName("GouMai").active = false;
                this.playAnimation(index);

                if (index != 5) {
                    UI_Manager.instance.loadNewReleaseOld(this.node.children[index].getChildByName("item").getChildByName("Di"), `texture/build/YangZhi_${index + 1}_${DMB_Farm.instance.Farm_Data.data[index].Poslevel}`, null, true);
                    UI_Manager.instance.loadNewReleaseOld(this.node.children[index].getChildByName("item").getChildByName("Ding"), `texture/build/YangZhi_Qian_${index + 1}_${DMB_Farm.instance.Farm_Data.data[index].Poslevel}`, null, true);
                }
            }
            else // 未购买 
            {
                this.node.children[index].getChildByName("item").active = false;
                this.node.children[index].getChildByName("GouMai").active = true;
            }
        }
    }

    /** 刷新状态 */
    RefreshStatus() {
        let len = DMB_Farm.instance.Farm_Data.data.length;
        for (let i = 0; i < len; i++) {
            if (DMB_Farm.instance.Farm_Data.data[i].state == 1)  // 生长中
            {
                if (DMB_Farm.instance.Farm_Data.data[i].endTime > GameData.instance.TimeServer) {
                    // cc.log(`养殖${i + 1} 将在 ${Math.ceil((DMB_Farm.instance.Farm_Data.data[i].endTime - GameData.instance.TimeServer)) / 1000} 秒后成熟`);
                    UI_Events.instance.emitEvents("V_FarmPre_updatetime_", { index: i, state: false });
                } else {
                    cc.log(`养殖${i + 1} 成熟了`);
                    DMB_Farm.instance.FastFarm(i, 0);
                    UI_PlayMS.instance.playSound(`farm_${i}`);
                    UI_Events.instance.emitEvents("V_FarmPre_updatetime_", { index: i, state: true });
                    this.playAnimation(i);
                }
            }
        }
    }

    /** 播放动画
     * @param index 位置ID
     */
    playAnimation(index) {


        let itemId: string = DMB_Farm.instance.Farm_Data.data[index].itemId;
        let state: number = DMB_Farm.instance.Farm_Data.data[index].state;
        let Num: number = DMB_Farm.instance.Farm_Data.data[index].Poslevel;

        this.node.children[index].getChildByName("ChengShu").active = false;

        if (index == 5) {
            if (state == 2) // 2成熟未收获
            {
                for (let TT = 0; TT < 4; TT++) {
                    if (TT < Num) {
                        this.node.children[index].getChildByName("item").children[TT].active = true;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Ding").active = true;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Spine").active = true;
                    } else {
                        this.node.children[index].getChildByName("item").children[TT].active = false;
                    }
                }
                this.node.children[index].getChildByName("ChengShu").active = true;
            }
            else if (state == 1) // 1生长中
            {
                for (let TT = 0; TT < 4; TT++) {
                    if (TT < Num) {
                        this.node.children[index].getChildByName("item").children[TT].active = true;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Ding").active = false;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Spine").active = true;
                    } else {
                        this.node.children[index].getChildByName("item").children[TT].active = false;
                    }
                }
            }
            else if (state == 0) // 0待机
            {
                for (let TT = 0; TT < 4; TT++) {
                    if (TT < Num) {
                        this.node.children[index].getChildByName("item").children[TT].active = true;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Ding").active = false;
                        this.node.children[index].getChildByName("item").children[TT].getChildByName("Spine").active = false;
                    } else {
                        this.node.children[index].getChildByName("item").children[TT].active = false;
                    }
                }
            }
        } else {
            switch (state) {
                case 0: // 待机
                    {
                        this.node.children[index].getChildByName("item").getChildByName("Spine").getChildByName("YanngZhi").getComponent('sp.Skeleton').setAnimation(0, `${itemId}_C_${Num}`, true);
                    }
                    break;
                case 1: // 生长中
                    {
                        this.node.children[index].getChildByName("item").getChildByName("Spine").getChildByName("YanngZhi").getComponent('sp.Skeleton').setAnimation(0, `${itemId}_G_${Num}`, true);
                    }
                    break;
                case 2: // 成熟未收获
                    {
                        this.node.children[index].getChildByName("item").getChildByName("Spine").getChildByName("YanngZhi").getComponent('sp.Skeleton').setAnimation(0, `${itemId}_S_${Num}`, true);
                        this.node.children[index].getChildByName("ChengShu").active = true;
                    }
                    break;
            }
        }



    }
}