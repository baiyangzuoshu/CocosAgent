import { UIManager } from '../../FrameWork/manager/UIManager';
import GameBoardCellFactory from './GameBoardCellFactory';
import GameBoardEffect from './GameBoardEffect';
import GameBoardEffectPool from './GameBoardEffectPool';

export default class GameRuntimeResourceCleaner {
    private constructor() {}
    public static releaseNow() {
        GameBoardEffectPool.clear();
        GameBoardEffect.releaseBoardEffectPrefabs();
        GameBoardCellFactory.releasePrefabs();
    }

    public static releaseNextFrame() {
        const uiManager = UIManager.Instance;
        if (!uiManager || !cc.isValid(uiManager.node)) {
            GameRuntimeResourceCleaner.releaseNow();
            return;
        }

        uiManager.scheduleOnce(() => {
            GameRuntimeResourceCleaner.releaseNow();
        }, 0);
    }
}
