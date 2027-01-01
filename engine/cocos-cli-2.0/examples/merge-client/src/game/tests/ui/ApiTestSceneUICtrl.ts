import { ApiTestSuiteKey, runApiTestSuite } from "../api/ApiTests";
import { runLineTaskTableTest } from "../table/LineTaskTableTest";

const { ccclass } = cc._decorator;

type ApiTestButtonConfig = {
    key: TestRunKey;
    title: string;
};

type TestRunKey = ApiTestSuiteKey | "lineTask";

const API_TEST_BUTTONS: ApiTestButtonConfig[] = [
    { key: "all", title: "全部 API" },
    { key: "login", title: "登录" },
    { key: "board", title: "棋盘" },
    { key: "map", title: "地图" },
    { key: "taskActivity", title: "任务/活动" },
    { key: "shop", title: "商店" },
    { key: "lineTask", title: "线性任务表" },
    { key: "guide", title: "引导" },
    { key: "mistBoard", title: "迷雾棋盘" },
    { key: "order", title: "订单" },
    { key: "onhook", title: "挂机/热度" },
    { key: "lottery", title: "抽奖" },
    { key: "competition", title: "金币竞赛" },
    { key: "realPerson", title: "真人 PK" },
    { key: "cardCollection", title: "卡牌收集" },
    { key: "admin", title: "GM" },
];

@ccclass("ApiTestSceneUICtrl")
export default class ApiTestSceneUICtrl extends cc.Component {
    private panel!: cc.Node;
    private buttonPanel!: cc.Node;
    private resultScrollView!: cc.ScrollView;
    private resultContent!: cc.Node;
    private resultLabel!: cc.Label;
    private copyButton!: cc.Button;
    private copyLabel!: cc.Label;
    private detailToggleButton!: cc.Button;
    private detailToggleLabel!: cc.Label;
    private resultText = "";
    private resultSummaryText = "";
    private resultDetailText = "";
    private detailsExpanded = true;
    private copying = false;
    private running = false;
    private readonly testButtons: cc.Button[] = [];

    onLoad(): void {
        this.buildTestPanel();
    }

    private buildTestPanel(): void {
        this.panel = new cc.Node("ApiTestPanel");
        this.node.addChild(this.panel);

        this.buttonPanel = new cc.Node("ApiTestButtonPanel");
        this.panel.addChild(this.buttonPanel);

        const title = this.createLabel("API 接口测试", 44, cc.Color.WHITE);
        title.node.setPosition(0, 475);

        API_TEST_BUTTONS.forEach((config, index) => {
            const button = this.createTestButton(config, index);
            this.testButtons.push(button);
        });

        this.createResultScrollView();
        this.createCopyButton();
        this.createDetailsToggleButton();
        this.setResultText("请选择一个 API 模块开始测试");
    }

    private createLabel(text: string, fontSize: number, color: cc.Color): cc.Label {
        const node = new cc.Node("Label_" + text);
        this.panel.addChild(node);
        const label = node.addComponent(cc.Label);
        label.string = text;
        label.fontSize = fontSize;
        label.lineHeight = fontSize + 8;
        label.node.color = color;
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        return label;
    }

    private createTestButton(config: ApiTestButtonConfig, index: number): cc.Button {
        const node = new cc.Node("Button_" + config.key);
        node.width = 150;
        node.height = 54;
        this.buttonPanel.addChild(node);

        const column = index % 4;
        const row = Math.floor(index / 4);
        node.setPosition(-240 + column * 160, 375 - row * 64);

        const button = node.addComponent(cc.Button);
        button.target = node;
        button.interactable = true;
        button.transition = cc.Button.Transition.NONE;
        const label = node.addComponent(cc.Label);
        label.string = config.title;
        label.fontSize = 24;
        label.lineHeight = 34;
        label.node.color = cc.Color.WHITE;
        label.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        label.verticalAlign = cc.Label.VerticalAlign.CENTER;
        const onButtonClick = () => this.runSuite(config.key);
        node.on("click", onButtonClick, this);
        node.on(cc.Node.EventType.TOUCH_END, onButtonClick, this);
        return button;
    }

    private createCopyButton(): void {
        const node = new cc.Node("CopyApiTestResultButton");
        node.setContentSize(190, 56);
        node.setPosition(220, -20);
        this.panel.addChild(node);

        this.copyButton = node.addComponent(cc.Button);
        this.copyButton.target = node;
        this.copyButton.interactable = true;
        this.copyButton.transition = cc.Button.Transition.NONE;

        this.copyLabel = node.addComponent(cc.Label);
        this.copyLabel.string = "复制结果";
        this.copyLabel.fontSize = 24;
        this.copyLabel.lineHeight = 34;
        this.copyLabel.node.color = cc.Color.WHITE;
        this.copyLabel.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        this.copyLabel.verticalAlign = cc.Label.VerticalAlign.CENTER;

        const copy = () => this.copyResult();
        node.on("click", copy, this);
        node.on(cc.Node.EventType.TOUCH_END, copy, this);
    }

    private createDetailsToggleButton(): void {
        const node = new cc.Node("ToggleApiTestDetailsButton");
        node.setContentSize(190, 56);
        node.setPosition(0, -20);
        this.panel.addChild(node);

        this.detailToggleButton = node.addComponent(cc.Button);
        this.detailToggleButton.target = node;
        this.detailToggleButton.interactable = true;
        this.detailToggleButton.transition = cc.Button.Transition.NONE;

        this.detailToggleLabel = node.addComponent(cc.Label);
        this.detailToggleLabel.string = "收起 JSON";
        this.detailToggleLabel.fontSize = 24;
        this.detailToggleLabel.lineHeight = 34;
        this.detailToggleLabel.node.color = cc.Color.WHITE;
        this.detailToggleLabel.horizontalAlign = cc.Label.HorizontalAlign.CENTER;
        this.detailToggleLabel.verticalAlign = cc.Label.VerticalAlign.CENTER;

        const toggle = () => this.toggleDetails();
        node.on("click", toggle, this);
        node.on(cc.Node.EventType.TOUCH_END, toggle, this);
    }

    private createResultScrollView(): void {
        const scrollNode = new cc.Node("ApiTestResultScrollView");
        scrollNode.setContentSize(640, 560);
        scrollNode.setAnchorPoint(0, 1);
        scrollNode.setPosition(-320, -55);
        this.panel.addChild(scrollNode);

        scrollNode.addComponent(cc.Mask);
        this.resultScrollView = scrollNode.addComponent(cc.ScrollView);
        this.resultScrollView.horizontal = false;
        this.resultScrollView.vertical = true;
        this.resultScrollView.inertia = true;
        this.resultScrollView.elastic = true;

        this.resultContent = new cc.Node("ApiTestResultContent");
        this.resultContent.setAnchorPoint(0, 1);
        this.resultContent.setPosition(0, 0);
        this.resultContent.setContentSize(640, 560);
        scrollNode.addChild(this.resultContent);
        this.resultScrollView.content = this.resultContent;

        const labelNode = new cc.Node("ApiTestResultLabel");
        labelNode.setAnchorPoint(0, 1);
        labelNode.setPosition(0, 0);
        labelNode.setContentSize(640, 560);
        this.resultContent.addChild(labelNode);

        this.resultLabel = labelNode.addComponent(cc.Label);
        this.resultLabel.fontSize = 28;
        this.resultLabel.overflow = cc.Label.Overflow.NONE;
        this.resultLabel.enableWrapText = false;
        this.resultLabel.horizontalAlign = cc.Label.HorizontalAlign.LEFT;
        this.resultLabel.verticalAlign = cc.Label.VerticalAlign.TOP;
        this.resultLabel.lineHeight = 40;
    }

    private setResultText(text: string): void {
        this.resultText = text;
        const detailMarkers = ["接口请求/回包详情：", "线性任务表检查详情："];
        const detailMarker = detailMarkers.find((marker) => text.indexOf(marker) >= 0);
        const detailIndex = detailMarker ? text.indexOf(detailMarker) : -1;
        if (detailIndex >= 0) {
            this.resultSummaryText = text.slice(0, detailIndex).trim();
            this.resultDetailText = text.slice(detailIndex).trim();
        } else {
            this.resultSummaryText = text;
            this.resultDetailText = "";
        }
        this.detailsExpanded = true;
        this.renderResultText();
        if (this.copyLabel) {
            this.copyLabel.string = "复制结果";
        }
    }

    private toggleDetails(): void {
        if (!this.resultDetailText) {
            return;
        }
        this.detailsExpanded = !this.detailsExpanded;
        this.renderResultText();
    }

    private renderResultText(): void {
        const displayText = this.detailsExpanded && this.resultDetailText
            ? `${this.resultSummaryText}\n\n${this.resultDetailText}`
            : this.resultSummaryText;
        const wrappedLines: string[] = [];
        displayText.split("\n").forEach((line) => {
            wrappedLines.push(this.wrapResultLine(line, 36));
        });
        const wrappedText = wrappedLines.join("\n");
        const lineCount = Math.max(1, wrappedText.split("\n").length);
        const resultHeight = Math.max(560, lineCount * this.resultLabel.lineHeight);
        this.resultLabel.string = wrappedText;
        this.resultLabel.node.height = resultHeight;
        this.resultContent.height = resultHeight;
        if (this.resultScrollView) {
            this.resultScrollView.scrollToTop(0);
        }
        if (this.detailToggleButton) {
            this.detailToggleButton.node.active = !!this.resultDetailText;
            this.detailToggleLabel.string = this.detailsExpanded ? "收起 JSON" : "展开 JSON";
        }
    }

    private async copyResult(): Promise<void> {
        if (this.copying) {
            return;
        }

        this.copying = true;
        try {
            const browserNavigator = typeof window !== "undefined" ? window.navigator : null;
            if (browserNavigator && browserNavigator.clipboard) {
                await browserNavigator.clipboard.writeText(this.resultText);
            } else if (typeof document !== "undefined") {
                const textArea = document.createElement("textarea");
                textArea.value = this.resultText;
                textArea.style.position = "fixed";
                textArea.style.opacity = "0";
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                const copied = document.execCommand("copy");
                document.body.removeChild(textArea);
                if (!copied) {
                    throw new Error("Clipboard copy failed");
                }
            } else {
                throw new Error("Clipboard is unavailable");
            }
            this.copyLabel.string = "已复制";
        } catch (error) {
            this.copyLabel.string = "复制失败";
            cc.warn("API test result copy failed", error);
        } finally {
            this.copying = false;
        }
    }

    private wrapResultLine(line: string, maxLength: number): string {
        if (line.length <= maxLength) {
            return line;
        }

        const chunks: string[] = [];
        let chunk = "";
        Array.from(line).forEach((character) => {
            chunk += character;
            if (chunk.length >= maxLength) {
                chunks.push(chunk);
                chunk = "";
            }
        });
        if (chunk) {
            chunks.push(chunk);
        }
        return chunks.join("\n");
    }

    private async runSuite(suite: TestRunKey): Promise<void> {
        if (this.running) {
            return;
        }

        this.running = true;
        this.testButtons.forEach((button) => {
            button.interactable = false;
        });
        this.setResultText(`正在执行：${suite}`);

        try {
            const result = suite === "lineTask"
                ? await runLineTaskTableTest()
                : await runApiTestSuite(suite);
            this.setResultText(result);
        } catch (error) {
            this.setResultText(`[FAILED] ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            this.running = false;
            this.testButtons.forEach((button) => {
                button.interactable = true;
            });
        }
    }
}
