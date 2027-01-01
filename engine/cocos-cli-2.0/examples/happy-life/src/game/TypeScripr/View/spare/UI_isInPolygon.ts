

/** 判断一个点是否在多边形内 */
export class UI_isInPolygon {

    /**
     * 判断一个点是否在一个复杂多边形的内部 系统内置
     * @param event  检查点
     * @param polygonNode 多边行对象
     * @returns true 是 / false 否
     */
    static isInPolygon1(event: cc.Event.EventTouch, polygonNode: cc.Node) {

        let Point = polygonNode.convertToNodeSpaceAR(event.getLocation());
        let Points = polygonNode.getComponent(cc.PolygonCollider).points;
        return cc.Intersection.pointInPolygon(Point, Points)

    }

    /**
     * 判断一个点是否在一个复杂多边形的内部 自定义
     * @param event  检查点
     * @param polygonNode 多边行对象
     * @returns true 是 / false 否
     */
    static isInPolygon2(event: cc.Event.EventTouch, polygonNode: cc.Node) {

        // let checkPoint = polygonNode.parent.convertToWorldSpaceAR(event.getLocation()) 
        let checkPoint = polygonNode.convertToNodeSpaceAR(event.getLocation());

        let polygonPoints = polygonNode.getComponent(cc.PolygonCollider).points;

        var counter: number = 0;

        var i: number

        var xinters: number;

        var p1: cc.Vec2;

        var p2: cc.Vec2;

        var pointCount = polygonPoints.length;

        p1 = polygonPoints[0];

        for (i = 1; i <= pointCount; i++) {

            p2 = polygonPoints[i % pointCount];

            if (checkPoint.x > Math.min(p1.x, p2.x) && checkPoint.x <= Math.max(p1.x, p2.x)) {
                if (checkPoint.y <= Math.max(p1.y, p2.y)) {
                    if (p1.x != p2.x) {
                        xinters = (checkPoint.x - p1.x) * (p2.y - p1.y) / (p2.x - p1.x) + p1.y;
                        if (p1.y == p2.y || checkPoint.y <= xinters) {
                            counter++;

                        }
                    }
                }
            }

            p1 = p2;

        }

        if (counter % 2 == 0) {

            return false;

        } else {

            return true;

        }
    }

}