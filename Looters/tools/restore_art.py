"""Bake user-provided clip timelines and preserve the export/level provenance."""
from PIL import Image, ImageDraw
from scene_art import SceneArt


def variant(im, kind):
    # Upper tiers present in pro_buildings_level but beyond the older SC export set.
    # Keep silhouettes and shading, with a distinct steel, bronze or crystal finish.
    image = im.copy()
    px = image.load()
    for y in range(image.height):
        for x in range(image.width):
            r,g,b,a = px[x,y]
            if not a:
                continue
            v = (r*3 + g*5 + b*2)/10
            if kind == 'crystal':
                if b < g or r < g:
                    continue
                color = (.40*v, 1.18*v, 1.82*v)
            elif kind == 'bronze':
                if b < g or r > g:
                    continue
                color = (1.62*v, 1.05*v, .48*v)
            else:
                if r > 1.42*g or g > 2.3*b:
                    continue
                color = (.56*v, .75*v, 1.04*v)
            px[x,y] = (*[min(255,round(c)) for c in color],a)
    return image


def restore(root, rows, pack, pending, anims):
    sc = root/'res/Design/部落战争资源res/sc'
    buildings = SceneArt(sc/'buildings.sc')
    source = {'obstacles':[], 'buildings':{}, 'adaptations':{}, 'clips':{}}
    for row in rows('obstacles'):
        key = row[5]
        pack(key, buildings.render(key)[0])
        source['obstacles'].append(key)
    pack('goblin_hut_lvl1', buildings.render('goblin_hut_lvl1')[0])
    for key in ['bomp_trap_lvl1_setup','bomp_trap_lvl2_setup','eject_trap_lvl1_setup']:
        pack(key,buildings.render(key)[0])
    for row in rows('pro_buildings_level'):
        key = row[5]
        if key in pending:
            continue
        export = key.removeprefix('build_')
        fallback = {'wizard_tower_lvl11':'wizard_tower_lvl10','basic_turret_lvl11':'basic_turret_lvl10',
                    'mortar_lvl7':'mortar_lvl6','town_hall_lvl9':'town_hall_lvl8',
                    'elixir_storage_lvl11':'elixir_storage_level10','gold_storage_lvl11':'gold_storage_lvl10',
                    'elixir_pump_lvl11':'elixir_pump_lvl10','goldmine_lvl11':'goldmine_lvl10'}
        adapted = export not in buildings.exports
        export = fallback[export] if adapted else export
        source['adaptations' if adapted else 'buildings'][key] = export
        material = 'crystal' if 'wizard' in key else 'bronze' if 'goldmine' in key else 'steel'
        frames = range(0,360,30) if export.startswith(('basic_turret_', 'mortar_')) else [0]
        for k in frames:
            im = buildings.render(export,k)[0]
            if adapted:
                im = variant(im, material)
            pack(key+('_dir'+str(k//30) if k else ''),im)
        if export in ('gold_storage_lvl10','elixir_storage_level10'):
            for fill in range(1,6):
                full = buildings.render(export,round(99*fill/5))[0]
                pack(key+'_fill'+str(fill),variant(full,material))
    del buildings
    chars = SceneArt(sc/'characters.sc')
    for unit in sorted({r[35] for r in rows('characters') if int(r[1])>=7000}):
        base = unit.lower()
        if base in ('wizard','healer'):
            base += '1'
        names = {'stand':'idle','run':'run','attack1':'attack'}
        if base.startswith('dragon'):
            names.update(stand='fly',run='fly')
        if base.startswith('pekka'):
            names['run']='walk'
        scale = .32 if base.startswith('dragon') else .38 if base.startswith('healer') else .47
        for direction, suffix in enumerate(['lefttop','left','leftbottom'],1):
            for action,clip in names.items():
                key = unit+'_'+action+'_'+suffix
                export = f'{base}_{clip}1_{direction}'
                if action=='run' and names['stand']==clip:
                    anims[key]=anims[unit+'_stand_'+suffix]
                    continue
                length = chars.length(chars.exports[export])
                source['clips'][export] = length
                anims[key]=[]
                # Retain the duration of repeated frames in a 24 Hz timeline.
                unique = {}
                for tick in range(length):
                    im, x, y = chars.render(export,tick)
                    im = im.resize(tuple(max(1,round(v*scale)) for v in im.size),Image.Resampling.LANCZOS)
                    identity = im.size,im.tobytes()
                    if identity not in unique:
                        name = f'sc_{export}_{tick}'
                        unique[identity] = name
                        pack(name,im)
                    anims[key].append([unique[identity],round(x*scale,2),round(y*scale,2)])
    shadow = Image.new('RGBA',(160,72))
    ImageDraw.Draw(shadow).ellipse((0,0,159,71),'white')
    pack('local6',shadow)
    pack('local7',Image.new('RGBA',(4,4),'white'))
    return source
