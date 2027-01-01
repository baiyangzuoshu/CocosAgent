
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { UI_ObjectPool } from "./UI_ObjectPool";

/** 资源管理 */
export class UI_Manager {

    /** 实例化对象 */
    private static _New: UI_Manager;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new UI_Manager();
        }
        return this._New;
    }

    /**
     * 显示UI
     * @param parent 父节点
     * @param PreUrl 预制体明
     */
    show_ui_at(parent: cc.Node, PreUrl: string, Block: Function, name_ctrl: string = null): void {
        this.loading(PreUrl, cc.Prefab, (prefab) => {
            // 克隆指定的任意类型的对象，或者从 Prefab 实例化出新节点
            let item: any = cc.instantiate(prefab);
            // 添加到父节点
            parent.addChild(item);  /**item.parent = parent; */

            // 向节点添加一个指定类型的组件类，你还可以通过传入脚本的名称来添加组件。
            if (name_ctrl != null) {
                let node_ = item.getComponent(name_ctrl);
                if (!node_) {
                    item.addComponent(name_ctrl);
                    cc.log("  需添加", name_ctrl);
                } else {
                    cc.log("无需添加", name_ctrl);
                }
            }
            Block(item);
        }, name_ctrl);
    }

    /**
     * 加载新图 并释放老图
     * @param spriteNode 需加载对象
     * @param UrlPath 地址
     * @param count  计数
     * @param free  释放 true 是
     * 
     */
    loadNewReleaseOld(spriteNode: cc.Node, UrlPath: string, count: number | string, free: boolean = true, TypeName: string = null,) {
        /** 加载路径 */
        let url1 = FuncCommon.Func_formatString(UrlPath, [`${count}`]);
        /** 上次加载路径 */
        let url2 = spriteNode["tagid"];
        if (url1 == url2) {
            // cc.log(`与上次加载路径相同 无需重复加载 ${url1} ${url2}`);
            return;
        } else {
            this.loading(`${url1}`, cc.SpriteFrame, (_Sprite) => {
                // cc.log(`加载成功 ${url1}`);
                spriteNode.getComponent(cc.Sprite).spriteFrame = _Sprite;
                spriteNode["tagid"] = url1;
                if (free == true && url2 != undefined) {
                    cc.resources.release(`${url2}`, cc.SpriteFrame);
                    // cc.log(`释放成功 ${url2}   `); // uuid:${spriteNode.uuid}
                }
            }, TypeName)
        }
    }

    /** 纪录 已加载资源 */
    static _assets: {
        [propertys: string]: {
            /** 图集 */
            _SpriteAtlas: Array<any>,
            /** 散图 */
            _SpriteFrame: Array<any>,
            /** spine骨骼 */
            _SkeletonData: Array<any>,
            /** 音频 */
            _AudioClip: Array<any>,
            /** 预制件 */
            _Prefab: Array<any>,
        }
    } = {};

    /** 
     * 加载资源 引用计数
     * @param UrlPath 资源路径
     * @param type 资源类型 cc.AudioClip cc.SpriteAtlas cc.Prefab cc.SpriteFrame sp.SkeletonData
     * @param Block  回调函数 
     * @param TypeName  纪录分类储存名
     */
    loading(UrlPath: string, type: any, Block: Function, TypeName: string = null,) {
        if (UrlPath == "" || UrlPath == null || UrlPath == undefined) {
            Block(null);
            cc.log(`错误 资源地址 => (${UrlPath})!!`);
            return;
        }
        cc.resources.load(UrlPath, type, (err, _Asset) => {
            if (err) {
                cc.log(err);
                Block(null);
                return;
            }

            if (TypeName != null) {

                // 当需要使用资源时，增加其引用
                _Asset.addRef();

                if (UI_Manager._assets[TypeName] == undefined) {
                    UI_Manager._assets[TypeName] = {
                        _SpriteAtlas: [],
                        _SpriteFrame: [],
                        _SkeletonData: [],
                        _AudioClip: [],
                        _Prefab: [],
                    };
                }

                if (type == cc.SpriteAtlas) {
                    UI_Manager._assets[TypeName]._SpriteAtlas.push(_Asset);
                } else if (type == cc.SpriteFrame) {
                    UI_Manager._assets[TypeName]._SpriteFrame.push(_Asset);
                } else if (type == sp.SkeletonData) {
                    UI_Manager._assets[TypeName]._SkeletonData.push(_Asset);
                } else if (type == sp.SkeletonData) {
                    UI_Manager._assets[TypeName]._AudioClip.push(_Asset);
                } else if (type == cc.Prefab) {
                    UI_Manager._assets[TypeName]._Prefab.push(_Asset);
                }
                // cc.log("加载资源", _Asset.name, TypeName);
                cc.log(UI_Manager._assets);
            }
            Block(_Asset);
        });
    }

    /**
     * 释放加载 引用计数
     * @param TypeName  纪录分类储存名
     */
    decRef_loading(TypeName: string) {
        // 当不需要使用资源时，减少引用
        // Creator 会在调用 decRef 后尝试对其进行自动释放

        if (UI_Manager._assets[TypeName] == undefined) {
            return;
        }

        let len0 = UI_Manager._assets[TypeName]._SpriteAtlas.length;
        let len1 = UI_Manager._assets[TypeName]._SpriteFrame.length;
        let len2 = UI_Manager._assets[TypeName]._SkeletonData.length;
        let len3 = UI_Manager._assets[TypeName]._AudioClip.length;
        let len4 = UI_Manager._assets[TypeName]._Prefab.length;

        if (len0 >= 1) {
            for (let i = len0 - 1; i >= 0; i--) {
                let _Asset = UI_Manager._assets[TypeName]._SpriteAtlas[i];
                _Asset.decRef();
                // cc.log("释放之后的缓存资源", _Asset.name + " 引用次数为 => " + _Asset.refCount)
                UI_Manager._assets[TypeName]._SpriteAtlas.splice(i, 1);
            }
        }
        if (len1 >= 1) {
            for (let i = len1 - 1; i >= 0; i--) {
                let _Asset = UI_Manager._assets[TypeName]._SpriteFrame[i];
                _Asset.decRef();
                // cc.log("释放之后的缓存资源", _Asset.name + " 引用次数为 => " + _Asset.refCount)
                UI_Manager._assets[TypeName]._SpriteFrame.splice(i, 1);
            }
        }
        if (len2 >= 1) {
            for (let i = len2 - 1; i >= 0; i--) {
                let _Asset = UI_Manager._assets[TypeName]._SkeletonData[i];
                _Asset.decRef();
                // cc.log("释放之后的缓存资源", _Asset.name + " 引用次数为 => " + _Asset.refCount)
                UI_Manager._assets[TypeName]._SkeletonData.splice(i, 1);
            }
        }
        if (len3 >= 1) {
            for (let i = len3 - 1; i >= 0; i--) {
                let _Asset = UI_Manager._assets[TypeName]._AudioClip[i];
                _Asset.decRef();
                // cc.log("释放之后的缓存资源", _Asset.name + " 引用次数为 => " + _Asset.refCount)
                UI_Manager._assets[TypeName]._AudioClip.splice(i, 1);
            }
        }
        if (len4 >= 1) {
            for (let i = len4 - 1; i >= 0; i--) {
                let _Asset = UI_Manager._assets[TypeName]._Prefab[i];
                _Asset.decRef();
                // cc.log("释放之后的缓存资源", _Asset.name + " 引用次数为 => " + _Asset.refCount)
                UI_Manager._assets[TypeName]._Prefab.splice(i, 1);
            }
        }

        delete UI_Manager._assets[TypeName];

        // cc.log("释放之后的缓存资源", cc.assetManager.assets)
        // cc.log("释放之后的缓存资源", UI_Manager._assets)
    }


    /** 释放特定的 Asset 实例。 @param Asset   */
    ResReleaseAsset(Asset: any) {
        cc.assetManager.releaseAsset(Asset);
    }

    /** 纪录 已加载资源 */
    _assets = {}

    /** 加载资源 
     * @param TypeName 纪录分类储存名 
     * @param UrlPath 资源路径 
     * @param type 资源类型 cc.AudioClip cc.SpriteAtlas cc.Prefab cc.SpriteFrame sp.SkeletonData 
     * @param Block  回调函数 */
    ResourcesLoading(TypeName: string, UrlPath: string, type: any, Block: Function) {
        cc.resources.load(UrlPath, type, (err, resource) => {
            if (err) {
                cc.log(err);
                return;
            }

            if (this._assets[TypeName] == undefined) {
                this._assets[TypeName] = [];
            }

            if (this._assets[TypeName].indexOf(resource) === -1) {
                this._assets[TypeName].push(resource)
            }
            Block(resource);

        });
    }

    /** 释放 纪录已加载资源 
     * @param TypeName  分类储存名  */
    ResourcesClear(TypeName: string) {
        cc.log("纪录得释放前", cc.assetManager.assets);
        let len = this._assets[TypeName].length;
        for (let i = len - 1; i >= 0; i--) {
            let asset = this._assets[TypeName][i];
            cc.assetManager.releaseAsset(asset);
        }
        this._assets[TypeName] = [];
        cc.log("纪录得释放后", cc.assetManager.assets, "\n");
    }


    /**
     * 打开提示框 
     * @param type  0提示 1选择-无视频 2选择-视频
     * @param str 提示内容
     * @param _Callback 回调函数
     */
    OpenPopup(type: number, str: string, _Callback: Function) {

        // popupNode.parent = cc.find("Canvas");
        UI_ObjectPool.instance.create_CS_Enemy("Popup", function (popupNode) {
            popupNode.setPosition(cc.v3(0, 0));
            cc.director.getScene().addChild(popupNode);
            popupNode.zIndex = 1000;

            let WndProc = function (choice, ObjectPup) {
                cc.log(`%c 弹出窗口 =>  选择结果 ${choice} `, ' font-size : 10px ; color : #FDD882 ;');
                UI_ObjectPool.instance.Killed_CS_Enemy("Popup", ObjectPup);
                if (_Callback) {
                    _Callback(choice);
                }
            }

            // cc.log( popupNode._components )
            // cc.log(popupNode._components[0].name)
            // cc.log(popupNode._components[1].name)

            popupNode.getComponent("Popup").init(type, str, WndProc);

            let PingBiCeng = popupNode.getChildByName("PingBiCeng");
            let DiBanNode = popupNode.getChildByName("DiBan");
            PingBiCeng.active = true;
            DiBanNode.scale = 0;

            cc.tween(DiBanNode)
                .to(0, { scale: 0.8 })
                .to(0.3, { scale: 1 })
                .call(() => {
                    PingBiCeng.active = false;
                })
                .start()
        })
    }

    /**
     * 漂浮的图
     * @param scale 缩放值
     * @param startNode 起点节点
     * @param endNode 终点节点
     * @param imgUrl 图片路径
     * @param TXTNum 提示文字
     * @param _Callback 回调
     * 
     */
    AddFloatSprite(scale: number, startNode: cc.Node, endNode: cc.Node, imgUrl: string, TXTNum: number, _Callback: Function = null): void {


        // 局部 转 世界 坐标
        let WorldPosition1 = startNode.parent.convertToWorldSpaceAR(startNode.getPosition());
        // 世界 转 局部 坐标
        let Position1 = cc.director.getScene().convertToNodeSpaceAR(WorldPosition1);

        // 局部 转 世界 坐标
        let WorldPosition2 = endNode.parent.convertToWorldSpaceAR(endNode.getPosition());
        // 世界 转 局部 坐标
        let Position2 = cc.director.getScene().convertToNodeSpaceAR(WorldPosition2);

        UI_ObjectPool.instance.create_CS_Enemy("FloatSprite", function (pre) {
            let FloatNode = pre;
            FloatNode.setPosition(Position1);
            // FloatNode.opacity = 100;
            cc.director.getScene().addChild(FloatNode);

            let Sprite = FloatNode.getChildByName("icon");
            let Txt = FloatNode.getChildByName("Num");

            Txt.getComponent(cc.Label).string = `x${FuncCommon.Funcformat_0(TXTNum)}`;

            Sprite.scale = scale;
            Sprite.anchorX = 0.5;
            Sprite.anchorY = 0;
            cc.resources.load(imgUrl, cc.SpriteFrame, (err, _Asset: cc.SpriteFrame) => {
                if (err) {
                    cc.log(err);
                    _Asset = null;
                    // return;
                }
                // 当需要使用资源时，增加其引用
                // _Asset.addRef();
                Sprite.getComponent(cc.Sprite).spriteFrame = _Asset;

                let distance = Position1.sub(Position2).mag();
                let time = distance / 400;
                cc.tween(FloatNode)
                    .to(time, { position: cc.v3(Position2) }, { easing: "circInOut" })  // expoIn  circIn circInOut
                    .call(() => {
                        // _Asset.decRef();
                        UI_ObjectPool.instance.Killed_CS_Enemy("FloatSprite", FloatNode);
                        if (_Callback) {
                            _Callback();
                        }
                    })
                    .start()
            });
        });
    }


    /** 上一次时间 */
    LastTime: number = 0;
    /** 上一次内容 */
    LastStr: string = "";

    /**
     * 漂浮的文字
     * @param str 文字
     * @param startNode 起点节点
     * @param parentNode 添加节点
     */
    AddFloatLabel(str: string, startNode: cc.Node = null): void {

        let Time = new Date().getTime();
        if (this.LastStr == str && this.LastTime >= Time)  // 1秒之中内相同内容不重复提示
        {
            return;
        }

        this.LastTime = Time + 1000;
        this.LastStr = str;

        let Position = cc.v2(0, 0);
        if (startNode == null) {
            Position = cc.v2(cc.winSize.width / 2, cc.winSize.height / 2);
        } else {
            // 局部 转 世界 坐标
            let WorldPosition = startNode.parent.convertToWorldSpaceAR(startNode.getPosition());

            // 世界 转 局部 坐标
            Position = cc.director.getScene().convertToNodeSpaceAR(WorldPosition);
        }

        UI_ObjectPool.instance.create_CS_Enemy("FloatLabel", function (pre) {
            let FloatNode = pre;
            FloatNode.setPosition(Position.x, Position.y - 400);
            FloatNode.opacity = 255;

            cc.director.getScene().addChild(FloatNode);

            FloatNode.getComponent(cc.Label).string = str;
            cc.tween(FloatNode)
                .to(5, { position: cc.v3(Position.x, Position.y + 200), opacity: 0 }, { easing: "circInOut" })  // expoIn  circIn circInOut
                .delay(0.1)
                .call(() => {
                    UI_ObjectPool.instance.Killed_CS_Enemy("FloatLabel", FloatNode);
                })
                .start()
        })

    }

} 