import { GameData } from "../../Model/M_Basics/GameData";
import { DMB_Fish } from "../../Model/M_instance/DMB_Fish";
import UI_ctrl from "../currency/UI_Ctrl";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";
const { ccclass, property } = cc._decorator;
/** 水产 */
@ccclass("V_fish") export default class V_fish extends UI_ctrl {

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
        UI_Events.instance.onEvents("V_fish_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.onEvents("V_fish_playAnimation", this.playAnimation, this);

    }

    onDisable() {
        this.remove_button_Listen();
        this.IsItSmall = true;

        UI_Events.instance.offEvents("V_fish_RefreshUI", this.RefreshUI, this);
        UI_Events.instance.offEvents("V_fish_playAnimation", this.playAnimation, this);
    }

    /** 节点点击事件 */
    clickFunc(index: number) {
        UI_PlayMS.instance.playSound("button");
        cc.log(index);
        if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
        {
            UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "FishPre", MainType: index, Subtype: -1 });
        }
        else  // 未购买
        {
            UI_Events.instance.emitEvents("OpenGamePrefab", { _name: "BuildPurchasePre", MainType: 4, Subtype: index });
        }
    }

    /** 刷新UI */
    RefreshUI() {
        let len = this.node.children.length;
        for (let index = 0; index < len; index++) {
            if (DMB_Fish.instance.Fish_Data.own[index] == 1) // 已购买
            {
                this.node.children[index].getChildByName("item").active = true;
                this.node.children[index].getChildByName("GouMai").active = false;
                this.playAnimation(index);

                UI_Manager.instance.loadNewReleaseOld(this.node.children[index].getChildByName("item"), `texture/build/ShuiChan_${DMB_Fish.instance.Fish_Data.data[index].Poslevel - 1}`, null, false);

                // cc.log("水产图", index, `texture/build/ShuiChan_${DMB_Fish.instance.Fish_Data.data[index].Poslevel - 1}`)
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
        let len = DMB_Fish.instance.Fish_Data.data.length;
        for (let i = 0; i < len; i++) {
            if (DMB_Fish.instance.Fish_Data.data[i].state == 1)  // 生长中
            {
                if (DMB_Fish.instance.Fish_Data.data[i].endTime > GameData.instance.TimeServer) {
                    // cc.log(`水产${i + 1} 将在 ${Math.ceil((DMB_Fish.instance.Fish_Data.data[i].endTime - GameData.instance.TimeServer)) / 1000} 秒后成熟`);
                    UI_Events.instance.emitEvents("V_FishPre_updatetime_", { index: i, state: false });
                } else {
                    cc.log(`水产${i + 1} 成熟了`);
                    DMB_Fish.instance.FastFish(i, 0);
                    UI_PlayMS.instance.playSound("fish");
                    UI_Events.instance.emitEvents("V_FishPre_updatetime_", { index: i, state: true });
                    this.playAnimation(i);
                }
            }
        }
    }



    /** 播放动画
     * @param index 位置ID
     */
    playAnimation(index) {
        let itemId: string = DMB_Fish.instance.Fish_Data.data[index].itemId;
        let state: number = DMB_Fish.instance.Fish_Data.data[index].state;
        let Num: number = DMB_Fish.instance.Fish_Data.data[index].Poslevel;

        this.node.children[index].getChildByName("ChengShu").active = false;

        switch (state) {
            case 0: // 待机
                {
                    this.node.children[index].getChildByName("item").getChildByName("Spine").getChildByName("YanngZhi").getComponent('sp.Skeleton').setAnimation(0, "fish_DaiJi", true);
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
                    UI_Manager.instance.loadNewReleaseOld(this.node.children[index].getChildByName("ChengShu").getChildByName("icon"), `texture/goods/${itemId}`, null, false);
                }
                break;
        }
    }
}