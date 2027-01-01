import { gameContext } from '@cocos/runtime/web'

/****************************************************************************************************************************************************************************************************************************
********************************************************** 播放声音  *********************************************************************************************************************************************************
****************************************************************************************************************************************************************************************************************************/
import { FuncCommon } from "../../Model/M_Basics/CommonFun";
import { GameData } from "../../Model/M_Basics/GameData";
import { UI_Manager } from "./UI_Manager";

/** 音乐音效 播放 */
export class UI_PlayMS {

    /** 实例化对象 */
    private static _New: UI_PlayMS;
    /** 实例化方法 */
    public static get instance() {
        if (null == this._New) {
            this._New = new UI_PlayMS();
        }
        return this._New;
    }

    /** 音乐 */
    Music_Data = null;
    /** 默认音乐 */
    Music_Name: string = "";
    /** 音效 */
    Sound_Data = null;

    /** 背景音乐长度 */
    MusictDuration = 0;

    /** 随机播放 游戏音乐 */
    randomPlayMusic() {
        UI_PlayMS.instance.playMusic1(`season_${FuncCommon.GetRandNum(0, 3)}`)
    }


    /** 随机播放 游戏音乐 */
    playMusic1(Names: string) {
        UI_PlayMS.instance.stopMusic();
        if (GameData.instance.MasterData.MusicState) {
            UI_Manager.instance.loading(`audio/${Names}`, cc.AudioClip, function (resource) {
                UI_PlayMS.instance.Music_Data = cc.audioEngine.playMusic(resource, false);
                //  设置一个音频结束后的回调
                cc.audioEngine.setFinishCallback(UI_PlayMS.instance.Music_Data, UI_PlayMS.instance.randomPlayMusic);

            })
        }
    }

    /** 播放 游戏音乐 */
    playMusic2(Names: string) {
        UI_PlayMS.instance.stopMusic();
        if (GameData.instance.MasterData.MusicState) {
            UI_Manager.instance.loading(`audio/${Names}`, cc.AudioClip, function (resource) {
                UI_PlayMS.instance.Music_Data = cc.audioEngine.playMusic(resource, true);
                cc.audioEngine.setMusicVolume(1)
            })
        }
    }

    /** 停止 游戏音乐 */
    stopMusic() {
        if (UI_PlayMS.instance.Music_Data != null) {
            cc.audioEngine.stopMusic();
            UI_PlayMS.instance.Music_Data = null;
        }
    }


    /** 播放 游戏音效 */
    playSound(Names: string) {
        UI_PlayMS.instance.stopSound();
        cc.log( cc.audioEngine.getState(UI_PlayMS.instance.Sound_Data ))
        if (GameData.instance.MasterData.SoundState) {
            UI_Manager.instance.loading(`audio/${Names}`, cc.AudioClip, function (resource) {
                UI_PlayMS.instance.Sound_Data = cc.audioEngine.playEffect(resource, false);
            gameContext?.effect(UI_PlayMS.instance.Sound_Data);
            })
        }
    }


    /** 停止 游戏音效 */
    stopSound() {
        if (UI_PlayMS.instance.Sound_Data != null) {
            cc.audioEngine.stopEffect(UI_PlayMS.instance.Sound_Data);
            UI_PlayMS.instance.Sound_Data = null;
        }
    }


    /** 暂停播放背景音乐  */
    MusicPause() {
        if (cc.audioEngine.isMusicPlaying()) {
            cc.audioEngine.pauseMusic();
        }

    }

    /** 恢复播放背景音乐 */
    MusicResume() {
        // if (!cc.audioEngine.isMusicPlaying()) {
        //     cc.audioEngine.resumeMusic();
        // }

    }

}

gameContext?.defer(() => cc.audioEngine.stopMusic())
