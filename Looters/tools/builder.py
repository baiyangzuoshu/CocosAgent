"""Compile CocosBuilder v3/v4 plists. The shipping UI uses the Box2D HD bindings."""
from pathlib import Path
import plistlib
import re
from hashlib import sha256
from PIL import Image


def layouts(root, frames, project):
    clients = root/'Client/Client'
    docs = {}
    runtime = {}
    for variant, folder in [('Box2d',clients/'Looters_Box2d/Looters/Looters'),('baseline',clients/'Looters/Looters')]:
        selectors = {}
        for cpp in sorted((folder/'Classes').rglob('*.cpp')):
            for name in re.findall(rb'CCB_SELECTORRESOLVER_\w+_GLUE\(\s*this,\s*"([^"]+)"',cpp.read_bytes()):
                selectors.setdefault(name.decode(),[]).append(cpp.name)
        for file in sorted((folder/'Resources').glob('resource_*/UI/ccb/*.ccb')):
            data = plistlib.loads(file.read_bytes())
            identity=file.relative_to(root).as_posix()
            binary=file.parents[1]/'ccbPublish'/(file.stem+'.ccbi')
            hd='960x640' in identity
            live=variant=='Box2d' and hd and file.stem.startswith('UI_')
            screen=file.stem.removeprefix('UI_').removesuffix('_hd')
            layers=[]
            nodes=[]
            def visit(node,parent,box):
                i=len(nodes)
                kind=node['baseClass']
                props={p['name']:p.get('value') for p in node['properties']}
                cb=props.get('ccControl',[''])[0]
                member=node.get('memberVarAssignmentName','')
                sheet,frame=props.get('backgroundSpriteFrame|1',props.get('displayFrame',['','']))
                key=Path(frame).stem
                nodes.append(dict(parent=parent,type=kind,member=member,properties=props,
                                  handlers=selectors.get(cb,[]) if cb else []))
                if live:
                    left,bottom,width,height=box
                    px,py,mode=props.get('position',[0,0,0])
                    if mode==4:
                        x,y=width*px/100,height*py/100
                    elif mode==0:
                        x,y=px*2,py*2
                    else:
                        raise ValueError((identity,i,mode))
                    x+=left
                    y+=bottom
                    ax,ay=props.get('anchorPoint',[0,0])
                    if props.get('ignoreAnchorPointForPosition'):
                        ax=ay=0
                    w,h,relative=props.get('preferedSize',props.get('contentSize',[0,0,0]))
                    if relative==1:
                        w,h=width*w/100,height*h/100
                    else:
                        w,h=w*2,h*2
                    if key and kind=='CCSprite':
                        ref=frames[key]
                        if 'rect' in ref:
                            w,h=ref['rect'][2:]
                        else:
                            with Image.open(project/ref['file']) as image:
                                w,h=image.size
                    if key and key not in frames:
                        raise ValueError((identity,key))
                    sx,sy=props.get('scale',[1,1])[:2]
                    w,h=w*sx,h*sy
                    box=x-ax*w,y-ay*h,w,h
                    if kind in ('CCSprite','CCControlButton','CCLabelTTF'):
                        title=props.get('string','')
                        color=props.get('color',[255,255,255])
                        size=props.get('fontSize',[12])[0]*2
                        layers.append(dict(i=i,parent=parent,name=member or cb or f'node{i}',key=key,cb=cb,
                            x=round(x,3),y=round(y,3),ax=round(ax,3),ay=round(ay,3),
                            w=round(w,3),h=round(h,3),visible=props.get('visible',True),
                            text=title,size=size,color=int.from_bytes(bytes(color),'big')))
                for child in node.get('children',[]):
                    visit(child,i,box)
            visit(data['nodeGraph'],-1,(0,0,960,640))
            docs[identity]=dict(version=data['fileVersion'],source=sha256(file.read_bytes()).hexdigest(),
                binary=sha256(binary.read_bytes()).hexdigest() if binary.is_file() else None,
                root=data['nodeGraph'].get('customClass',''),runtime=live,nodes=nodes)
            if live:
                runtime[screen]=layers
    return runtime,docs
