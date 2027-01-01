import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import UIPop from '../../../FrameWork/ui/UIPop';
import { ServiceName, Items, SoundID } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import SDKAdapter from '../../SDKAdapter';
import { UIEventName } from '../../Config/UIEventName';
import { ServiceLocator } from '../../../FrameWork/ServiceLocator';
import type { IJsonService } from '../../Service/JsonService';
import PlayerManager from '../../Manager/PlayerManager';

export default class UIBackUICtrl extends UIPop {
    onLoad() {
        super.onLoad();
        this.init(UIName.UIBack);
        this.updateExitPrompt();

        this.AddButtonListener('bg3/useBtn', this.onuse3BtnClick, this);
        this.AddButtonListener('bg3/closeBtn', this.OnKeyCodeBackPop, this);
        this.AddButtonListener('bg3/cancleBtn', this.OnKeyCodeBackPop, this);
        this.addUIEventListener(UIEventName.OnKeyCodeBackPop, this.OnKeyCodeBackPop, this);
    }

    private updateExitPrompt(): void {
        const labelNode = this.getChildByUrl('bg3/tip2');
        const richText = labelNode.getComponent('cc.RichTextSDF') as Pick<cc.RichText, 'string'> | null;
        if (!richText) return;
        labelNode.setContentSize(labelNode.width, 100);
        const playerManager = PlayerManager.getInstance();
        const globalData = ServiceLocator.get<IJsonService>(ServiceName.Json).getGlobalData();
        const power = playerManager.getItemNum(Items.Power);
        const maxPower = Number(globalData?.on_hook_max_energy) || 100;

        if (power >= maxPower) {
            richText.string = '确定要离开吗？\n您的体力是满的，\n强烈建议您先用完它们哦！';
            return;
        }

        const recoveryInterval = Number(globalData?.on_hook_time) || 120;
        const remainingSeconds = this.getPowerTimeToFull(power, maxPower, recoveryInterval);
        const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));
        const hours = Math.floor(remainingMinutes / 60);
        const minutes = remainingMinutes % 60;
        if (hours > 0) {
            const duration = `${hours}小时${minutes}分`;
            richText.string = `确定要离开吗？\n您的体力将在<color=#2994E7>${duration}</color>\n后回满哦！`;
        } else {
            const duration = `${minutes}分钟`;
            richText.string = `确定要离开吗？\n您的体力将在<color=#2994E7>${duration}</color>\n后回满哦！`;
        }
    }

    private getPowerTimeToFull(power: number, maxPower: number, recoveryInterval: number): number {
        const playerManager = PlayerManager.getInstance();
        const powerTimerId = playerManager.getItemTimerId(Items.Power);
        let timeToNextPower = recoveryInterval;

        for (const deadlineKey in playerManager.idTimestamp) {
            const deadline = Number(deadlineKey);
            const timerIds = playerManager.idTimestamp[deadline];
            if (!timerIds || !timerIds.includes(powerTimerId)) {
                continue;
            }

            const remaining = playerManager.timeRemaining[deadline];
            timeToNextPower = remaining ?? deadline - playerManager.getCurrentServerTime();
            break;
        }

        return Math.max(0, timeToNextPower) + Math.max(0, maxPower - power - 1) * recoveryInterval;
    }

    OnKeyCodeBackPop() {
        SoundManager.Instance.PlaySound(SoundID.point);
        this.closeSelf();
    }

    onuse3BtnClick() {
        SoundManager.Instance.PlaySound(SoundID.point);
        SDKAdapter.getInstance().HLDDZ_backTo();
    }
}
