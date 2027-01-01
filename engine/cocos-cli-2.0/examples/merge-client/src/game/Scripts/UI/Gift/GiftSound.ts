import { SoundManager } from '../../../FrameWork/manager/SoundManager';
import { SoundID } from '../../Config/Constant';

const GiftSound = {
    playEnter(): void {
        SoundManager.Instance.PlaySound(SoundID.initGem);
    },

    playButton(): void {
        SoundManager.Instance.PlaySound(SoundID.point);
    },

    playPurchaseSuccess(): void {
        SoundManager.Instance.PlaySound(SoundID.shopBuy);
    },

    playTap(): void {
        SoundManager.Instance.PlaySound(SoundID.cardPackOpenShort);
    },

    playOpen(): void {
        SoundManager.Instance.PlaySound(SoundID.openBaoxiang);
    },

    playReward(): void {
        SoundManager.Instance.PlaySound(SoundID.getReward);
    },

    playShift(): void {
        SoundManager.Instance.PlaySound(SoundID.residentFlyB);
    },

    playUnlock(): void {
        SoundManager.Instance.PlaySound(SoundID.matchLuckyShort);
    },
};

export default GiftSound;
