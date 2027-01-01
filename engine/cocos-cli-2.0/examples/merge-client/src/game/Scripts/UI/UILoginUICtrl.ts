import HttpManager from '../../FrameWork/manager/HttpManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { SeverIPs, SoundID } from '../Config/Constant';
import { UIEventName } from '../Config/UIEventName';
import { initializeLoginDataModel } from '../DataModel/base/DataModelBootstrap';
import DataManager from '../Manager/DataManager';
import PlayerManager from '../Manager/PlayerManager';

export class UILoginUICtrl extends UIComponent {
    private btnLogin!: cc.Button;
    private editbox_address!: cc.EditBox;
    private editbox_userName!: cc.EditBox;
    private toggles: cc.Node[] = [];

    onLoad(): void {
        super.onLoad();

        // 初始化按钮和输入框的引用
        this.btnLogin = this.getChildByUrl('loginBtn').getComponent(cc.Button);
        this.editbox_address = this.getChildByUrl('address/New EditBox').getComponent(cc.EditBox);
        this.editbox_userName = this.getChildByUrl('user/New EditBox').getComponent(cc.EditBox);
        this.editbox_userName.string = localStorage.getItem('editbox_userName') || this.editbox_userName.string;
        //
        this.editbox_address.string = SeverIPs.Local;
        this.editbox_address.enabled = false;
        this.editbox_userName.placeholder = '输入本地昵称';
        const servers = this.getChildByUrl('New ToggleContainer');
        servers.scale = 1.65;
        servers.x = -190;
        // 添加登录按钮的点击事件监听器
        this.AddButtonListener('loginBtn', this.clickLogin, this);

        //
        for (let i = 1; i <= 4; i++) {
            const toggleNode = this.getChildByUrl(`New ToggleContainer/toggle${i}`);
            this.toggles.push(toggleNode);

            toggleNode.on('toggle', this.toggleEvent, this);

            if (2 === i) {
                toggleNode.getComponent(cc.Toggle).isChecked = true;
                this.toggleEvent(toggleNode.getComponent(cc.Toggle));
            } else {
                toggleNode.getComponent(cc.Toggle).interactable = false;
            }
        }

        this.addUIEventListener(UIEventName.UILogin_againLogin, this.againLogin, this);
        this.addUIEventListener(UIEventName.UILogin_retryCurrentAccount, this.againLogin, this);
    }

    protected adaptPC() {
        this.getChildByUrl('bg').scale = 1.5;
        this.node.scale = 1.0;
    }

    private toggleEvent(v: cc.Toggle) {
        if ('toggle3<Toggle>' === v.name) {
            this.editbox_address.string = SeverIPs.official;
        } else if ('toggle1<Toggle>' === v.name) {
            this.editbox_address.string = SeverIPs.Test;
        } else if ('toggle2<Toggle>' === v.name) {
            this.editbox_address.string = SeverIPs.Local;
        } else if ('toggle4<Toggle>' === v.name) {
            this.editbox_address.string = SeverIPs.Local18887;
        }
    }

    /**
     * 处理登录按钮点击事件
     */
    public clickLogin(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
        if (this.btnLogin && !this.btnLogin.interactable) return;

        this._enableBtnLogin(false);
        this._startLogin();
    }

    /**
     * 启用或禁用登录按钮
     * @param enable - 是否启用
     */
    private _enableBtnLogin(enable: boolean): void {
        if (this.btnLogin) {
            this.btnLogin.interactable = enable;
        }
    }

    /**
     * 开始登录流程
     */
    private _startLogin(): void {
        if (!this.editbox_address || !this.editbox_userName) {
            return;
        }

        const address = this.editbox_address.string.trim();
        const name = this.editbox_userName.string.trim();
        if (!address) {
            this._enableBtnLogin(true);
            return;
        }

        if (!name) {
            this._enableBtnLogin(true);
            return;
        }
        const loginModel = initializeLoginDataModel(DataManager.getInstance());
        localStorage.setItem('editbox_userName', this.editbox_userName.string);
        HttpManager.setAddress(address);
        PlayerManager.getInstance().HLDDZ_user.nickName = name;

        this.emitUI(UIEventName.UILogin_requestStarted);
        loginModel.netLogin(name, {
            useRootFailureActions: true,
        });
    }

    againLogin() {
        this._startLogin();
    }
}
