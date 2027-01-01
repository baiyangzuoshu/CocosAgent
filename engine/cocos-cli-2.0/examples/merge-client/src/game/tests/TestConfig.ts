import { __HLDDZ_CP_DEV__ } from "../sdk/hlddz-sdk";

export enum TestModule {
    CoreContract = "test.coreContract",
    MapPlacement = "test.mapPlacement",
    ManualBuildNum = "test.manualBuildNum",
    ApiContract = "test.apiContract",
    MainSignGuide = "main.signGuide",
    SeasonMainGuide = "season.mainGuide",
    SeasonRewardPageView = "season.rewardPageView",
    GameMergeIceGuide = "game.mergeIceGuide",
    GameGeneratorBuild = "game.generatorBuild",
    MainSignTaskRewardFx = "main.signTaskRewardFx",
    LongLineOrder = "main.longLineOrder",
    ShopMainGuide = "main.shopGuide",
    FreeBuildGuide = "main.freeBuildGuide",
    MatchPairsSweep = 'matchPairs.sweep',
}

const enabledModules: Record<TestModule, boolean> = {
    [TestModule.CoreContract]: true,
    [TestModule.MapPlacement]: true,
    [TestModule.ManualBuildNum]: true,
    [TestModule.ApiContract]: true,
    [TestModule.MainSignGuide]: true,
    [TestModule.SeasonMainGuide]: true,
    [TestModule.SeasonRewardPageView]: true,
    [TestModule.GameMergeIceGuide]: true,
    [TestModule.GameGeneratorBuild]: true,
    [TestModule.MainSignTaskRewardFx]: true,
    [TestModule.LongLineOrder]: true,
    [TestModule.ShopMainGuide]: false,
    [TestModule.FreeBuildGuide]: true,
    // 本地改为 true 可测试对对碰扫荡，仍需完成新手和对对碰引导。
    [TestModule.MatchPairsSweep]: false,
};

export function isDevTestEnabled(module: TestModule): boolean {
    return __HLDDZ_CP_DEV__ && enabledModules[module] === true;
}
