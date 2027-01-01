import BatchItems2x from '../../../FrameWork/ui/BatchItems2x';
import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import UIUtil from '../Util/UIUtil';
import type { TreasureDriftReward } from '../../DataModel/TreasureDriftTypes';
import UITreasureDriftRewardUICtrl from './UITreasureDriftRewardUICtrl';
import type { TreasureDriftRewardResources } from './UITreasureDriftRewardUICtrl';

/** 漂流卡片、下一档奖励与固定大奖的道具列表；只在奖励改变时更新，节点由所在页面释放。 */
export default class UITreasureDriftRewardListUICtrl extends cc.Component {
    private readonly items: UITreasureDriftRewardUICtrl[] = [];

    public playPulse(onComplete: () => void): void {
        const active = this.items.filter((item: UITreasureDriftRewardUICtrl): boolean => item.node.active);
        if (active.length === 0) {
            onComplete();
            return;
        }
        let remaining = active.length;
        active.forEach((item: UITreasureDriftRewardUICtrl): void => {
            item.playPulse((): void => {
                if (--remaining === 0) onComplete();
            });
        });
    }

    public playCollect(onComplete: () => void): void {
        const active = this.items.filter((item: UITreasureDriftRewardUICtrl): boolean => item.node.active);
        if (active.length === 0) {
            onComplete();
            return;
        }
        let remaining = active.length;
        let soundPlayed = false;
        const playCollectSound = (): void => {
            if (
                soundPlayed ||
                !cc.isValid(this, true) ||
                !cc.isValid(this.node, true) ||
                !this.node.activeInHierarchy ||
                !UIUtil.isTopUIView(UIName.UITreasureDrift)
            )
                return;
            soundPlayed = true;
            SoundManager.Instance.PlaySound(SoundID.coinRaceBoxShort);
        };
        active.forEach((item: UITreasureDriftRewardUICtrl): void => {
            item.playCollect((): void => {
                if (--remaining === 0) onComplete();
            }, playCollectSound);
        });
    }

    public stopCollection(): void {
        this.items.forEach((item: UITreasureDriftRewardUICtrl): void => {
            if (cc.isValid(item, true) && cc.isValid(item.node, true)) item.stopCollection();
        });
    }

    public resetPresentation(): void {
        this.items.forEach((item: UITreasureDriftRewardUICtrl): void => {
            if (cc.isValid(item, true) && cc.isValid(item.node, true)) item.resetPresentation();
        });
    }

    public setGlowVisible(visible: boolean): void {
        this.items.forEach((item: UITreasureDriftRewardUICtrl): void => {
            item.setGlowVisible(visible);
        });
    }

    public setGlowScale(scale: number): void {
        this.items.forEach((item: UITreasureDriftRewardUICtrl): void => {
            item.setGlowScale(scale);
        });
    }

    public setRewards(
        rewards: readonly TreasureDriftReward[],
        resources: TreasureDriftRewardResources,
        glowStyle?: 'blue' | 'gold',
    ): void {
        if (this.items.length === 0) {
            for (const node of this.node.children) {
                if (node.name !== 'UITreasureDriftReward') continue;
                const item =
                    node.getComponent(UITreasureDriftRewardUICtrl) || node.addComponent(UITreasureDriftRewardUICtrl);
                item.initialize(resources);
                this.items.push(item);
            }
        }
        rewards.forEach((reward: TreasureDriftReward, index: number): void => {
            let item = this.items[index];
            if (!item) {
                const node = cc.instantiate(resources.rewardPrefab);
                node.parent = this.node;
                item = node.getComponent(UITreasureDriftRewardUICtrl) || node.addComponent(UITreasureDriftRewardUICtrl);
                item.initialize(resources);
                this.items.push(item);
            }
            item.node.active = true;
            item.setReward(reward, glowStyle);
        });
        for (let index = rewards.length; index < this.items.length; index++) this.items[index].node.active = false;
        this.node.getComponent(cc.Layout).updateLayout();
        const batch = this.node.getComponent(BatchItems2x) || this.node.addComponent(BatchItems2x);
        batch.itemDepth = 1;
        batch.viewportCulling = false;
        batch.refresh();
    }
}
