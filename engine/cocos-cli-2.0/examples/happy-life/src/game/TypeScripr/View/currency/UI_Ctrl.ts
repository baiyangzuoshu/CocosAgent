import { UI_ObjectPool } from "./UI_ObjectPool";

const { ccclass } = cc._decorator;

@ccclass("UI_ctrl") export default class UI_ctrl extends cc.Component {

  // start() { }

  // onLoad() { }

  // update(dt) { }

  /** 节点数 */
  view = {};

  /** 事件容器 */
  click_Map: Array<any> = [];

  /** 是否做小化 */
  IsItSmall: boolean = false;

  /** 刷新计数器 */
  count: number = 0;


  /** 初始化 */
  initialization() {

    // // 激活 节点自身
    // this.node.active = true;
    // // 激活 组件
    // this.node.getComponent(cc.Label).enabled = true;

    this.view = {};
    this.load_all_object(this.node, "");
    cc.log(this.view)
  }

  /**
   * 加载所有对象
   * @param root 对象
   * @param path 路径
   */
  load_all_object(root, path) {
    for (let i = 0; i < root.childrenCount; i++) {
      this.view[path + root.children[i].name] = root.children[i];
      this.load_all_object(root.children[i], path + root.children[i].name + "/");
    }
  }



  /**节点的 active 属性从 false 变为 true 时，会激活 onEnable 回调 */
  onEnable() {
    this.IsItSmall = true;
    this.count = 2;
  }

  /**所在节点的 active 属性从 true 变为 false 时，会激活 onDisable 回调 */
  onDisable() {
    this.remove_button_Listen();
    this.IsItSmall = false;
  }

  /**当组件或者所在节点调用了 destroy()，则会调用 onDestroy 回调 */
  onDestroy() {
    this.remove_button_Listen();
    this.IsItSmall = false;
  }

  update(dt) {
    if (this.IsItSmall) {
      this.count += dt;
      if (this.count >= 0.5) {
        this.count = 0;
        this.RefreshStatus();
      }
    }
  }

  /** 刷新状态 */
  RefreshStatus() { }


  /**
   *  添加 点击事件
   * @param click_node 点击对象
   * @param caller_node 访问者
   * @param func 回调函数 
   * @param click_type 点击类型 
   * @param 点击类型 0 touchstart 当手指触点落在目标节点区域内时； 
   * @param 点击类型 1 touchmove 当手指在屏幕上移动时； 
   * @param 点击类型 2 touchend 当手指在目标节点区域内离开屏幕时； 
   * @param 点击类型 3 touchcancel 当手指在目标节点区域外离开屏幕时
   * @returns 
   */
  add_button_Listen(click_node: cc.Node, caller_node: any, func: Function, click_type: number = 0): void {

    let clickType = ["touchstart", "touchmove", "touchend", "touchcancel"];
    // 绑定事件
    click_node.on(clickType[click_type], func, caller_node);

    // 事件名为索引值
    this.click_Map.push({
      "click_node": click_node,
      "click_type": clickType[click_type],
      "caller_node": caller_node,
      "func": func,
    });
  }

  /**  移除 点击事件 */
  remove_button_Listen(): void {
    let len = this.click_Map.length - 1;
    for (let index = len; index >= 0; index--) {
      let children = this.click_Map[index];
      children.click_node.off(children.click_type, children.func, children.caller_node);
      this.click_Map.splice(index, 1);
    }
    this.click_Map = [];
  }





  /**
   * 分帧创建对象
   * @param PreName   资源所在对象池名
   * @param ParentNode  父节点
   * @param total 总数量
   * @param func 回调函数
   */
  FramingAddObject1(PreName: string, ParentNode: cc.Node, total: number, func: Function) {
    let self = this;
    /** 计数 */
    let count = 0;

    let Fun = function () {
      if (count < total) {
        UI_ObjectPool.instance.create_CS_Enemy(PreName, (enemy) => {
          enemy.parent = ParentNode; // ParentNode.addChild(Pre);
          func(count, count == (total - 1));
          // 下一帧
          self.scheduleOnce((dt) => {
            // cc.log("分帧创建对象", dt)
            count++;
            Fun();
          });
        })
      }
    }
    Fun();
  }

  // /**
  //  * 分帧创建对象2
  //  * @param PreName   资源所在对象池名
  //  * @param ParentNode  父节点
  //  * @param total 总数量
  //  * @param func 回调函数
  //  */
  //  FramingAddObject2(PreName: string, ParentNode: cc.Node, total: number, func: Function) {
  //   let self = this;
  //   /** 计数 */
  //   let count = 0;
  //   /** 重复次数 */
  //   let len = total - 1;

  //   self.schedule(() => {
  //     UI_ObjectPool.instance.create_CS_Enemy(PreName, (enemy) => {
  //       enemy.parent = ParentNode;  // ParentNode.addChild(Pre);
  //       func(count, count == len);
  //       count++;
  //     })
  //   }, 0, len, 0);
  // }


  /**
   * 分页加载
   * @param PreName   资源所在对象池名
   * @param ParentNode  父节点
   * @param total 总数量
   * @param func 回调函数
   * @param SinglePage 单页数量默认3个
   */
  pagingAddObject(PreName: string, ParentNode: cc.Node, total: number, func: Function, SinglePage: number = 5) {
    /** 计数 */
    let count = 0;

    if (total <= SinglePage) // 只存在一页
    {
      for (let index = 0; index < total; index++) {
        UI_ObjectPool.instance.create_CS_Enemy(PreName, (enemy) => {
          enemy.parent = ParentNode; // ParentNode.addChild(Pre);
          // cc.log("就一页", total, count, (count == (total - 1)));
          func(count, (count == (total - 1)));
          count++;
        })
      }
    }
    else // 存在多页 
    {
      let _this = this
      /** 总页数 (下取整) */
      let TotalPage: number = Math.floor(total / SinglePage);
      /** 最后一页数量 (取余) */
      let remainder = total % SinglePage;
      let Fun = function () {
        if (count < (TotalPage * SinglePage))  //整数页
        {
          for (let index = 0; index < SinglePage; index++) {
            UI_ObjectPool.instance.create_CS_Enemy(PreName, (enemy) => {
              enemy.parent = ParentNode; // ParentNode.addChild(Pre);

              // cc.log("整数页", total, count, count == (total - 1));
              func(count, count == (total - 1));
              count++;
              if (index == (SinglePage - 1)) {
                // 下一帧
                _this.scheduleOnce(() => {
                  Fun()
                });
              }
            })
          }
        }
        else // 最后一页
        {
          for (let index = 0; index < remainder; index++) {
            UI_ObjectPool.instance.create_CS_Enemy(PreName, (enemy) => {
              enemy.parent = ParentNode; // ParentNode.addChild(Pre);
              // cc.log("余数页", total, count, (count == (total - 1)));
              func(count, count == (total - 1));
              count++;
            })

          }
        }
      }
      Fun();
    }




  }

}
