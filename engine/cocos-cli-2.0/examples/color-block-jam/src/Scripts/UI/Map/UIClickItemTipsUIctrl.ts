import { UIManager } from '../../../FrameWork/manager/UIManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';
import { util } from '../../../FrameWork/Utils/util';
import { UIEventName, UIName } from '../../Constant';
import JsonManager from '../../Manager/JsonManager';

export default class ClickItemTips extends UIComponent {
    private TbItems = JsonManager.getInstance().getItemsData(); //道具表
    onLoad(): void {
        super.onLoad();
        if (util.isAppPCGame()) {
            this.adaptPC();
        } else {
            this.adaptUI();
        }
        this.addUIEventListener(UIEventName.closeItemsTips, this.destroyNode, this);
    }

    protected adaptPC() {
        this.node.scale = 1.15;
    }

    initData(node: cc.Node) {
        const name = node.name;
        const worldpos = node.convertToWorldSpaceAR(cc.v3(0, 0, 0));
        const LocalPos = this.node.parent.convertToNodeSpaceAR(worldpos);
        this.node.position = new cc.Vec3(LocalPos.x + 40, LocalPos.y + 60, 0);
        const item = this.TbItems.find(vv => vv['id'] === Number(name));
        if (item) {
            this.getChildByUrl('bg/text').getComponent(cc.Label).string = item['descD'];
        }
        if (item && !item['descD']) {
            this.destroyNode();
        }
        if (worldpos.x > 500) {
            this.node.scaleX = -1.3;
            this.node.getChildByName('bg').getChildByName('text').scaleX = -1;
            this.node.position = new cc.Vec3(LocalPos.x - 40, LocalPos.y + 60, 0);
        }
    }

    destroyNode() {
        UIManager.Instance.DestroyUIView(UIName.UIclickItemTips);
        this.removeUIEventListener(UIEventName.closeItemsTips, this.destroyNode, this);
    }
}
