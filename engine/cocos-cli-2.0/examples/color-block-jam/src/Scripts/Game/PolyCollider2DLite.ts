import { BLOCK_SIZE } from '../Constant';
import { type GPoint, POLY_SHAPES } from '../POLY_SHAPES';

export default class PolyCollider2DLite extends cc.Component {
    points: cc.Vec2[] = [cc.v2(-0.5, -0.5), cc.v2(0.5, -0.5), cc.v2(0.5, 0.5), cc.v2(-0.5, 0.5)];

    /** 直接设置“格”为单位的点 */
    public setPointsGrid(pts: (GPoint | cc.Vec2)[], opts?: { syncUISize?: boolean }): this {
        if (!pts || pts.length < 3) {
            throw new Error('PolyCollider2DLite.setPointsGrid: need >= 3 points');
        }

        this.points = pts.map((p: GPoint | cc.Vec2) => (Array.isArray(p) ? cc.v2(p[0], p[1]) : cc.v2(p.x, p.y)));

        if (opts && opts.syncUISize) {
            this.syncUIToBounds();
        }
        return this;
    }

    /** 从 shapes.config.ts 按 key 读取并设置 */
    public setFromConfig(key: keyof typeof POLY_SHAPES, opts?: { syncUISize?: boolean }): this {
        const cfg = POLY_SHAPES[key];
        if (!cfg) {
            throw new Error(`PolyCollider2DLite.setFromConfig: unknown shape key "${key}"`);
        }
        return this.setPointsGrid(cfg as (GPoint | cc.Vec2)[], opts);
    }

    /** 将点(格)×cell 转为像素(相对节点中心) */
    private getPointsInPixels(cell: number): { x: number; y: number }[] {
        return this.points.map(p => ({ x: p.x * cell, y: p.y * cell }));
    }

    /** 顺时针 0/90/180/270° 旋转（像素坐标，绕节点中心） */
    private getRotatedPixels(cell: number, rot: number): { x: number; y: number }[] {
        const t = ((rot % 4) + 4) % 4;
        return this.getPointsInPixels(cell).map(({ x, y }) => {
            if (t === 0) return { x, y };
            if (t === 1) return { x: y, y: -x };
            if (t === 2) return { x: -x, y: -y };
            return { x: -y, y: x };
        });
    }

    /**
     * 顶点 → 地图本地坐标（像素），不依赖 UITransform 尺寸
     * Cocos 2.4 直接用 Node 的 convertToWorldSpaceAR / convertToNodeSpaceAR
     */
    public toMapLocal(map: cc.Node, cell: number, rot: number): { x: number; y: number }[] {
        const localPts = this.getRotatedPixels(cell, rot);
        return localPts.map(p => {
            const w = this.node.convertToWorldSpaceAR(cc.v2(p.x, p.y));
            const m = map.convertToNodeSpaceAR(w);
            return { x: m.x, y: m.y };
        });
    }

    /** （可选）把节点外框尺寸同步为“外框格数×BLOCK_SIZE”，仅用于预览 */
    private syncUIToBounds() {
        let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;

        for (const p of this.points) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
        }

        const spanW = Math.max(1, Math.round(maxX - minX));
        const spanH = Math.max(1, Math.round(maxY - minY));

        // 2.4 直接用 Node 的 setContentSize
        this.node.setContentSize(spanW * BLOCK_SIZE, spanH * BLOCK_SIZE);
    }
}
