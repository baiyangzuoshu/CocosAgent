import GameManager from './GameManager';
import MapManager from './MapManager';

export default class GameControl extends cc.Component {
    public static Instance: GameControl;

    // LIFE-CYCLE CALLBACKS:

    onLoad() {
        GameControl.Instance = this;
    }

    reset() {
        GameManager.Instance.reset();
        MapManager.Instance.reset();
    }
}
