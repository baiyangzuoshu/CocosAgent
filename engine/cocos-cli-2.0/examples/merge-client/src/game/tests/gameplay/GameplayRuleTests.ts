import { getNormalManualBuildNumCost, getSafeBuildSpeedLevel, deductOneManualBuildNum, reconcileManualBuildNum, rollbackManualBuildNum } from "./GameplayRuleHelpers";
import { getFootprintCells, isBuildableMapArea, isCellInsideFootprint } from "./GameplayRuleHelpers";
import { assert, assertDeepEqual, assertEqual } from "../TestAssert";
import { registerTestCase } from "../TestCaseRegistry";

export function registerManualBuildNumTests(): void {
    registerTestCase({
        id: "GAME-RULE-001",
        title: "Normal generator cost follows generator type and safe speed",
        run: () => {
            assertEqual(getNormalManualBuildNumCost(4, 8), 1, "Type 4 generator must cost one source item");
            assertEqual(getNormalManualBuildNumCost(8, 2), 1, "Type 8 generator must cost one source item");
            assertEqual(getNormalManualBuildNumCost(2, 4), 4, "Normal generator must use the safe speed level");
            assertEqual(getNormalManualBuildNumCost(2, 3), 1, "Unsupported speed must fall back to one");
            assertEqual(getSafeBuildSpeedLevel(0), 1, "Zero speed must fall back to one");
        },
    });

    registerTestCase({
        id: "GAME-RULE-002",
        title: "Mist generator always deducts exactly one",
        run: () => {
            assertDeepEqual(deductOneManualBuildNum(3), { nextNum: 2, cost: 1 }, "Mist deduction should subtract one");
            assertDeepEqual(deductOneManualBuildNum(1), { nextNum: 0, cost: 1 }, "Mist deduction should reach zero");
            assertEqual(deductOneManualBuildNum(0), null, "Mist deduction should reject an empty source");
        },
    });

    registerTestCase({
        id: "GAME-RULE-003",
        title: "Mist response reconciliation never increases local source count",
        run: () => {
            assertEqual(reconcileManualBuildNum(2, 5), 2, "A larger server count must not undo local deduction");
            assertEqual(reconcileManualBuildNum(2, 1), 1, "A smaller server count must be respected");
            assertEqual(reconcileManualBuildNum(0, undefined), 0, "Missing response count must remain zero");
        },
    });

    registerTestCase({
        id: "GAME-RULE-004",
        title: "Mist failure rollback is bounded by request base",
        run: () => {
            assertEqual(rollbackManualBuildNum(3, 2, 1), 3, "Failed click should restore one item");
            assertEqual(rollbackManualBuildNum(3, 3, 1), 3, "Rollback must not exceed request base");
            assertEqual(rollbackManualBuildNum(3, 0, 4), 3, "Rollback must remain bounded by request base");
        },
    });
}

export function registerMapPlacementTests(): void {
    registerTestCase({
        id: "MAP-RULE-001",
        title: "Building footprint expands from its origin cell",
        run: () => {
            assertDeepEqual(
                getFootprintCells({ originX: 2, originY: 3, width: 2, height: 3 }),
                [
                    { x: 2, y: 3 }, { x: 3, y: 3 },
                    { x: 2, y: 4 }, { x: 3, y: 4 },
                    { x: 2, y: 5 }, { x: 3, y: 5 },
                ],
                "Building footprint cells changed",
            );
            assert(
                isCellInsideFootprint({ originX: 2, originY: 3, width: 2, height: 3, cellX: 3, cellY: 5 }),
                "Last footprint cell should be occupied",
            );
            assert(
                !isCellInsideFootprint({ originX: 2, originY: 3, width: 2, height: 3, cellX: 4, cellY: 5 }),
                "Outside footprint cell should not be occupied",
            );
        },
    });

    registerTestCase({
        id: "MAP-RULE-002",
        title: "Area 99 and locked areas are not buildable",
        run: () => {
            assert(isBuildableMapArea(1, 1), "Current area should be buildable");
            assert(!isBuildableMapArea(2, 1), "Locked future area should not be buildable");
            assert(!isBuildableMapArea(99, 99), "Area 99 must remain a non-buildable sentinel");
        },
    });
}
