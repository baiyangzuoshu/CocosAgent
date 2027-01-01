import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import { ItemCate, ServiceName } from '../../Config/Constant';
import { UIEventName } from '../../Config/UIEventName';
import type { IJsonService } from '../../Service/JsonService';
import type { ISpriteAtlasService, SpriteAtlasRetention } from '../../Service/SpriteAtlasService';
import { BakingContestDetailType, type BakingContestMilestone } from '../../DataModel/BakingContestTypes';

export interface BakingContestRewardDetails {
    readonly milestone: BakingContestMilestone;
    readonly node: cc.Node;
}

/** Milestone artwork/preview only. The server already owns reward granting and received. */
export default class UIBakingContestRewardNodeUICtrl extends UIComponent {
    private milestone?: BakingContestMilestone;
    private ready = false;
    private disposed = false;
    private resourceVersion = 0;
    private displayedSignature?: string;
    private loadingSignature?: string;
    private retention?: SpriteAtlasRetention;
    private template!: cc.Node;
    private defaultFrame!: cc.SpriteFrame;
    private detailsNode?: cc.Node;
    private hats = 0;
    private reaching = false;
    private defaultColor!: cc.Color;
    private readonly receivedColor = new cc.Color().fromHEX('#BCBCBC');

    public onLoad(): void {
        super.onLoad();
        this.template = this.getChildByUrl('item');
        this.defaultFrame = this.template.getChildByName('icon').getComponent(cc.Sprite).spriteFrame;
        this.defaultColor = this.template.getChildByName('icon').color;
        this.template.active = false;
        this.detailsNode = this.getChildByUrl('detailsBtn');
        this.detailsNode.active = false;
        this.AddButtonListener('detailsBtn', this.onDetails, this);
        this.AddButtonListener('item/icon', this.onDetails, this);
        this.ready = true;
        this.refresh();
    }
    public setData(milestone: BakingContestMilestone, hats: number): void {
        if (this.disposed) return;
        this.milestone = milestone;
        this.hats = hats;
        if (this.ready) this.refresh();
    }
    public getIconNode(): cc.Node {
        return this.template.getChildByName('icon');
    }
    public getReceivedNode(): cc.Node {
        return this.getChildByUrl('received');
    }
    public setReaching(reaching: boolean): void {
        if (this.disposed) return;
        this.reaching = reaching;
        if (this.ready) this.refreshReceived();
    }
    private refreshReceived(): void {
        const marker = this.getReceivedNode();
        const icon = this.getIconNode();
        if (!cc.isValid(marker, true) || !cc.isValid(icon, true)) return;
        const received = !!this.milestone?.received && this.hats >= this.milestone.hats && !this.reaching;
        marker.active = received;
        icon.color = received ? this.receivedColor : this.defaultColor;
    }
    private refreshDetails(): void {
        const milestone = this.milestone;
        if (!this.detailsNode || !milestone) return;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const item = milestone.rewards.length === 1 ? json.getItemData(milestone.rewards[0].itemId) : undefined;
        const supports =
            !!item &&
            [ItemCate.Generator, ItemCate.Shears, ItemCate.UniversalGem, ItemCate.Sand].some(
                cate => cate === item.cate,
            );
        this.detailsNode.active =
            milestone.detailType === BakingContestDetailType.Chest
                ? milestone.rewards.length > 0 && !!this.retention && !this.loadingSignature
                : milestone.detailType === BakingContestDetailType.Item && supports;
    }
    private onDetails(): void {
        if (!this.disposed && this.milestone && this.detailsNode?.active) {
            const data: BakingContestRewardDetails = { milestone: this.milestone, node: this.node };
            this.emitUI(UIEventName.BakingContest_rewardDetails, data);
        }
    }
    private refresh(): void {
        const milestone = this.milestone;
        if (!milestone) return;
        this.getChildByUrl('pointNode/point').getComponent(cc.Label).string = milestone.hats.toString();
        this.refreshReceived();
        this.refreshDetails();
        const signature = `${milestone.res}:${milestone.document}:${milestone.detailType}:${milestone.rewards.map(item => `${item.itemId}:${item.count}`).join('|')}`;
        if (signature !== this.displayedSignature && signature !== this.loadingSignature)
            void this.prepareImage(milestone, signature);
    }
    private async prepareImage(milestone: BakingContestMilestone, signature: string): Promise<void> {
        const version = ++this.resourceVersion;
        this.loadingSignature = signature;
        this.refreshDetails();
        this.displayedSignature = undefined;
        this.template.active = false;
        const json = ServiceLocator.get<IJsonService>(ServiceName.Json);
        const atlas = ServiceLocator.get<ISpriteAtlasService>(ServiceName.SpriteAtlas);
        const item = milestone.res > 0 ? undefined : json.getItemData(milestone.rewards[0].itemId);
        const res = milestone.res > 0 ? milestone.res : item?.res;
        const document = milestone.res > 0 ? milestone.document : (item?.document ?? '');
        const documents = [
            document,
            ...milestone.rewards.map(reward => json.getItemData(reward.itemId)?.document ?? ''),
        ].filter(Boolean);
        let retained: SpriteAtlasRetention | undefined;
        try {
            retained = await atlas.retainSpriteAtlasBatch(documents);
            if (!this.isCurrent(version)) return;
            this.renderImage(
                milestone,
                res !== undefined && document ? atlas.getSpriteFrame(res.toString(), document) : undefined,
            );
            this.retention?.release();
            this.retention = retained;
            retained = undefined;
            this.displayedSignature = signature;
        } catch (error: unknown) {
            if (!this.isCurrent(version)) return;
            this.renderImage(milestone, undefined);
            this.retention?.release();
            this.retention = undefined;
            console.error('[BakingContestRewardNode] 奖励图集加载失败', error);
        } finally {
            retained?.release();
            if (this.isCurrent(version)) {
                this.loadingSignature = undefined;
                this.refreshDetails();
            }
        }
    }
    private renderImage(milestone: BakingContestMilestone, frame: cc.SpriteFrame | undefined): void {
        const icon = this.template.getChildByName('icon');
        const num = this.template.getChildByName('num').getComponent(cc.Label);
        icon.getComponent(cc.Sprite).spriteFrame = frame ?? this.defaultFrame;
        icon.active = !!frame;
        num.string =
            milestone.rewards.length === 1 && milestone.detailType !== BakingContestDetailType.Chest
                ? milestone.rewards[0].count.toString()
                : frame
                  ? ''
                  : '奖励';
        this.template.active = true;
    }
    private isCurrent(version: number): boolean {
        return (
            !this.disposed && version === this.resourceVersion && cc.isValid(this, true) && cc.isValid(this.node, true)
        );
    }
    protected onDestroy(): void {
        this.disposed = true;
        this.resourceVersion++;
        this.retention?.release();
        this.retention = undefined;
        super.onDestroy();
    }
}
