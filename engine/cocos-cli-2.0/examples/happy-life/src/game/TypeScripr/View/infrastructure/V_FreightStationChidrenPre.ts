import { i18nMgr } from "../../i18n/i18nMgr";
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { VideoSwitch } from "../../Model/M_Basics/VideoSwitch";
import { DMA_FreightStation } from "../../Model/M_instance/DMA_FreightStation";
import { DMA_StorageRoom } from "../../Model/M_instance/DMA_StorageRoom";
import GameSDK from "../../Model/network/GameSDK";
import { UI_Events } from "../currency/UI_Events";
import { UI_Manager } from "../currency/UI_Manager";
import { UI_PlayMS } from "../currency/UI_PlayMS";

const { ccclass, property } = cc._decorator;

/** 货运站  订单列表 */
@ccclass("V_FreightStationChidrenPre") export default class V_FreightStationChidrenPre extends cc.Component {

    // onLoad () {}

    // start () {  }

    // update (dt) {}

    /** 订单列表 详情 */
    orderDetails(index: number) {

        // this.scheduleOnce(() => {  });

        this.node.getChildByName("ShangPin").getChildByName("ID").getComponent(cc.Label).string = `${index + 1}`;

        if (DMA_FreightStation.instance.FreightStation_Data[index].endTime == -1) // 立即显示
        {
            this.node.getChildByName("state0").getChildByName("Btn_loading").off(cc.Node.EventType.TOUCH_START, this.func_orderloading, this);
            this.node.getChildByName("state0").getChildByName("Btn_delete").off(cc.Node.EventType.TOUCH_START, this.func_orderdelete, this);

            this.node.getChildByName("state0").active = true;
            this.node.getChildByName("state1").active = false;

            this.node.getChildByName("state0").getChildByName("ShouRu").getChildByName("Num").getComponent(cc.Label).string = `${FuncCommon.Funcformat_0(DMA_FreightStation.instance.FreightStation_Data[index].profit)}`;

            let len = DMA_FreightStation.instance.FreightStation_Data[index].Data.length;
            for (let TT = 0; TT < 4; TT++) {
                this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn").targetOff(this);

                if (TT < len) {
                    this.node.getChildByName("state0").getChildByName("node").children[TT].active = true;
                    let item = DMA_FreightStation.instance.FreightStation_Data[index].Data[TT].id;
                    let num = DMA_FreightStation.instance.FreightStation_Data[index].Data[TT].num;
                    /** 仓库数量 */
                    let itemNum: number = DMA_StorageRoom.instance.ViewItemNumber(item);
                    UI_Manager.instance.loadNewReleaseOld(this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("icon"), `texture/goods/${item}`, null, false);
                    /** 名称 */
                    let goodsName = i18nMgr._getString(`item.${item}._Name`);

                    if (itemNum >= num) // 满足
                    {
                        this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("TXT").getComponent(cc.RichText).string = `<color=#673b17>${goodsName}\n </color><color=#99e06e><outline color= #233e10 width=2 >x${num}</outline></color>`;
                    }
                    else// 不满足
                    {
                        this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("TXT").getComponent(cc.RichText).string = `<color=#673b17>${goodsName}\n </color><color=#EE7171><outline color= #442812 width=2 >x${num}</outline></color>`;
                    }


                    this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn")["TT"] = TT;
                    this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn")["ItemId"] = item;
                    this.node.getChildByName("state0").getChildByName("node").children[TT].getChildByName("Btn").on(cc.Node.EventType.TOUCH_START, this.MaterialDetails, this);

                } else {
                    this.node.getChildByName("state0").getChildByName("node").children[TT].active = false;
                }
            }


            this.node.getChildByName("state0").getChildByName("Btn_loading")["tagid"] = index;
            this.node.getChildByName("state0").getChildByName("Btn_delete")["tagid"] = index;

            this.node.getChildByName("state0").getChildByName("Btn_loading").on(cc.Node.EventType.TOUCH_START, this.func_orderloading, this);
            this.node.getChildByName("state0").getChildByName("Btn_delete").on(cc.Node.EventType.TOUCH_START, this.func_orderdelete, this);
        }
        else // 显示倒计时
        {

            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_gem").off(cc.Node.EventType.TOUCH_START, this.func_ordergem, this);
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_video").off(cc.Node.EventType.TOUCH_START, this.func_ordervideo, this);

            this.node.getChildByName("state0").active = false;
            this.node.getChildByName("state1").active = true;
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_gem").getChildByName("Num").getComponent(cc.Label).string = `x${1}`;
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_video").active = VideoSwitch.instance.freightStationCome;
            this.node.getChildByName("state1").getChildByName("TipsTime").getComponent(cc.Label).string = i18nMgr._getString("transportCar.timeTips", [`${FuncCommon.formatTime2(DMA_FreightStation.instance.FreightStation_Data[index].endTime - GameData.instance.TimeServer)}`]);


            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_gem")["tagid"] = index;
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_video")["tagid"] = index;
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_gem").on(cc.Node.EventType.TOUCH_START, this.func_ordergem, this);
            this.node.getChildByName("state1").getChildByName("node").getChildByName("but_video").on(cc.Node.EventType.TOUCH_START, this.func_ordervideo, this);

        }
    }


    /** 材料详情并获取 */
    MaterialDetails(e) {
        UI_PlayMS.instance.playSound("button");
        let TT = e.target["TT"];
        let ItemId = e.target["ItemId"];

        // cc.log("货运站 clickObj", TT, ItemId, e.target.name);

        let Obj = cc.find("Canvas/UIAddNode/GetGoodsPre");
        Obj.active = true;

        let clickObj = this.node.getChildByName("state0").getChildByName("node").children[TT];


        // 坐标装换 局部 转 世界 坐标
        let WorldPos = clickObj.parent.convertToWorldSpaceAR(clickObj.getPosition());
        // 坐标装换    世界 转 局部 坐标
        let Pos = cc.find("Canvas/UIAddNode").parent.convertToNodeSpaceAR(WorldPos);
        Obj.getChildByName("DiBan").setPosition(Pos);
        let Index = cc.find("Canvas/UIAddNode").children.length + 1;
        Obj.setSiblingIndex(Index)

        Obj.getComponent("V_GetGoodsPre").init(ItemId, "FreightStation");
    }


    /** 订单列表 装载 */
    func_orderloading(e) {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        let index = e.target["tagid"];
        switch (DMA_FreightStation.instance.loadFreightStationOrder(index)) {
            case 0: // OK
                {
                    // 刷新订单列表
                    UI_Events.instance.emitEvents("V_FreightStationPre_RefreshUI_orderList");

                    // 刷新订单状态
                    UI_Events.instance.emitEvents("V_FreightStationPre_RefreshUI_orderState");
                }
                break;
            case 1: // 送货中 无法装载
                {
                    UI_Manager.instance.AddFloatLabel("送货中 无法装载");
                }
                break;
            case 2: // 未领取 无法装载
                {
                    UI_Manager.instance.AddFloatLabel("未领取 无法装载");
                }
                break;
            case 3: // 物品数量不足
                {
                    UI_Manager.instance.AddFloatLabel("物品数量不足");
                }
                break;
            case 4: // 运输车 容量不足
                {
                    UI_Manager.instance.AddFloatLabel("运输车 容量不足");
                }
                break;
        }

    }

    /** 订单列表 删除 */
    func_orderdelete(e) {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        let index = e.target["tagid"];

        DMA_FreightStation.instance.deleteFreightStationOrder(index);
        this.orderDetails(index);

    }

    /** 订单列表 立即获得 宝石 */
    func_ordergem(e) {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        let index = e.target["tagid"];

        switch (DMA_FreightStation.instance.FastFreightStationOrder(index, 1)) {
            case 0: // OK
                {
                    this.orderDetails(index);
                }
                break;
            case 1: // 宝石不足
                {
                    UI_Manager.instance.OpenPopup(1, i18nMgr._getString("Gem_isUp"), function (JG) {
                        if (JG == true) {
                            UI_Events.instance.emitEvents("openRecharge_Gem");
                        }
                    })
                }
                break;
        }

    }

    /** 订单列表 立即获得 视频 */
    func_ordervideo(e) {
        if (GameData.instance.ClickTimeCount < GameData.instance.ClickTimeMax) {
            cc.log(`%c 按钮点击时间间隔为${GameData.instance.ClickTimeMax}s`, ' font-size : 12px ; color : #DDD111 ;');
            return;
        } else {
            GameData.instance.ClickTimeCount = 0;
        }
        UI_PlayMS.instance.playSound("button");
        let index = e.target["tagid"];
        let self = this;
        GameSDK.postEvent2("ads_start_position", 4);
        GameSDK.FcunVideoTsOc((Result) => {
            switch (Result) {
                case 0: // 未请求到视频
                    {
                        UI_Manager.instance.AddFloatLabel(i18nMgr._getString("Video_No"));
                    }
                    break;
                case 1: // OK
                    {
                        DMA_FreightStation.instance.FastFreightStationOrder(index, 2);
                        self.orderDetails(index);

                        GameSDK.postEvent2("ads_finish_position", 4);
                    }
                    break;
                case 2: // 用户主动取消
                    {
                        cc.log("用户主动取消");
                    }
                    break;
            }
        })

    }

}
