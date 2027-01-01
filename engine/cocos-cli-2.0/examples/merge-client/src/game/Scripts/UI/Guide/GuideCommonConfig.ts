import { GuideType } from '../../Config/Constant';
import { UIName } from '../../Config/UIName';
import type { GuideCommonConfig as GuideCommonStepConfig } from '../../Config/types';

export const GuideCommonConfigMap: Record<number, Record<number, GuideCommonStepConfig>> = {
    [GuideType.BakingContest]: {
        1: {
            hostUI: UIName.UIBakingContest,
            waitForHost: true,
            mask: { show: false },
            highlight: { passTarget: { paths: ['root/actionBtn'] } },
            finger: { targetPath: 'root/actionBtn' },
        },
        2: {
            hostUI: UIName.UIBakingContest,
            waitForHost: true,
            mask: { show: false },
            highlight: { passTarget: { paths: ['root/actionBtn'] } },
            finger: { targetPath: 'root/actionBtn' },
        },
        3: {
            hostUI: UIName.UIBakingContest,
            mask: { show: true, cutouts: [{ shape: 'rect', targetPath: 'root/cutout1' }] },
        },
        4: {
            hostUI: UIName.UIBakingContest,
            mask: { show: true, cutouts: [{ shape: 'rect', targetPath: 'root/cutout2' }] },
        },
        5: {
            hostUI: UIName.UIBakingContest,
            waitForFinishRequest: true,
            mask: { show: true, cutouts: [{ shape: 'rect', targetPath: 'root/cutout3' }] },
        },
    },
    [GuideType.CardCollect]: {
        1: {
            hostUI: UIName.UICardCollectStart,
            mask: {
                show: false,
            },
            highlight: {
                passTarget: {
                    paths: ['root/startBtn'],
                },
            },
            finger: {
                targetPath: 'root/startBtn',
            },
        },
        2: {
            hostUI: UIName.UICardCollectMain,
            mask: {
                show: true,
            },
            highlight: {
                blockTarget: {
                    paths: ['root/rewardNode', 'root/progressNode'],
                },
            },
        },
        3: {
            hostUI: UIName.UICardCollectMain,
            mask: {
                show: true,
            },
            highlight: {
                blockTarget: {
                    paths: ['root/shopBtn'],
                },
            },
        },
        4: {
            hostUI: UIName.UICardCollectMain,
            mask: {
                show: true,
            },
            highlight: {
                passTarget: {
                    paths: ['root/descBtn'],
                },
            },
            finger: {
                targetPath: 'root/descBtn',
            },
        },
    },
    [GuideType.CoinRace]: {
        1: {
            hostUI: UIName.UICoinRaceMain,
            mask: {
                show: true,
            },
        },
        2: {
            hostUI: UIName.UICoinRaceMain,
            mask: {
                show: true,
                cutouts: [
                    {
                        shape: 'rect',
                        targetPath: 'root/cutout1',
                    },
                ],
            },
        },
        3: {
            hostUI: UIName.UICoinRaceMain,
            mask: {
                show: true,
            },
            highlight: {
                passTarget: {
                    paths: ['root/startBtn'],
                },
            },
            finger: {
                targetPath: 'root/startBtn',
            },
        },
    },
    [GuideType.RealPersonPk]: {
        1: {
            hostUI: UIName.UIRealPersonPkMain,
            mask: {
                show: true,
                cutouts: [
                    {
                        shape: 'rect',
                        targetPath: 'root/cutout1',
                    },
                ],
            },
        },
        2: {
            hostUI: UIName.UIRealPersonPkMain,
            mask: {
                show: true,
                cutouts: [
                    {
                        shape: 'rect',
                        targetPath: 'root/cutout1',
                    },
                ],
            },
        },
        3: {
            hostUI: UIName.UIRealPersonPkMain,
            mask: {
                show: true,
            },
            highlight: {
                passTarget: {
                    paths: ['root/startBtn'],
                },
            },
            finger: {
                targetPath: 'root/startBtn',
            },
        },
    },
    [GuideType.MatchPairs]: {
        1: {
            hostUI: UIName.UIMatchPairsMain,
            mask: {
                show: true,
                cutouts: [
                    {
                        shape: 'rect',
                        targetPath: 'root/cutout1',
                    },
                ],
            },
            highlight: {
                passTarget: {
                    paths: ['root/startBtn'],
                },
            },
            finger: {
                targetPath: 'root/startBtn',
            },
        },
    },
    [GuideType.MatchPairs1]: {
        1: {
            hostUI: UIName.UIMatchPairsSelectLucky,
            mask: {
                show: false,
            },
            highlight: {
                passTarget: {
                    paths: ['root/confimBtn'],
                },
            },
            finger: {
                targetPath: 'root/confimBtn',
            },
        },
    },
    [GuideType.MatchPairs2]: {
        1: {
            hostUI: UIName.UIMatchPairsMain,
            mask: {
                show: true,
            },
            highlight: {
                passTarget: {
                    paths: ['root/continueBtn'],
                },
            },
            finger: {
                targetPath: 'root/continueBtn',
            },
        },
    },
};

export function getGuideCommonConfig(id: number, subId = 1): GuideCommonStepConfig | undefined {
    return GuideCommonConfigMap[id]?.[subId];
}
