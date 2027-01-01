
/****************************************************************************************************************************************************************************************************************************
********************************************************** 对象池  ****************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/

import { UI_Manager } from "./UI_Manager";


/** 对象池 */
export class UI_ObjectPool {

    /** 实例化对象 */
    private static _New: UI_ObjectPool;

    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new UI_ObjectPool();
        }
        return this._New;
    }


    /** 声明一个  对象池容器 */
    CS_Pool = {};

    /** 预制件路径 */
    Url_Pool = {
        // key          资源地址               脚本名
        "Popup": ["Prefab/currency/Popup"],
        "FloatLabel": ["Prefab/currency/FloatLabel"],
        "FloatSprite": ["Prefab/currency/FloatSprite"],

        "SpineFarming": ["Prefab/spine/SpineFarming"],
        "SpineFlowers": ["Prefab/spine/SpineFlowers"],
        "SpineOrchard": ["Prefab/spine/SpineOrchard"],
        "SpineGuest": ["Prefab/spine/SpineGuest"],
        "LaJiPre": ["Prefab/LaJiPre"],

        "JianZaoChildren_0": ["Prefab/menu/JianZaoChildren_0"],
        "JianZaoChildren_1": ["Prefab/menu/JianZaoChildren_1"],
        "JianZaoChildren_2": ["Prefab/menu/JianZaoChildren_2"],
        "JianZaoChildren_3": ["Prefab/menu/JianZaoChildren_3"],
        "JianZaoChildren_4": ["Prefab/menu/JianZaoChildren_4"],
        "JianZaoChildren_5": ["Prefab/menu/JianZaoChildren_5"],
    }

    /**
     * 创建 对象池
     * @param _Name  对象池名
     */
    Add_CS_Enemy() {

        let UI_ObjectPool = this.Url_Pool;

        for (let _Name in UI_ObjectPool) {

            if (this.CS_Pool[_Name] == undefined) {
                if (UI_ObjectPool[_Name].length > 1) {
                    this.CS_Pool[_Name] = new cc.NodePool(UI_ObjectPool[_Name][1]);
                } else {
                    this.CS_Pool[_Name] = new cc.NodePool();
                }
            }

            UI_Manager.instance.loading(UI_ObjectPool[_Name][0], cc.Prefab, function (res) {
                let len = 0;
                switch (_Name) {
                    case "Popup": len = 5; break;             // 回收了
                    case "FloatLabel": len = 10; break;             // 回收了
                    case "FloatSprite": len = 20; break;             // 回收了

                    case "SpineFarming": len = 24; break;
                    case "SpineFlowers": len = 6; break;
                    case "SpineOrchard": len = 8; break;
                    case "SpineGuest": len = 20; break;             // 回收了
                    case "LaJiPre": len = 20; break;             // 回收了

                    case "JianZaoChildren_0": len = 6; break;
                    case "JianZaoChildren_1": len = 6; break;
                    case "JianZaoChildren_2": len = 20; break;
                    case "JianZaoChildren_3": len = 20; break;
                    case "JianZaoChildren_4": len = 10; break;
                    case "JianZaoChildren_5": len = 3; break;

                    default: len = 5; break;
                }
                for (let i = 0; i < len; i++) {
                    let enemy = cc.instantiate(res); // 创建节点
                    this.CS_Pool[_Name].put(enemy);   // 通过 put 接口放入对象池
                }

            }.bind(this))
        }

    }

    /**
     * 从对象池请求  请求对象
     * @param _Name 对象池名
     * @param Block 回调函数
     */
    create_CS_Enemy(_Name: string, Block: Function) {
        if (this.CS_Pool[_Name].size() > 0) {  //通过 size 接口判断对象池中是否有空闲的对象
            let enemy = this.CS_Pool[_Name].get();
            Block(enemy)
        } else { // 如果没有空闲对象，也就是对象池中备用对象不够时，我们就用 cc.instantiate 重新创建
            UI_Manager.instance.loading(this.Url_Pool[_Name][0], cc.Prefab, function (res) {
                let enemy = cc.instantiate(res); // 创建节点
                Block(enemy)
            }.bind(this))
        }
    }

    /**
     * 将对象 放回对象池
     * @param _Name 对象池名
     * @param enemy 资源对象本身
     */
    Killed_CS_Enemy(_Name: string, enemy: cc.Prefab | any) {
        if (_Name == "LaJiPre") {
            if (this.CS_Pool[_Name].size() < 50) {
                this.CS_Pool[_Name].put(enemy);
            } else {
                enemy.destroy();
            }
        } else if (_Name == "SpineGuest") {
            if (this.CS_Pool[_Name].size() < 40) {
                this.CS_Pool[_Name].put(enemy);
            } else {
                enemy.destroy();
            }
        } else {
            if (this.CS_Pool[_Name].size() < 20) {
                this.CS_Pool[_Name].put(enemy);
            } else {
                enemy.destroy();
            }
        }



    }

    /** 清空对象池 */
    emptyNodePool() {
        for (const key in this.CS_Pool) {
            delete this.CS_Pool[key]
        }
    }
}


/**create_CS_Enemy  调用方法  */
    // fun1() {
    //     /** 预制件数量 */
    //     let _len_A: number = 10;
    //     /** 计数值 默认为零 */
    //     let _len_Num: number = 0 ;
    //     let _Block = function () {
    //         UI_ObjectPool.instance.create_CS_Enemy("", function (enemy) {
    //             let xxx =  enemy ;
    //             this.Node.addChild( xxx , 0);

    //             _len_Num++;
    //             if (_len_Num < _len_A) {
    //                 _Block();
    //             }else{
    //                 cc.log("创建结束")
    //             }
    //         }.bind(this));
    //     }.bind(this)
    // }