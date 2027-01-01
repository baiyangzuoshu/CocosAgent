import { gameContext } from '@cocos/runtime/web'
import { httpServer } from "../Model/network/httpSever";

/** 修改热更新文件 */
export class modifyManifest {

    /** 
     * 读取远程信息
     * @param nativeUrl 本地project.manifest文件地址
     * @param resultCallback 修改manifest文件后回调
     */
    static getRemoteFile(nativeUrl: string, resultCallback: Function,) {
        httpServer.httpGet("http://8.142.24.253:10200/dispose/getGameDispose?field=dispose&key=HotUpdateUrl", function (json) {
            let value = json.value;
            cc.log(`新的升级包地址${value}`);
            modifyManifest.checkNeedModifyManifest(nativeUrl, value, resultCallback);
        })
    }

    /**
     * 检测是否需要修改.manifest文件 
     * @param nativeUrl 本地project.manifest文件地址
     * @param HotUpdateUrl 新的升级包地址
     * @param resultCallback 修改manifest文件后回调
     */
    static checkNeedModifyManifest(nativeUrl: string, HotUpdateUrl: string, resultCallback: Function) {

        let tempUpdateUrl = (gameContext?.storage ?? cc.sys.localStorage).getItem('appHotUpdateUrl');

        if (!tempUpdateUrl) // 未存储过
        {
            (gameContext?.storage ?? cc.sys.localStorage).setItem("appHotUpdateUrl", HotUpdateUrl);
        }
        else // 存储过
        {
            if (tempUpdateUrl == HotUpdateUrl) // 地址未改变 直接热更新
            {
                resultCallback();
                return;
            }
            else // 地址已改变
            {
                (gameContext?.storage ?? cc.sys.localStorage).setItem("appHotUpdateUrl", HotUpdateUrl);
            }
        }

        // 修改manifest文件
        this.modifyAppLoadUrlForManifestFile(nativeUrl, HotUpdateUrl, resultCallback);
    }

    /**
      * 修改.manifest文件
     * @param nativeUrl 本地project.manifest文件地址
     * @param HotUpdateUrl 新的升级包地址
     * @param resultCallback 修改manifest文件后回调
      */
    static modifyAppLoadUrlForManifestFile(nativeUrl, HotUpdateUrl, resultCallback) {
        try {
            if (jsb.fileUtils.isFileExist(jsb.fileUtils.getWritablePath() + 'remote-asset/project.manifest'))  // 再次
            {

                cc.log("有下载的manifest文件");

                let storagePath = ((jsb.fileUtils ? jsb.fileUtils.getWritablePath() : '/') + 'remote-asset');
                let loadManifest = jsb.fileUtils.getStringFromFile(storagePath + '/project.manifest');

                // 格式化文件
                let manifestObject = JSON.parse(loadManifest);

                // 修改文件
                manifestObject.packageUrl = HotUpdateUrl;
                manifestObject.remoteManifestUrl = HotUpdateUrl + 'project.manifest';
                manifestObject.remoteVersionUrl = HotUpdateUrl + 'version.manifest';

                // 存储文件
                let isWritten = jsb.fileUtils.writeStringToFile(JSON.stringify(manifestObject), storagePath + '/project.manifest');
                if (isWritten) {
                    cc.log("再次 修改且储存成功", storagePath + '/project.manifest');
                    cc.log("再次 修改且储存成功", JSON.stringify(manifestObject));
                }

                resultCallback();

            }
            else  // 首次 
            {
                cc.log("修改原始manifest文件");

                let storagePath = ((jsb.fileUtils ? jsb.fileUtils.getWritablePath() : '/') + 'remote-asset');

                if (!jsb.fileUtils.isDirectoryExist(storagePath)) // 不存在
                {
                    // 创建一个
                    jsb.fileUtils.createDirectory(storagePath);
                }

                let originManifest = jsb.fileUtils.getStringFromFile(nativeUrl);

                // 格式化文件
                let manifestObject = JSON.parse(originManifest);

                // 修改文件
                manifestObject.packageUrl = HotUpdateUrl;
                manifestObject.remoteManifestUrl = HotUpdateUrl + 'project.manifest';
                manifestObject.remoteVersionUrl = HotUpdateUrl + 'version.manifest';

                // 存储文件
                let isWritten = jsb.fileUtils.writeStringToFile(JSON.stringify(manifestObject), storagePath + '/project.manifest');
                if (isWritten) {
                    cc.log("首次 修改且储存成功", storagePath + '/project.manifest');
                    cc.log("首次 修改且储存成功", JSON.stringify(manifestObject));
                }

                resultCallback();
            }
        } catch (error) {
            cc.log("读写manifest文件错误!!!(请看错误详情-->) ", error);
        }
    }

}


export class HotOptions {
    /** 关于版本号 */
    OnVersionInfo: Function;
    /** 需要不断更新 */
    OnNeedToUpdate: Function;
    /** 不需要更新 */
    OnNoNeedToUpdate: Function;
    /** 更新失败 */
    OnUpdateFailed: Function;
    /** 更新成功 */
    OnUpdateSucceed: Function;
    /** 更新进度 */
    OnUpdateProgress: Function;

    check() {
        for (let key in this) {
            if (key !== 'check') {
                if (!this[key]) {
                    cc.log(`参数HotOptions.${key}未设置！`);
                    return false;
                }
            }
        }
        return true
    }
}

export class HotUpdate {
    _assetsMgr: jsb.AssetsManager = null;
    _options: HotOptions = null;
    _state = HotUpdate.State.None;

    static State = {
        None: 0,
        Check: 1,
        Update: 2,
    }

    /** 初始化 */
    init(projectManifest: cc.Asset, opt: HotOptions) {

        if (!cc.sys.isNative) { return; }

        if (!opt.check()) { return; }

        this._options = opt;

        if (this._assetsMgr) { return; }

        cc.log("========================搜索路径========================");
        let searchPaths = jsb.fileUtils.getSearchPaths();
        for (let i = 0; i < searchPaths.length; i++) {
            cc.log("[" + i + "]: " + searchPaths[i]);
        }
        cc.log("======================================================");


        let url = projectManifest.nativeUrl;
        if (cc.loader.md5Pipe) {
            url = cc.loader.md5Pipe.transformURL(url)
        }
        let storagePath = ((jsb.fileUtils ? jsb.fileUtils.getWritablePath() : '/') + 'remote-asset');

        this._assetsMgr = new jsb.AssetsManager(url, storagePath, (versionA, versionB) => {

            cc.log(`版本对比   客户端版本=>${versionA}   服务端版本=>${versionB}`);

            this._options.OnVersionInfo({ local: versionA, server: versionB });

            let vA = versionA.split('.');
            let vB = versionB.split('.');
            for (let i = 0; i < vA.length; ++i) {
                let a = parseInt(vA[i]);
                let b = parseInt(vB[i] || '0');
                if (a !== b) {
                    return a - b;
                }
            }
            if (vB.length > vA.length) {
                return -1;
            } else {
                return 0;
            }
        });

        this._assetsMgr.setVerifyCallback((assetsFullPath, asset) => {
            let { compressed, md5, path, size } = asset;
            if (compressed) {
                return true;
            } else {
                return true;
            }
        })

        if (cc.sys.os === cc.sys.OS_ANDROID) {
            // 安卓手机设置 最大并发任务数量限制为2
            // this._assetsMgr.setMaxConcurrentTask(10);
        }

        let localManifest = this._assetsMgr.getLocalManifest()

        cc.log('[HotUpdate] 热更新资源存放路径: ' + storagePath);
        cc.log('[HotUpdate] 本地manifest路径: ' + url);
        cc.log('[HotUpdate] local packageUrl: ' + localManifest.getPackageUrl());
        cc.log('[HotUpdate] project.manifest remote url: ' + localManifest.getManifestFileUrl());
        cc.log('[HotUpdate] version.manifest remote url: ' + localManifest.getVersionFileUrl());
    }


    /** 检查更新 */
    checkUpdate() {
        if (!this._assetsMgr) {
            cc.log('请先初始化')
            return;
        }

        if (this._assetsMgr.getState() === jsb.AssetsManager.State.UNINITED) {
            cc.error('未初始化')
            return;
        }
        if (!this._assetsMgr.getLocalManifest().isLoaded()) {
            cc.log('加载本地 manifest 失败 ...');
            return;
        }
        this._assetsMgr.setEventCallback(this._hotUpdateCallBack.bind(this));

        this._state = HotUpdate.State.Check;
        // 下载version.manifest,进行版本比对
        this._assetsMgr.checkUpdate();
    }

    /** 开始更新  */
    hotUpdate() {
        if (!this._assetsMgr) {
            cc.log('请先初始化')
            return
        }
        this._assetsMgr.setEventCallback(this._hotUpdateCallBack.bind(this));
        this._state = HotUpdate.State.Update;
        this._assetsMgr.update();
    }

    _hotUpdateCallBack(event: jsb.EventAssetsManager) {
        let code = event.getEventCode();
        cc.log(`hotUpdate Code: ${code}`);
        switch (code) {
            case jsb.EventAssetsManager.UPDATE_PROGRESSION:
                {
                    cc.log('热更新中...')
                    if (this._state === HotUpdate.State.Update) {
                        this._options.OnUpdateProgress && this._options.OnUpdateProgress(event);
                    } else {
                        // 检查状态下,不回调更新进度
                    }
                }
                break;
            case jsb.EventAssetsManager.UPDATE_FINISHED:
                {
                    cc.log('热更新完成,即将重启游戏. ' + event.getMessage());
                    this._assetsMgr.setEventCallback(null)
                    let searchPaths = jsb.fileUtils.getSearchPaths();
                    let newPaths = this._assetsMgr.getLocalManifest().getSearchPaths();
                    cc.log("[HotUpdate] 搜索路径: " + JSON.stringify(newPaths));
                    Array.prototype.unshift(searchPaths, newPaths);
                    (gameContext?.storage ?? cc.sys.localStorage).setItem('HotUpdateSearchPaths', JSON.stringify(searchPaths));

                    jsb.fileUtils.setSearchPaths(searchPaths);
                    this._options.OnUpdateSucceed && this._options.OnUpdateSucceed();
                }
                break;
            case jsb.EventAssetsManager.ALREADY_UP_TO_DATE:
                {
                    cc.log("已经和远程版本一致,无须热更新");
                    this._options.OnNoNeedToUpdate && this._options.OnNoNeedToUpdate(code)
                }
                break;
            case jsb.EventAssetsManager.NEW_VERSION_FOUND:
                {
                    cc.log('发现新版本,请更新');
                    this._options.OnNeedToUpdate && this._options.OnNeedToUpdate(code);
                }
                break;
            case jsb.EventAssetsManager.ERROR_PARSE_MANIFEST:
                {
                    cc.log('热更新 下载远程manifest文件失败,跳过热更.');
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
            case jsb.EventAssetsManager.ERROR_NO_LOCAL_MANIFEST:
                {
                    cc.log('未找到本地清单文件,已跳过热更新');
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
            case jsb.EventAssetsManager.UPDATE_FAILED:
                {
                    cc.log('更新失败,已跳过热更新');
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
            case jsb.EventAssetsManager.ERROR_UPDATING:
                {
                    cc.log('资源更新错误,已跳过热更新');
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
            case jsb.EventAssetsManager.ERROR_DOWNLOAD_MANIFEST:
                {
                    cc.log('下载时出错');
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
            case jsb.EventAssetsManager.ASSET_UPDATED:
                {
                    // 不予理会的消息事件
                }
                break;
            default:
                {
                    cc.log('热更新  各种原因导致失败.');
                    this._assetsMgr.setEventCallback(null)
                    this._options.OnUpdateFailed && this._options.OnUpdateFailed(code);
                }
                break;
        }
    }

}

const { ccclass, property } = cc._decorator;
/** 热更新脚本 */
@ccclass("scene_HotUpdate") export default class scene_HotUpdate extends cc.Component {
    /** 本地 project.manifest 资源信息文件 */
    @property({ displayName: 'project.manifest', type: cc.Asset, tooltip: "本地 project.manifest 资源信息文件" })
    projectManifest: cc.Asset = null;

    /** 版本号 */
    @property({ displayName: 'versionLabel', type: cc.Label, tooltip: "版本号" })
    versionLabel: cc.Label = null;

    /** 热更新进度条 */
    @property({ displayName: 'updateProgress', type: cc.ProgressBar, tooltip: "热更新进度条" })
    updateProgress: cc.ProgressBar = null;

    /** 消息提示 */
    @property({ displayName: 'tipsLabel', type: cc.Label, tooltip: "消息提示" })
    tipsLabel: cc.Label = null;


    /** 提示框  节点*/
    @property({ displayName: 'DialogLayer', type: cc.Node, tooltip: "提示框 节点" })
    DialogLayer: cc.Node = null;

    /** 提示框 确定按钮 */
    @property({ displayName: 'okBtn', type: cc.Node, tooltip: "提示框 确定按钮" })
    okBtn: cc.Node = null;

    /** 提示框 取消按钮 */
    @property({ displayName: 'cancelBtn', type: cc.Node, tooltip: "提示框 取消按钮" })
    cancelBtn: cc.Node = null;

    /** 提示框 提示语*/
    @property({ displayName: 'tipsLabelTxt', type: cc.Label, tooltip: "提示框 提示语" })
    tipsLabelTxt: cc.Label = null;

    _okCb: Function = null;
    _cancelCb: Function = null;

    options: HotOptions = null;
    hotInstance: HotUpdate = null;

    start() {
        //销毁所有子节点,并释放所有它们对其它对象的引用
        // this.node.destroyAllChildren();
    }


    /**
     * 按钮
     * @param word 提示文字
     * @param okCb  确认回调
     * @param cancelCb 取消回调
     */
    showTipsWithOkBtn(word: string, okCb: Function, cancelCb: Function = null) {
        this.tipsLabelTxt.string = word;

        if (cancelCb == null) // 一个按钮
        {
            this.okBtn.active = true;
            this.cancelBtn.active = false;

            this._okCb = okCb;
            this._cancelCb = null;
        }
        else // 两个按钮
        {
            this.okBtn.active = true;
            this.cancelBtn.active = false;

            this._okCb = okCb;
            this._cancelCb = cancelCb;

        }
    }

    /** 确认按钮 */
    onClickBtnOk() {
        if (this._okCb) {
            this._okCb();
        }
        this.DialogLayer.active = false;
        this._okCb = null;
        this._cancelCb = null;
    }

    /** 取消按钮 */
    onClickBtnCancel() {
        if (this._cancelCb) {
            this._cancelCb();
        }
        this.DialogLayer.active = false;
        this._okCb = null;
        this._cancelCb = null;
    }



    onLoad() {
        this.tipsLabel.string = '';
        this.versionLabel.string = '';
        this.updateProgress.progress = 0;
        this.DialogLayer.active = false;


        if (!cc.sys.isNative) {
            cc.log('web 平台不需要热更新');
            this._enterGame();
        } else {

            cc.log(`本地资源信息文件 =>(目标平台资源的 URL :${this.projectManifest.nativeUrl}) `);
            // assets/main/native/66/66041edb-7344-4505-9463-b7d31a5fd086.manifest

            modifyManifest.getRemoteFile(this.projectManifest.nativeUrl, this.onLoadHotUp);
        }
    }

    /** 热更新开始 */
    onLoadHotUp() {

        this.options = new HotOptions();
        this.hotInstance = new HotUpdate();

        let _this = this;

        this.options.OnVersionInfo = (data) => {
            let { local, server } = data;
            this.versionLabel.string = `客户端版本:${local}    服务端版本:${server}`;
        };

        this.options.OnUpdateProgress = (event: jsb.EventAssetsManager) => {

            let bytes = event.getDownloadedBytes() + '/' + event.getTotalBytes();
            let files = event.getDownloadedFiles() + '/' + event.getTotalFiles();
            let file = event.getPercentByFile().toFixed(2);
            let byte = event.getPercent().toFixed(2);
            let msg = event.getMessage();

            cc.log(msg);
            cc.log('[update]: 进度=' + file);

            _this.updateProgress.progress = parseFloat(file);
            _this.tipsLabel.string = '正在更新中,请耐心等待';

        };

        this.options.OnNeedToUpdate = (data) => {
            _this.hotInstance.hotUpdate();
            // _this.DialogLayer.active = true;
            // _this.showTipsWithOkBtn('检测到新版本,点击确定开始更新', () => {
            //     _this.hotInstance.hotUpdate();
            // });
        };

        this.options.OnNoNeedToUpdate = () => {
            _this._enterGame();
        };


        this.options.OnUpdateFailed = () => {
            _this.tipsLabel.string = '更新失败';
            _this.DialogLayer.active = true;
            _this.showTipsWithOkBtn('更新失败,点击重试', () => {
                _this.hotInstance.checkUpdate();
            });
        };

        this.options.OnUpdateSucceed = () => {
            _this.tipsLabel.string = '更新成功';
            _this.DialogLayer.active = true;
            _this.showTipsWithOkBtn('更新成功,点击确定重启游戏', () => {
                // cc.audioEngine.stopAll();
                cc.game.restart();
            });
        };


        // 初始化
        this.hotInstance.init(this.projectManifest, this.options);

        cc.log("检查热更新");
        if (this.projectManifest) {
            this.tipsLabel.string = '正在获取版本...';
            this.hotInstance.checkUpdate();
        }
    }

    /** 进入游戏 */
    _enterGame() {
        cc.log('进入游戏成功');
        this.updateProgress.node.active = false;
        cc.director.loadScene('StartScene');
    }


}

