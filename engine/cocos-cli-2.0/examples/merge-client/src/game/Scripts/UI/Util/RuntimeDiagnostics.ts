export type RuntimeDiagnosticsSnapshot = {
    textureBytes: number;
    textureCount: number;
    assetCount: number;
    nodeCount: number;
    activeNodeCount: number;
};

type TextureMetrics = Pick<cc.Texture2D, 'width' | 'height' | 'genMipmaps' | 'getPixelFormat'>;

function estimateTextureLevelBytes(width: number, height: number, format: number): number {
    const pixelFormat = cc.Texture2D.PixelFormat;
    const blocksWide = Math.ceil(width / 4);
    const blocksHigh = Math.ceil(height / 4);
    switch (format) {
        case pixelFormat.A8:
        case pixelFormat.I8:
            return width * height;
        case pixelFormat.RGB565:
        case pixelFormat.RGB5A1:
        case pixelFormat.RGBA4444:
        case pixelFormat.AI88:
            return width * height * 2;
        case pixelFormat.RGB888:
            return width * height * 3;
        case pixelFormat.RGBA32F:
            return width * height * 16;
        case pixelFormat.RGB_ETC1:
        case pixelFormat.RGB_ETC2:
            return blocksWide * blocksHigh * 8;
        case pixelFormat.RGBA_ETC1:
        case pixelFormat.RGBA_ETC2:
            return blocksWide * blocksHigh * 16;
        case pixelFormat.RGB_PVRTC_2BPPV1:
        case pixelFormat.RGBA_PVRTC_2BPPV1:
            return Math.max(2, Math.ceil(width / 8)) * Math.max(2, blocksHigh) * 8;
        case pixelFormat.RGB_A_PVRTC_2BPPV1:
            return Math.max(2, Math.ceil(width / 8)) * Math.max(2, blocksHigh) * 16;
        case pixelFormat.RGB_PVRTC_4BPPV1:
        case pixelFormat.RGBA_PVRTC_4BPPV1:
            return Math.max(2, blocksWide) * Math.max(2, blocksHigh) * 8;
        case pixelFormat.RGB_A_PVRTC_4BPPV1:
            return Math.max(2, blocksWide) * Math.max(2, blocksHigh) * 16;
        default:
            return width * height * 4;
    }
}

export function estimateTextureBytes(texture: TextureMetrics): number {
    let width = Math.floor(texture.width);
    let height = Math.floor(texture.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return 0;
    }
    const format = texture.getPixelFormat();
    let bytes = 0;
    while (true) {
        bytes += estimateTextureLevelBytes(width, height, format);
        if (!texture.genMipmaps || (width === 1 && height === 1)) {
            return bytes;
        }
        width = Math.max(1, Math.floor(width / 2));
        height = Math.max(1, Math.floor(height / 2));
    }
}

export function collectRuntimeDiagnostics(): RuntimeDiagnosticsSnapshot {
    const snapshot: RuntimeDiagnosticsSnapshot = {
        textureBytes: 0,
        textureCount: 0,
        assetCount: 0,
        nodeCount: 0,
        activeNodeCount: 0,
    };
    const seenAssets = new Set<cc.Asset>();
    cc.assetManager.assets.forEach(asset => {
        if (!cc.isValid(asset, true) || seenAssets.has(asset)) {
            return;
        }
        seenAssets.add(asset);
        snapshot.assetCount++;
        if (asset instanceof cc.Texture2D && asset.loaded) {
            snapshot.textureCount++;
            snapshot.textureBytes += estimateTextureBytes(asset);
        }
    });
    const scene = cc.director.getScene();
    const pendingNodes: cc.Node[] = scene && cc.isValid(scene, true) ? scene.children.slice() : [];
    while (pendingNodes.length > 0) {
        const node = pendingNodes.pop();
        if (!node || !cc.isValid(node, true)) {
            continue;
        }
        snapshot.nodeCount++;
        if (node.activeInHierarchy) {
            snapshot.activeNodeCount++;
        }
        for (const child of node.children) {
            pendingNodes.push(child);
        }
    }
    return snapshot;
}
