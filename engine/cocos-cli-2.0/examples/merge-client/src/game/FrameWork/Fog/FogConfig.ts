/**
 * FogTool runtime defaults.
 *
 * These values used to come from the Inspector on the reference prefab. The
 * game will create the fog components at runtime, so keep the defaults here
 * as code-owned configuration instead of relying on prefab serialization.
 */
export const IS_CREATOR_EDITOR = typeof CC_EDITOR !== 'undefined' && CC_EDITOR;

export const FogRuntimeConfig = {
    cache: {
        // Estimated static CPU/GPU bytes; active borrowers remain protected.
        maxBakeBytes: 32 * 1024 * 1024, // Full locked-area groups exceed the previous 24 MiB budget.
        bakeFrameBudgetMs: 20,
        backgroundBakeFrameBudgetMs: 1,
        displayFrameBudgetMs: 1,
    },
    // Source sampler overrides for the migrated mini regions; additional authored nodes use their mini-N ID.
    miniRegionPatternIds: {
        '1': 'region-10',
        '2': 'region-13',
        '3': 'region-12',
        '4': 'region-11',
        '5': 'region-14',
        '6': 'region-15',
    } as Record<string, string>,
    region: {
        editVertices: true,
        regionId: 'region-1',
        initiallyUnlocked: false,
        edgeSoftness: 45,
        contourSize: 60,
        gapSize: 50,
        outerEdgeCloudBleed: 160,
    },
    mapFog: {
        debugShortcuts: false, //是否显示调试按钮，当前关闭
        showPerformance: false,
        performanceFontSize: 22,
        speed: 0, //云雾静止
        density: 1, //新版云体保持不透明，薄雾由烘焙纹理 alpha 决定
        cloudScale: 7,
        textureSize: 512, //源 FogTool 最新精度基线，大区可自适应提高
        worldUnitsPerTexel: 8,
        unlockDuration: 1.2, //区域正式解锁动画时长
        clickReveal: false, //与源工程一致，点击不临时揭云
    },
    panorama: {
        fitGameCamera: true,
        cameraAreaRatio: 0.1,
        cameraPadding: 180,
    },
};
