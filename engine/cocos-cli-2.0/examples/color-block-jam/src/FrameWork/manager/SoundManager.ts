import { gameStorage, gameContext } from '@cocos/runtime/web'
import * as hlddzSdk from '../../platform/music';
import { BundleName } from '../../Scripts/Constant';
import { util } from '../Utils/util';
import { ResManager } from './ResManager';

export class SoundManager extends cc.Component {
    public static Instance: SoundManager;

    public static MAX_SOUNDS = 8;

    // 注: LocalStrorage,多个h5 游戏都共用一个,
    private static MusicMuteKey = 'MusicMute';
    private static SoundMuteKey = 'SoundMute';
    private static ShakeMuteKey = 'ShakeMute';
    private static VolumeMusic = 'VolumeMusic';
    private static VolumeSound = 'VolumeSound';
    //private static SoundsBundleName = "Music";
    //private static MusicBundleName = "Music";

    private isMusicMute = true;
    private isSoundMute = true;
    private isShakeMute = true;

    private volumeMusic = 0;
    private volumeSound = 0;

    private musicID = 0;

    protected onLoad(): void {
        SoundManager.Instance = this;

        this.Init();
    }

    public Init(): void {
        this.isMusicMute = true;
        this.isSoundMute = true;
        this.isShakeMute = true;

        this.volumeMusic = 0.1;
        this.volumeSound = 0.5;

        // 从localStroage读取配置
        let value: string = gameStorage().getItem(SoundManager.MusicMuteKey) as string;
        if (value !== null) {
            this.isMusicMute = value === 'true' ? true : false;
        }

        value = gameStorage().getItem(SoundManager.SoundMuteKey) as string;
        if (value !== null) {
            this.isSoundMute = value === 'true' ? true : false;
        }

        value = gameStorage().getItem(SoundManager.ShakeMuteKey) as string;
        if (value !== null) {
            this.isShakeMute = value === 'true' ? true : false;
        }

        value = gameStorage().getItem(SoundManager.VolumeSound) as string;
        if (value !== null) {
            // this.volumeSound = parseFloat(value);
            // this.volumeSound = (this.volumeSound < 0)? 0 : this.volumeSound;
            // this.volumeSound = (this.volumeSound > 1)? 1 : this.volumeSound;
        }
        value = gameStorage().getItem(SoundManager.VolumeMusic) as string;
        if (value !== null) {
            // this.volumeMusic = parseFloat(value);
            // this.volumeMusic = (this.volumeMusic < 0)? 0 : this.volumeMusic;
            // this.volumeMusic = (this.volumeMusic > 1)? 1 : this.volumeMusic;
        }
        // end
    }

    public StopMainMusic(): void {
        hlddzSdk.stopMusic();
    }

    public StopEffect(id: number) {
        cc.audioEngine.stopEffect(id);
    }

    public ResumeMusic() {
        this.scheduleOnce(() => {
            cc.audioEngine.setMusicVolume(1);
            cc.audioEngine.setEffectsVolume(1);
            cc.audioEngine.resumeMusic();
            const url = BundleName.BundleMain;
            if (this.isMusicMute) {
                hlddzSdk.playMusic(`${url}://Music/main1`);
            }
        }, 2);
    }

    public async PlaySound(id: string, isLoop = false) {
        if (!this.isSoundMute) {
            return -1;
        }

        const clip = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            `Sound/${id}`,
            cc.AudioClip,
        )) as cc.AudioClip;
        if (clip === null) {
            console.error('clip === null', id);
            return -1;
        }

        const audioID = cc.audioEngine.playEffect(clip, isLoop);
        gameContext?.effect(audioID);

        return audioID;
    }

    // get, set
    public SetMusicVolume(volume: number): void {
        this.volumeMusic = util.clamp(volume, 0, 1);

        gameStorage().setItem(SoundManager.VolumeMusic, this.volumeMusic.toString());
    }

    public SetSoundVolume(volume: number): void {
        this.volumeSound = util.clamp(volume, 0, 1);

        gameStorage().setItem(SoundManager.VolumeSound, this.volumeSound.toString());
    }

    public SetMusicMute(isMute: boolean): void {
        util.Log('SetMusicMute=', this.musicID, isMute);
        this.isMusicMute = isMute;
        if (!this.isMusicMute) {
            hlddzSdk.stopMusic();
        } else {
            const url = BundleName.BundleMain;
            hlddzSdk.playMusic(`${url}://Music/main1`);
        }

        gameStorage().setItem(SoundManager.MusicMuteKey, this.isMusicMute.toString());
    }

    public SetShakeMute(isMute: boolean): void {
        this.isShakeMute = isMute;

        gameStorage().setItem(SoundManager.ShakeMuteKey, this.isShakeMute.toString());
    }

    public GetMusicMute(): boolean {
        return this.isMusicMute;
    }

    public GetShakeMute(): boolean {
        return this.isShakeMute;
    }

    public SetSoundMute(isMute: boolean): void {
        this.isSoundMute = isMute;

        gameStorage().setItem(SoundManager.SoundMuteKey, this.isSoundMute.toString());
    }

    public GetSoundMute(): boolean {
        return this.isSoundMute;
    }
}
