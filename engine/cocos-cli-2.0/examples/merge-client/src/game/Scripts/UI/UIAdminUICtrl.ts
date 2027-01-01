import { MD5 } from '../../FrameWork/Lib/MD5';
import HttpManager from '../../FrameWork/manager/HttpManager';
import { UIManager } from '../../FrameWork/manager/UIManager';
import { HttpNet } from '../../FrameWork/Net/HttpNet';
import { ServiceLocator } from '../../FrameWork/ServiceLocator';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { HttpRequestBlockedMessage, NetRequestCode, ServiceName } from '../Config/Constant';
import { UIName } from '../Config/UIName';
import { UIControllerName, UIEventName } from '../Config/UIEventName';
import type { IJsonService } from '../Service/JsonService';
import MainEnvironment, { EnvironmentParam } from '../Main/MainEnvironment';
import type { WeatherLayer } from '../Main/MainWeather';
import PlayerManager from '../Manager/PlayerManager';
import { NetManager } from '../Net/NetManager';
import { type effectRequest, type ErrorResponse, type ResponseData } from '../Config/types';
interface HttpResponseDataSetter {
    setData(res: ResponseData, msgId: string): void;
}

interface AdminFogBagResult {
    'added_items': { 'id': number }[];
    'fog_bag_count': number;
}

interface AdminItemInfoLabelOptions {
    template: cc.Node;
    parent: cc.Node;
    name: string;
    text: string;
    x: number;
    y: number;
    width: number;
    fontSize: number;
    lineHeight: number;
}

type EnvironmentOption = [EnvironmentParam, string] | null;

interface EnvironmentTab {
    layer: 'basic' | WeatherLayer;
    options: EnvironmentOption[];
}

function rgbOptions(red: EnvironmentParam, green: EnvironmentParam, blue: EnvironmentParam): EnvironmentOption[] {
    return [[red, '红 R'], [green, '绿 G'], [blue, '蓝 B'], null];
}

const Param = EnvironmentParam;
const environmentTabs: EnvironmentTab[] = [
    {
        layer: 'basic',
        options: [
            [Param.Strength, '滤镜强度'], [Param.Dawn, '晨光强度'], [Param.Dusk, '暮色强度'], [Param.Night, '夜色强度'],
            [Param.RainShade, '雨天暗度'], [Param.RainOpacity, '雨丝亮度'], [Param.RainDensity, '雨丝密度'], [Param.RainSpeed, '雨丝速度'],
        ],
    },
    {
        layer: 'dawn',
        options: [
            ...rgbOptions(Param.DawnRed, Param.DawnGreen, Param.DawnBlue),
            [Param.DawnX, '光源 X'], [Param.DawnY, '光源 Y'], [Param.DawnRadius, '光晕半径'], [Param.Mist, '晨雾浓度'],
        ],
    },
    {
        layer: 'dusk',
        options: [
            ...rgbOptions(Param.DuskRed, Param.DuskGreen, Param.DuskBlue),
            [Param.DuskX, '光源 X'], [Param.DuskY, '光源 Y'], [Param.DuskRadius, '光晕半径'], [Param.Dusk, '暮色强度'],
        ],
    },
    {
        layer: 'night',
        options: [
            ...rgbOptions(Param.NightRed, Param.NightGreen, Param.NightBlue),
            [Param.NightX, '月光 X'], [Param.NightY, '月光 Y'], [Param.NightRadius, '光晕半径'], [Param.Night, '夜色强度'],
        ],
    },
    {
        layer: 'rain',
        options: [
            ...rgbOptions(Param.RainRed, Param.RainGreen, Param.RainBlue),
            [Param.RainLength, '雨丝长度'], [Param.RainWidth, '雨丝粗细'], [Param.RainAngle, '倾斜角度'], [Param.RainSpeed, '雨丝速度'],
        ],
    },
];

export default class UIAdminUICtrl extends UIComponent {
    // 每次请求都会新发道具，关闭再打开后台也要等上一次请求结束。
    private static sendingFogBag = false;
    private token = '';
    private httpNet!: HttpNet;
    private readonly environmentSliders: cc.Node[] = [];
    private environmentTab = environmentTabs[0];

    onLoad() {
        super.onLoad();
        this.initDefaultValue();
        this.initCommonItemInfo();
        this.AddButtonListener('bg/btn_close', this.closeEvent, this);
        this.AddButtonListener('bg/level/btn_ok', this.levelEvent, this);
        this.AddButtonListener('bg/add/btn_ok', this.addEvent, this);
        this.AddButtonListener('bg/fogBag/btn_ok', this.sendFogBagItems, this);
        this.AddButtonListener('bg/delete/btn_ok', this.deleteEvent, this);
        this.AddButtonListener('bg/order/btn_ok', this.orderEvent, this);
        this.AddButtonListener('bg/texiao/btn_ok', this.texiaoEvent, this);
        this.httpNet = new HttpNet();
        this.netAdminLogin();
        this.refreshEffectModeLabel();
        this.initEnvironmentControls();
    }

    private getEnvironment(): MainEnvironment | null {
        const main = UIManager.Instance.GetUIView(UIName.UIMain);
        const day = main?.getChildByName('day');
        const hasDay = cc.isValid(day, true) && day.activeInHierarchy;
        const environment = hasDay ? day.getComponent(MainEnvironment) : null;
        if (cc.isValid(environment, true) && environment.enabledInHierarchy) {
            return environment;
        }

        this.setEnvironmentPreview(false);
        this.setEnvironmentPanel(false);
        return null;
    }

    private initEnvironmentControls(): void {
        if (this.getChildByUrl('bg/dayBtn')) {
            this.AddButtonListener('bg/dayBtn', () => {
                this.emitUI(UIEventName.UIMain_ToggleEnvironment);
                this.refreshEnvironmentControls();
            }, this);
        }
        this.AddButtonListener('environment/controls/btn_switch', () => {
            const current = this.getEnvironment();
            if (!current) return;
            current.nextPreview();
            this.showEnvironmentTab(current, environmentTabs[0]);
        }, this);
        this.AddButtonListener('environment/controls/btn_reset', () => {
            const current = this.getEnvironment();
            if (!current) return;
            current.resetParameters();
            this.showEnvironmentTab(current, this.environmentTab);
        }, this);
        this.AddButtonListener('environment/controls/btn_preview', () => {
            if (this.getEnvironment()) this.setEnvironmentPreview(this.getChildByUrl('bg').active);
        }, this);
        for (const tab of environmentTabs) {
            this.AddButtonListener(`environment/controls/tabs/btn_${tab.layer}`, () => {
                const current = this.getEnvironment();
                if (!current) return;
                if (tab.layer !== 'basic') current.previewLayer(tab.layer);
                this.showEnvironmentTab(current, tab);
            }, this);
        }

        const template = this.getChildByUrl('environment/controls/slider');
        this.environmentSliders.push(template);
        for (let index = 1; index < this.environmentTab.options.length; index++) {
            const node = cc.instantiate(template);
            node.name = `slider${index}`;
            node.parent = template.parent;
            node.setPosition(index < 4 ? template.x : -template.x, template.y - (index % 4) * 68);
            this.environmentSliders.push(node);
        }
        this.refreshEnvironmentControls();
    }

    private refreshEnvironmentControls(): void {
        const environment = this.getEnvironment();
        if (!environment) return;
        this.setEnvironmentPanel(true);
        this.showEnvironmentTab(environment, this.environmentTab);
    }

    private setEnvironmentPanel(active: boolean): void {
        this.getChildByUrl('environment').active = active;
        const label = this.getChildByUrl('bg/dayBtn/label');
        const check = this.getChildByUrl('bg/dayBtn/check');
        if (label && check) {
            label.getComponent(cc.Label).string = active ? '关闭天气' : '开启天气';
            label.x = active ? 12 : 0;
            check.active = active;
        }
        this.layoutTools();
    }

    private layoutTools(): void {
        const info = this.getChildByUrl('bg/itemInfo');
        if (!info) return;
        const bg = this.getChildByUrl('bg');
        const environment = this.getChildByUrl('environment');
        const gap = 12;
        const margin = 24;
        const contentHeight = -info.y + (info.active ? info.height : 0);
        bg.height = contentHeight + gap + (environment.active ? environment.height + gap : 0);
        const view = cc.view.getVisibleSize();
        const scale = Math.min(1, (view.width - margin * 2) / bg.width, (view.height - margin * 2) / bg.height);
        bg.scale = scale;
        bg.y = view.height / 2 - margin;
        environment.scale = scale;
        environment.y = bg.y - (contentHeight + gap + environment.height * (1 - environment.anchorY)) * scale;
    }

    private showEnvironmentTab(environment: MainEnvironment, tab: EnvironmentTab): void {
        this.environmentTab = tab;
        this.getChildByUrl('environment/mode').getComponent(cc.Label).string = `地图滤镜：${environment.previewLabel}`;
        const selected = this.getChildByUrl('environment/controls/tabs/selected');
        for (const item of environmentTabs) {
            const button = this.getChildByUrl(`environment/controls/tabs/btn_${item.layer}`);
            button.color = item === tab ? cc.color(17, 90, 153) : cc.color(72, 98, 126);
            if (item === tab) selected.x = button.x;
        }
        const colors = [cc.color(209, 75, 72), cc.color(38, 148, 99), cc.color(49, 133, 197)];
        this.environmentSliders.forEach((slider, index) => {
            const option = tab.options[index];
            slider.active = !!option;
            if (!option) return;
            slider.getChildByName('title').getComponent(cc.Label).string = option[1];
            slider.getChildByName('fill').color = tab.layer !== 'basic' && index < 3 ? colors[index] : colors[2];
            this.refreshEnvironmentSlider(environment, index);
        });
        this.refreshSwatch(environment);
    }

    private refreshSwatch(environment: MainEnvironment): void {
        const swatch = this.getChildByUrl('environment/controls/swatch');
        swatch.active = this.environmentTab.layer !== 'basic';
        if (!swatch.active) return;
        const channel = (index: number): number => Math.round(environment.getParameter(this.environmentTab.options[index][0]) * 255);
        const color = cc.color(channel(0), channel(1), channel(2));
        swatch.getChildByName('color').color = color;
        swatch.getChildByName('hex').getComponent(cc.Label).string = `#${color.toHEX('#rrggbb').toUpperCase()}`;
    }

    private onEnvironmentSlide(event: cc.Event.EventTouch): void {
        const environment = this.getEnvironment();
        if (!environment) return;
        const slider = event.currentTarget as cc.Node;
        const index = this.environmentSliders.indexOf(slider);
        const option = this.environmentTab.options[index];
        if (!option) return;
        const track = slider.getChildByName('track');
        const progress = track.convertToNodeSpaceAR(event.getLocation()).x / track.width + track.anchorX;
        const { min, max, unit } = MainEnvironment.parameterRange(option[0]);
        const scale = unit === 'rgb' ? 255 : unit === 'degrees' ? 10 : 100;
        const value = Math.round((min + progress * (max - min)) * scale) / scale;
        environment.setParameter(option[0], value);
        this.refreshEnvironmentSlider(environment, index);
        if (unit === 'rgb') this.refreshSwatch(environment);
    }

    private refreshEnvironmentSlider(environment: MainEnvironment, index: number): void {
        const slider = this.environmentSliders[index];
        const param = this.environmentTab.options[index][0];
        const { min, max, unit } = MainEnvironment.parameterRange(param);
        const value = environment.getParameter(param);
        const fill = slider.getChildByName('fill');
        fill.width = slider.getChildByName('track').width * (value - min) / (max - min);
        slider.getChildByName('handle').x = fill.x + fill.width;
        const label = slider.getChildByName('value').getComponent(cc.Label);
        if (unit === 'rgb') label.string = String(Math.round(value * 255));
        else if (unit === 'degrees') label.string = `${Math.round(value * 10) / 10}°`;
        else label.string = `${Math.round(value * 100)}%`;
    }

    private setEnvironmentPreview(preview: boolean): void {
        this.getChildByUrl('bg').active = !preview;
        this.getChildByUrl('mask').getComponent(cc.Sprite).enabled = !preview;
        this.getChildByUrl('environment/controls/btn_preview/label').getComponent(cc.Label).string = preview ? '返回' : '预览';
    }

    protected onEnable(): void {
        for (const slider of this.environmentSliders) {
            slider.on(cc.Node.EventType.TOUCH_START, this.onEnvironmentSlide, this);
            slider.on(cc.Node.EventType.TOUCH_MOVE, this.onEnvironmentSlide, this);
        }
    }

    protected onDisable(): void {
        for (const slider of this.environmentSliders) {
            slider.off(cc.Node.EventType.TOUCH_START, this.onEnvironmentSlide, this);
            slider.off(cc.Node.EventType.TOUCH_MOVE, this.onEnvironmentSlide, this);
        }
    }

    private initDefaultValue() {
        const roleId = PlayerManager.getInstance().role_id.toString();
        this.getChildByUrl('bg/level/idEditBox').getComponent(cc.EditBox).string = roleId;
        this.getChildByUrl('bg/add/idEditBox').getComponent(cc.EditBox).string = roleId;
        this.getChildByUrl('bg/add/numEditBox').getComponent(cc.EditBox).string = '1';
        this.getChildByUrl('bg/fogBag/idEditBox').getComponent(cc.EditBox).string = roleId;
        this.getChildByUrl('bg/fogBag/numEditBox').getComponent(cc.EditBox).string = '1';
        this.getChildByUrl('bg/delete/idEditBox').getComponent(cc.EditBox).string = roleId;
    }

    private initCommonItemInfo(): void {
        const info = this.getChildByUrl('bg/itemInfo');
        if (!info) return;
        const template = this.getChildByUrl('bg/title/New Node');
        for (let index = 0; index < 10; index++) {
            const id = 10001 + index;
            const itemData = ServiceLocator.get<IJsonService>(ServiceName.Json).getItemData(id);
            const column = Math.floor(index / 5);
            const row = index % 5;
            this.createItemInfoLabel({
                template,
                parent: info,
                name: `commonItemInfo${id}`,
                text: `${id} ${itemData?.name || '未配置'}`,
                x: -270 + column * 280,
                y: -18 - row * 24,
                width: 264,
                fontSize: 23,
                lineHeight: 24,
            });
        }
        this.AddButtonListener('bg/btn_item_info', () => {
            info.active = !info.active;
            const label = this.getChildByUrl('bg/btn_item_info/label').getComponent(cc.Label);
            label.string = info.active ? '收起速查' : '道具速查';
            this.layoutTools();
        }, this);
    }

    private createItemInfoLabel(options: AdminItemInfoLabelOptions): void {
        const node = cc.instantiate(options.template);
        node.name = options.name;
        node.parent = options.parent;
        node.setAnchorPoint(0, 0.5);
        node.setPosition(options.x, options.y);
        node.setContentSize(options.width, options.lineHeight);

        const label = node.getComponent(cc.Label);
        label.string = options.text;
        label.fontSize = options.fontSize;
        label.lineHeight = options.lineHeight;
        label.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        label.overflow = cc.Label.Overflow.CLAMP;
        label.enableWrapText = false;
    }

    deleteEvent() {
        const idEditBox = this.getChildByUrl('bg/delete/idEditBox').getComponent(cc.EditBox);

        this.netAdmindelete(Number(idEditBox.string));
    }

    levelEvent() {
        const idEditBox = this.getChildByUrl('bg/level/idEditBox').getComponent(cc.EditBox);
        const levelEditBox = this.getChildByUrl('bg/level/levelEditBox').getComponent(cc.EditBox);

        this.netAdminlevel(Number(idEditBox.string), Number(levelEditBox.string));
    }

    addEvent() {
        const idEditBox = this.getChildByUrl('bg/add/idEditBox').getComponent(cc.EditBox);
        const itemEditBox = this.getChildByUrl('bg/add/itemEditBox').getComponent(cc.EditBox);
        const numEditBox = this.getChildByUrl('bg/add/numEditBox').getComponent(cc.EditBox);

        this.netAdminitem(Number(idEditBox.string), Number(itemEditBox.string), Number(numEditBox.string));
    }

    private getFogBagReward(): string {
        const input = this.getChildByUrl('bg/fogBag/itemEditBox').getComponent(cc.EditBox).string.trim();
        const count = this.getChildByUrl('bg/fogBag/numEditBox').getComponent(cc.EditBox).string.trim();
        const batch = /[:,：，]/.test(input);
        if (batch && count && count !== '1') {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '批量发送时请将数量栏设为 1' });
            return '';
        }

        const items = ServiceLocator.get<IJsonService>(ServiceName.Json).getFogItemsData();
        const reward = batch ? input : `${input}:${count}`;
        const entries: string[] = [];
        let total = 0;
        for (const entry of reward.split(/[,，]/)) {
            const match = /^(\d+)\s*[:：]\s*(\d+)$/.exec(entry.trim());
            if (!match || Number(match[2]) < 1) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请输入道具 ID 和正整数数量' });
                return '';
            }
            const id = Number(match[1]);
            const num = Number(match[2]);
            if (!items.has(id)) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: `迷雾道具 ID ${id} 不存在` });
                return '';
            }
            total += num;
            if (total > 1000) {
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '单次最多发送 1000 件' });
                return '';
            }
            entries.push(`${id}:${num}`);
        }
        return entries.join(',');
    }

    private sendFogBagItems(button: cc.Button): void {
        if (UIAdminUICtrl.sendingFogBag) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '迷雾道具正在发送中' });
            return;
        }
        if (!this.token) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请等待管理员登录成功' });
            return;
        }
        const input = this.getChildByUrl('bg/fogBag/idEditBox').getComponent(cc.EditBox).string.trim();
        const roleId = Number(input);
        if (!/^\d+$/.test(input) || !Number.isSafeInteger(roleId) || roleId <= 0) {
            this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '请输入有效的角色 ID' });
            return;
        }
        const reward = this.getFogBagReward();
        if (!reward) return;

        UIAdminUICtrl.sendingFogBag = true;
        button.interactable = false;
        const finish = (): boolean => {
            UIAdminUICtrl.sendingFogBag = false;
            if (!cc.isValid(this.node, true) || !cc.isValid(button, true)) return false;
            button.interactable = true;
            return true;
        };
        const unknownResult = '发送结果未确认，请先刷新迷雾仓库再核对';
        this.request<AdminFogBagResult, { 'role_id': number; 'reward': string }>(
            {
                msgId: NetRequestCode.admin_fogbagadd,
                param: { 'role_id': roleId, 'reward': reward },
            },
            data => {
                if (!finish()) return;
                // 管理员可发给其他角色，迷雾背包仍由目标角色刷新 fogboardinfo 后同步。
                const items = data?.['added_items'];
                const text =
                    Array.isArray(items) && items.length && typeof data['fog_bag_count'] === 'number'
                        ? `角色 ${roleId} 迷雾入仓 ${items.length} 件，仓库共 ${data['fog_bag_count']} 件`
                        : unknownResult;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text });
            },
            error => {
                if (!finish()) return;
                const text =
                    error.isHttpError || error['msg'] === HttpRequestBlockedMessage ? error['msg'] : unknownResult;
                this.emitUI(UIControllerName.UIController_uiCommonTip, { text, error });
            },
        );
    }

    orderEvent() {
        this.netAdminOrder();
    }

    texiaoEvent() {
        const mode = PlayerManager.getInstance().gettexiao();
        const id = mode === 0 ? 1 : mode === 1 ? 2 : 0;
        HttpManager.Instance.request<ResponseData, effectRequest>(
            {
                msgId: NetRequestCode.role_effectmode,
                param: { 'id': id },
            },
            this._onEffectModeSuccess.bind(this),
            this._onAdminlevelFailed.bind(this),
        );
    }

    private _onEffectModeSuccess() {
        const playerManager = PlayerManager.getInstance();
        playerManager.settexiao();
        this.refreshEffectModeLabel();
    }

    private refreshEffectModeLabel() {
        const mode = PlayerManager.getInstance().gettexiao();
        const text = mode === 0 ? '当前高特效模式' : mode === 1 ? '当前中特效模式' : '当前低特效模式';
        this.getChildByUrl('bg/texiao/New Node').getComponent(cc.Label).string = text;
    }

    //
    netAdmindelete(id: number) {
        this.request<{ 'token': string }, { role_id: number }>(
            {
                msgId: NetRequestCode.admin_delete,
                param: { 'role_id': id },
            },
            this._onAdminlevelSuccess.bind(this),
            this._onAdminlevelFailed.bind(this),
        );
    }

    netAdminOrder(num: number = 1) {
        const roleId = PlayerManager.getInstance().role_id;
        this.request<ResponseData, { role_id: number; num: number }>(
            {
                msgId: NetRequestCode.admin_order,
                param: { 'role_id': roleId, 'num': num },
            },
            this._onAdminItemSuccess.bind(this),
            this._onAdminlevelFailed.bind(this),
        );
    }

    //
    netAdminitem(id: number, item: number, num: number) {
        this.request<ResponseData, { role_id: number; reward: string }>(
            {
                msgId: NetRequestCode.admin_item,
                param: { 'role_id': id, 'reward': `${item}:${num}` },
            },
            this._onAdminItemSuccess.bind(this),
            this._onAdminlevelFailed.bind(this),
        );
    }
    //
    netAdminlevel(id: number, level: number) {
        this.request<{ 'token': string }, { role_id: number; level: number }>(
            {
                msgId: NetRequestCode.admin_level,
                param: { 'role_id': id, 'level': level },
            },
            this._onAdminlevelSuccess.bind(this),
            this._onAdminlevelFailed.bind(this),
        );
    }

    _onAdminlevelSuccess(_res: { 'token': string }) {
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '修改成功' });
    }

    _onAdminItemSuccess(res: ResponseData) {
        const playerManager = ServiceLocator.get<HttpResponseDataSetter>(ServiceName.Player);
        playerManager.setData(res, 'msgId');
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: '修改成功' });
    }

    _onAdminlevelFailed(res: ErrorResponse) {
        console.error('_onAdminlevelFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }
    //
    netAdminLogin() {
        const val = '123456youlin2026';
        const pwd = MD5.getMD5(val);
        HttpManager.Instance.request<{ 'token': string }, { 'user': string; 'pwd': string }>(
            {
                msgId: NetRequestCode.admin_login,
                param: { 'user': 'admin', 'pwd': pwd },
            },
            this._onAdminLoginSuccess.bind(this),
            this._onAdminLoginFailed.bind(this),
        );
    }

    _onAdminLoginSuccess(res: { 'token': string }) {
        this.token = res['token'];
    }

    _onAdminLoginFailed(res: ErrorResponse) {
        console.error('_onAdminLoginFailed', res);
        this.emitUI(UIControllerName.UIController_uiCommonTip, { text: res['msg'], error: res });
    }

    closeEvent() {
        UIManager.Instance.DestroyUIView(UIName.UIAdmin);
    }

    public request<D, P>(
        data: { msgId: string; param: P },
        onSuccess: (data: D) => void,
        onError: (data: ErrorResponse) => void,
    ): void {
        const msgId = data.msgId;
        const param = data.param;

        if (NetManager.getInstance().isHttpRequestBlocked()) {
            onError({ 'msgId': msgId, 'msg': HttpRequestBlockedMessage });
            return;
        }

        const url = HttpManager.getURL(msgId);
        const reqData = { 'token': this.token, 'param': param };
        this.httpNet.post(url, reqData).then(ret => {
            if (!ret.ok) {
                onError({ 'msgId': msgId, 'msg': ret.data });
                return;
            }

            let responseData: ResponseData;
            try {
                responseData = JSON.parse(ret.text());
            } catch (err) {
                onError({ 'msgId': msgId, 'msg': this.getErrorMessage(err, 'msg.net_parse_error') });
                return;
            }

            if (responseData?.['code'] === 200) {
                onSuccess(responseData['data'] as D);
            } else if (typeof responseData?.['code'] === 'number') {
                onError({
                    'msgId': msgId,
                    'msg': responseData['msg'],
                    'code': responseData['code'],
                    isHttpError: true,
                });
            } else {
                onError({ 'msgId': msgId, 'msg': 'msg.net_parse_error' });
            }
        }, () => onError({ 'msgId': msgId, 'msg': 'msg.net_error' }));
    }

    private getErrorMessage(err: unknown, defaultMsg: string): string {
        if (err instanceof Error && err.message) {
            return err.message;
        }
        if (typeof err === 'string' && err) {
            return err;
        }
        return defaultMsg;
    }
}
