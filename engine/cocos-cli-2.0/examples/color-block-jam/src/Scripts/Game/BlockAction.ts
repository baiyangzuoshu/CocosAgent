import { quietLog } from "../../platform/log";
import { ResManager } from '../../FrameWork/manager/ResManager';
import { SoundManager } from '../../FrameWork/manager/SoundManager';
import { UIComponent } from '../../FrameWork/ui/UIComponent';
import { ArtPath, BLOCK_SIZE, BundleName, SoundID } from '../Constant';
import SpriteAtlasManager from '../Manager/SpriteAtlasManager';

export default class BlockAction extends UIComponent {
    private doorAniX = 0;
    private doorAniY = 0;

    public async initBianckNormal(bianckTag: number, parent: cc.Node, state: number) {
        let artPath = ArtPath.FX_kebianchukou_heng1;
        let diffX = 0,
            diffY = 0;
        if ('door2' === parent.name || 'door8' === parent.name) {
            if (3 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_heng1;
                diffX = BLOCK_SIZE / 2;
            } else if (4 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_heng1x;
                diffX = -BLOCK_SIZE / 2;
            }
        } else if ('door3' === parent.name || 'door9' === parent.name) {
            if (3 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_heng2;
                diffX = BLOCK_SIZE / 2;
            } else if (4 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_heng2x;
                diffX = -BLOCK_SIZE / 2 + 5;
            }
        } else if ('door4' === parent.name || 'door10' === parent.name) {
            if (1 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_shu1;
                diffY = -BLOCK_SIZE / 2;
            } else if (2 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_shu1x;
                diffY = BLOCK_SIZE / 2;
            }
        } else if ('door5' === parent.name || 'door11' === parent.name) {
            if (1 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_shu2;
                diffY = -BLOCK_SIZE / 2;
            } else if (2 === bianckTag) {
                artPath = ArtPath.FX_kebianchukou_shu2x;
                diffY = BLOCK_SIZE / 2;
            }
        }

        const FX_kebianchukou_heng1 = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            artPath,
            cc.Prefab,
        );
        const node = cc.instantiate(FX_kebianchukou_heng1 as cc.Prefab) as cc.Node;
        parent.getChildByName('bianckRoot').addChild(node);
        node.setPosition(cc.v2(diffX, diffY));

        if (0 === state) {
            this.playBianckAction(false, bianckTag);
        }
    }

    public playBianckAction(state: boolean, tag: number) {
        const openAni = this.node.getChildByName('bianckRoot').children[0];
        if ('door1' === this.node.name || 'door7' === this.node.name) {
            quietLog('door1 door7');
        } else if ('door2' === this.node.name || 'door8' === this.node.name) {
            if (!state) {
                openAni.getComponent(cc.Animation).play('kebianheng1');
                openAni.getComponent(cc.Animation).on('finished', () => {
                    openAni.getChildByName('bianck_3').scaleX = -1;
                });
            } else {
                openAni.getComponent(cc.Animation).play('kebianheng1-open');
                openAni.getComponent(cc.Animation).on('finished', () => {
                    openAni.getChildByName('bianck_3').scaleX = 1;
                });
            }
        } else if ('door3' === this.node.name || 'door9' === this.node.name) {
            if (!state) {
                openAni.getComponent(cc.Animation).play('kebianheng2');
                openAni.getComponent(cc.Animation).on('finished', () => {
                    openAni.getChildByName('bianck_3').scaleX = -1;
                });
            } else {
                openAni.getComponent(cc.Animation).play('kebianheng2-open');
                openAni.getComponent(cc.Animation).on('finished', () => {
                    openAni.getChildByName('bianck_3').scaleX = 1;
                });
            }
        } else if ('door4' === this.node.name || 'door10' === this.node.name) {
            if (1 === tag) {
                if (!state) {
                    openAni.getComponent(cc.Animation).play('kebianshu1');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_1').getComponent(cc.Sprite).enabled = false;
                        openAni.getChildByName('bianck_1').getChildByName('bianck_2').active = true;
                    });
                } else {
                    openAni.getComponent(cc.Animation).play('kebianshu1-open');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_1').getComponent(cc.Sprite).enabled = true;
                        openAni.getChildByName('bianck_1').getChildByName('bianck_2').active = false;
                    });
                }
            } else if (2 === tag) {
                if (!state) {
                    openAni.getComponent(cc.Animation).play('kebianshu1x');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_2').getComponent(cc.Sprite).enabled = false;
                        openAni.getChildByName('bianck_2').getChildByName('bianck_1').active = true;
                    });
                } else {
                    openAni.getComponent(cc.Animation).play('kebianshu1x-open');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_2').getComponent(cc.Sprite).enabled = true;
                        openAni.getChildByName('bianck_2').getChildByName('bianck_1').active = false;
                    });
                }
            }
        } else if ('door5' === this.node.name || 'door11' === this.node.name) {
            if (1 === tag) {
                if (!state) {
                    openAni.getComponent(cc.Animation).play('kebianshu2');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_1').getComponent(cc.Sprite).enabled = false;
                        openAni.getChildByName('bianck_1').getChildByName('bianck_2').active = true;
                    });
                } else {
                    openAni.getComponent(cc.Animation).play('kebianshu2-open');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_1').getComponent(cc.Sprite).enabled = true;
                        openAni.getChildByName('bianck_1').getChildByName('bianck_2').active = false;
                    });
                }
            } else if (2 === tag) {
                if (!state) {
                    openAni.getComponent(cc.Animation).play('kebianshu2x');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_2').getComponent(cc.Sprite).enabled = false;
                        openAni.getChildByName('bianck_2').getChildByName('bianck_1').active = true;
                    });
                } else {
                    openAni.getComponent(cc.Animation).play('kebianshu2x-open');
                    openAni.getComponent(cc.Animation).on('finished', () => {
                        openAni.getChildByName('bianck_2').getComponent(cc.Sprite).enabled = true;
                        openAni.getChildByName('bianck_2').getChildByName('bianck_1').active = false;
                    });
                }
            }
        } else if ('door6' === this.node.name || 'door12' === this.node.name) {
            quietLog('door6 door12');
        }
    }

    public playFenceAction(state: boolean) {
        if (this.node.getChildByName('fence')) {
            const openAni = this.node.getChildByName('fence').getChildByName('open').children[0];
            if ('door1' === this.node.name || 'door7' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji1_h');
                else openAni.getComponent(cc.Animation).play('zhaji1_h-open');
            } else if ('door2' === this.node.name || 'door8' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji2_h');
                else openAni.getComponent(cc.Animation).play('zhaji2_h-open');
            } else if ('door3' === this.node.name || 'door9' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji3_h');
                else openAni.getComponent(cc.Animation).play('zhaji3_h-open');
            } else if ('door4' === this.node.name || 'door10' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji2_shu');
                else openAni.getComponent(cc.Animation).play('zhaji2_shu-open');
            } else if ('door5' === this.node.name || 'door11' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji3_shu');
                else openAni.getComponent(cc.Animation).play('zhaji3_shu-open');
            } else if ('door6' === this.node.name || 'door12' === this.node.name) {
                if (!state) openAni.getComponent(cc.Animation).play('zhaji1_shu');
                else openAni.getComponent(cc.Animation).play('zhaji1_shu-open');
            }
        }
    }

    public playBomb(bomb: number) {
        if (bomb > 0 && this.node.getChildByName('bomb')) {
            this.node.getChildByName('bomb').active = true;
            this.node.getChildByName('bomb').getChildByName('num').getComponent(cc.Label).string = bomb.toString();
            if (bomb < 10) {
                this.node.getChildByName('bomb').getChildByName('num').color = cc.Color.RED;
                cc.tween(this.node.getChildByName('bomb').getChildByName('num'))
                    .to(0.35, { color: cc.Color.WHITE, scale: 1.2 })
                    .to(0.35, { color: cc.Color.RED, scale: 1 })
                    .start();
            } else {
                this.node.getChildByName('bomb').getChildByName('num').color = cc.Color.WHITE;
            }
        }
    }

    async playFX_luobodao(child: cc.Node, removedColor: number, tangleNum: number) {
        await this.delay(0.5);

        this.node.getChildByName('tangle').getChildByName('num').getComponent(cc.Label).string = tangleNum.toString();

        const FX_luobodao = await ResManager.getInstance().IE_GetAsset(
            BundleName.BundleMain,
            ArtPath.FX_luobodao,
            cc.Prefab,
        );
        const luobodao = cc.instantiate(FX_luobodao as cc.Prefab) as cc.Node;
        this.node.parent.addChild(luobodao);
        luobodao.getChildByName('jiandao-1').getChildByName(`jiandao-${removedColor}`).active = true;
        const worldPos = child.getChildByName('1').convertToWorldSpaceAR(cc.v2(0, 0));
        const nodePos = this.node.parent.convertToNodeSpaceAR(worldPos);
        luobodao.setPosition(nodePos);
        luobodao.getComponent(cc.Animation).play('luobodao');
        luobodao.getComponent(cc.Animation).on(
            'finished',
            () => {
                luobodao.removeFromParent();
            },
            this,
        );
        luobodao.zIndex = 1000;

        await this.delay(0.3);
        SoundManager.Instance.PlaySound(SoundID.jiandao);
        await this.delay(0.2);
        for (let i = 1; i < 11; i++) {
            child.getChildByName(`${i}`).getComponent(cc.Sprite).enabled = false;
        }

        this.getChildByUrl('tangle').active = tangleNum > 0;
    }

    getDoorColorsSF(c: number) {
        const sa: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('ckh-1') as cc.SpriteAtlas;
        let sf = sa.getSpriteFrame('ckh-01-1');
        if (this.node.name === 'door1' || this.node.name === 'door7') {
            const sa1: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('ckh-1') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa1.getSpriteFrame(`ckh-0${c}-1`);
            } else {
                sf = sa1.getSpriteFrame(`ckh-${c}-1`);
            }
        } else if (this.node.name === 'door2' || this.node.name === 'door8') {
            const sa2: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('ckh-2') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa2.getSpriteFrame(`ckh-0${c}-2`);
            } else {
                sf = sa2.getSpriteFrame(`ckh-${c}-2`);
            }
        } else if (this.node.name === 'door3' || this.node.name === 'door9') {
            const sa3: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('ckh-3') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa3.getSpriteFrame(`ckh-0${c}-3`);
            } else {
                sf = sa3.getSpriteFrame(`ckh-${c}-3`);
            }
        } else if (this.node.name === 'door4' || this.node.name === 'door10') {
            const sa4: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('cks-2') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa4.getSpriteFrame(`cks-0${c}-2`);
            } else {
                sf = sa4.getSpriteFrame(`cks-${c}-2`);
            }
        } else if (this.node.name === 'door5' || this.node.name === 'door11') {
            const sa5: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('cks-3') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa5.getSpriteFrame(`cks-0${c}-3`);
            } else {
                sf = sa5.getSpriteFrame(`cks-${c}-3`);
            }
        } else if (this.node.name === 'door6' || this.node.name === 'door12') {
            const sa6: cc.SpriteAtlas = SpriteAtlasManager.getInstance().doorAtlas.get('cks-1') as cc.SpriteAtlas;
            if (c < 10) {
                sf = sa6.getSpriteFrame(`cks-0${c}-1`);
            } else {
                sf = sa6.getSpriteFrame(`cks-${c}-1`);
            }
        }

        return sf;
    }

    async setDoorCoors(c: number) {
        let path = ArtPath.FX_duosejiehuan_heng1;
        if (this.node.name === 'door1' || this.node.name === 'door7') {
            path = ArtPath.FX_duosejiehuan_heng1;
        } else if (this.node.name === 'door2' || this.node.name === 'door8') {
            path = ArtPath.FX_duosejiehuan_heng2;
        } else if (this.node.name === 'door3' || this.node.name === 'door9') {
            path = ArtPath.FX_duosejiehuan_heng3;
        } else if (this.node.name === 'door4' || this.node.name === 'door10') {
            path = ArtPath.FX_duosejiehuan_shu2;
        } else if (this.node.name === 'door5' || this.node.name === 'door11') {
            path = ArtPath.FX_duosejiehuan_shu3;
        } else if (this.node.name === 'door6' || this.node.name === 'door12') {
            path = ArtPath.FX_duosejiehuan_shu1;
        }

        const FX_duosejiehuan = (await ResManager.Instance.IE_GetAsset(
            BundleName.BundleMain,
            path,
            cc.Prefab,
        )) as cc.Prefab;
        const node = cc.instantiate(FX_duosejiehuan);
        node.parent = this.node;
        node.zIndex = 6;
        node.name = 'doorCoorsTag';
        node.setPosition(this.node.getChildByName('doorCoors').position);

        const sf = this.getDoorColorsSF(c);
        const doorAni = node.getChildByName('saoguang copy').getChildByName('tiao');
        doorAni.getComponent(cc.Sprite).spriteFrame = sf;
        this.doorAniX = doorAni.x;
        this.doorAniY = doorAni.y;
    }

    playDoorCoors(nextColor: number) {
        let ani = 'chukouheng1';
        if (this.node.name === 'door1' || this.node.name === 'door7') {
            ani = 'chukouheng1';
        } else if (this.node.name === 'door2' || this.node.name === 'door8') {
            ani = 'chukouheng2';
        } else if (this.node.name === 'door3' || this.node.name === 'door9') {
            ani = 'chukouheng3';
        } else if (this.node.name === 'door4' || this.node.name === 'door10') {
            ani = 'chukoushu2';
        } else if (this.node.name === 'door5' || this.node.name === 'door11') {
            ani = 'chukoushu3';
        } else if (this.node.name === 'door6' || this.node.name === 'door12') {
            ani = 'chukoushu1';
        }

        const doorColors = this.node.getChildByName('doorCoorsTag');
        doorColors.getComponent(cc.Animation).play(ani);
        doorColors.getComponent(cc.Animation).on('finished', () => {
            const sf = this.getDoorColorsSF(nextColor);
            const doorAni = doorColors.getChildByName('saoguang copy').getChildByName('tiao');
            doorAni.getComponent(cc.Sprite).spriteFrame = sf;
            doorAni.x = this.doorAniX;
            doorAni.y = this.doorAniY;
        });
    }
}
