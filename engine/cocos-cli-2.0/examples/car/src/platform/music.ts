import { gameContext } from '@cocos/runtime/web'
import { resources } from './resources'

// Web SDK 的 Bundle 路径映射到本机原始音轨，切换开关时忽略过期的加载回调。
let serial = 0
gameContext?.defer(stopMusic)
export async function playMusic(path: string, loop = true) {
    const current = ++serial
    const clip = await resources.asset(path.slice(path.indexOf('://') + 3))
    if (!gameContext?.signal.aborted && current === serial && clip instanceof cc.AudioClip) cc.audioEngine.playMusic(clip, loop)
}
export function stopMusic() {
    ++serial
    cc.audioEngine.stopMusic()
}
