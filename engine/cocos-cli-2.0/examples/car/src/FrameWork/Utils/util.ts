import { screenResolution } from '@cocos/runtime/web'
import { __HLDDZ_APP__, __HLDDZ_CP_DEV__ } from "../../sdk/hlddz-sdk";

export class util {
    test() {
        util.Log('');
    }
    //取节点全局旋转角度的方法
    public static getWorldRotation(node: cc.Node): number {
        let rotation = 0;
        while (node !== null) {
            rotation += node.angle;
            node = node.parent;
        }
        return rotation % 360; // 确保角度在 0-360 度之间
    }

    // 将世界角度转换为节点的本地角度
    public static getLocalRotation(node: cc.Node, desiredWorldRotation: number): number {
        let parentRotation = 0;
        let parent = node.parent;

        // 累加所有父节点的旋转角度
        while (parent !== null) {
            parentRotation += parent.angle;
            parent = parent.parent;
        }

        // 计算需要设置的本地角度
        let localRotation = desiredWorldRotation - parentRotation;

        // 确保角度在 -180 到 180 度之间
        localRotation = ((localRotation + 180) % 360) - 180;

        return localRotation;
    }

    // 判断点是否在旋转矩形内
    public static isPointInRotatedRectangle(
        point: { x: number; y: number },
        rect: { x: number; y: number; size: { width: number; height: number }; angle: number; scale: number },
    ): boolean {
        // 获取旋转矩形的四个顶点
        const vertices = util.getRotatedRectangle(rect.size, {
            x: rect.x,
            y: rect.y,
            angle: rect.angle,
            scale: rect.scale,
        });

        // 使用射线法或叉乘法来判断点是否在多边形内
        // 这里我们使用叉乘法

        // 将多边形的顶点按顺序排列
        const n = vertices.length;
        for (let i = 0; i < n; i++) {
            const A = vertices[i];
            const B = vertices[(i + 1) % n]; // 下一个顶点，最后一个顶点的下一个是第一个顶点

            // 计算向量
            const BAx = B.x - A.x;
            const BAy = B.y - A.y;
            const PAx = point.x - A.x;
            const PAy = point.y - A.y;

            // 计算叉乘
            const cross = BAx * PAy - BAy * PAx;

            if (cross < 0) {
                // 如果叉乘为负，点在边的右侧，不在多边形内
                return false;
            }
        }

        // 如果对所有边叉乘结果都为正，则点在多边形内
        return true;
    }

    // 分离轴定理（SAT）用于旋转矩形之间的碰撞检测
    public static isRotatedRectanglesOverlapping(
        rect1: { x: number; y: number }[],
        rect2: { x: number; y: number }[],
    ): boolean {
        const axes = [
            // 矩形1的边的法向量
            { x: -(rect1[1].y - rect1[0].y), y: rect1[1].x - rect1[0].x },
            { x: -(rect1[2].y - rect1[1].y), y: rect1[2].x - rect1[1].x },
            // 矩形2的边的法向量
            { x: -(rect2[1].y - rect2[0].y), y: rect2[1].x - rect2[0].x },
            { x: -(rect2[2].y - rect2[1].y), y: rect2[2].x - rect2[1].x },
        ];

        for (const axis of axes) {
            const projection1 = util.projectRectangle(rect1, axis);
            const projection2 = util.projectRectangle(rect2, axis);

            if (projection1.max < projection2.min || projection2.max < projection1.min) {
                return false; // 没有重叠
            }
        }

        return true; // 发生重叠
    }

    // 获取旋转矩形的顶点
    public static getRotatedRectangle(
        size: { width: number; height: number },
        data: { x: number; y: number; angle: number; scale: number },
    ): { x: number; y: number }[] {
        const x = data.x;
        const y = data.y;
        const angle = data.angle;
        const scale = data.scale;

        const halfWidth = (size.width / 2) * scale;
        const halfHeight = (size.height / 2) * scale;

        // 计算旋转矩形的四个顶点
        const rad = angle * (Math.PI / 180);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        return [
            { x: x + halfWidth * cos - halfHeight * sin, y: y + halfWidth * sin + halfHeight * cos }, // 右上
            { x: x - halfWidth * cos - halfHeight * sin, y: y - halfWidth * sin + halfHeight * cos }, // 左上
            { x: x - halfWidth * cos + halfHeight * sin, y: y - halfWidth * sin - halfHeight * cos }, // 左下
            { x: x + halfWidth * cos + halfHeight * sin, y: y + halfWidth * sin - halfHeight * cos }, // 右下
        ];
    }

    // 将矩形投影到轴上
    public static projectRectangle(rect: { x: number; y: number }[], axis: { x: number; y: number }) {
        // 归一化轴向量
        const length = Math.sqrt(axis.x * axis.x + axis.y * axis.y);
        const normalizedAxis = { x: axis.x / length, y: axis.y / length };

        let min = rect[0].x * normalizedAxis.x + rect[0].y * normalizedAxis.y;
        let max = min;

        for (let i = 1; i < rect.length; i++) {
            const projection = rect[i].x * normalizedAxis.x + rect[i].y * normalizedAxis.y;
            if (projection < min) {
                min = projection;
            }
            if (projection > max) {
                max = projection;
            }
        }

        return { min, max };
    }

    public static clamp(value: number, min: number, max: number): number {
        if (value < min) {
            return min;
        }
        if (value > max) {
            return max;
        }

        return value;
    }

    public static formatToWan(value: number, fix = 2): string {
        if (value >= 100000000) {
            // 转换为“亿”的格式并保留两位小数
            return `${(value / 100000000).toFixed(2)}亿`;
        } else if (value >= 10000) {
            // 转换为“万”的格式并保留两位小数
            return `${(value / 10000).toFixed(fix)}万`;
        }
        return value.toString(); // 如果小于 10000，直接返回原值
    }

    public static isAppPCGame() {
        if (__HLDDZ_APP__) {
            const ua = navigator.userAgent.toLowerCase();
            if (ua.includes('openharmony')) {
                return false;
            }
            const ex = window.external as unknown as { sendGameFakeUrl: (data: string) => void };
            if (ex && typeof ex.sendGameFakeUrl === 'function') {
                return true;
            }
        }

        return false;
    }

    public static getDesignSize(): cc.Size {
        if (util.isAppPCGame()) {
            return new cc.Size(1668, 900);
        }

        return new cc.Size(1334, 750);
    }

    public static getPCTip(): string {
        if (util.isAppPCGame()) {
            return '能量';
        }

        return '广告';
    }

    public static setDesignResolution(): number {
        const { width, height } = util.getDesignSize();
        return screenResolution(width, height, 'landscape').policy;
    }

    public static processUrl(url: string) {
        // 确保 URL 使用 https
        if (url.startsWith('http://')) {
            url = `https://${url.slice(7)}`;
        }
        return url;
    }

    public static ensurePngExtension(url: string) {
        // 正则表达式检测是否包含 .png 或 .jpg 等扩展名
        if (!/\.(png|jpg|jpeg|gif|webp|bmp)$/i.test(url)) {
            url += '.png'; // 如果没有扩展名，则追加 .png
        }
        return url;
    }

    public static Log(..._data: unknown[]) {}

    //获取当前时间并格式化为 "HH:mm"
    public static getCurrentTimeString(): string {
        const now = new Date();

        // 获取小时和分钟
        const hours = now.getHours();
        const minutes = now.getMinutes();

        // 格式化为两位数，比如 9 要显示为 09
        const hoursStr = hours < 10 ? `0${hours}` : hours.toString();
        const minutesStr = minutes < 10 ? `0${minutes}` : minutes.toString();

        // 拼接成 "HH:mm"
        const timeStr = `${hoursStr}:${minutesStr}`;

        return timeStr;
    }
}
