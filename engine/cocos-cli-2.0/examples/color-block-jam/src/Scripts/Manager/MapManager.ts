import { UIComponent } from '../../FrameWork/ui/UIComponent';

export default class MapManager extends UIComponent {
    private static Instance: MapManager;
    public mapTitles: cc.Node[][] = [];
    public mapWidth = 0;
    public mapHeight = 0;

    onLoad() {
        MapManager.Instance = this;
    }

    public static getInstance() {
        return MapManager.Instance;
    }

    public reset() {
        this.mapTitles = [];
        this.mapWidth = 0;
        this.mapHeight = 0;
    }

    public checkWin() {
        return true;
    }
}
