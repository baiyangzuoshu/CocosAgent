"""Read the two supplied 2.86 SC export libraries. Render their nested clips at 2x.
All transforms are in twips, including the translations in the matrix table.
"""
import lzma
import math
import struct
from PIL import Image


def tags(data, pos):
    while pos < len(data):
        code, length = struct.unpack_from('<BI', data, pos)
        pos += 5
        if not code:
            return
        if length > len(data) - pos:
            raise ValueError("Incomplete scene record")
        yield code, data[pos:pos+length]
        pos += length


def texture(buf):
    fmt, w, h = struct.unpack_from('<BHH', buf)
    if fmt == 1:
        return Image.frombytes('RGBA', (w, h), buf[5:])
    if fmt != 2:
        raise ValueError(fmt)
    lo, hi = Image.frombytes('LA', (w, h), buf[5:]).split()
    upper = [i // 16 * 17 for i in range(256)]
    lower = [i % 16 * 17 for i in range(256)]
    return Image.merge('RGBA', (hi.point(upper), hi.point(lower), lo.point(upper), lo.point(lower)))


def clip(buf):
    _, fps, count, n = struct.unpack_from('<HBHI', buf)
    records = list(struct.iter_unpack('<3H', buf[9:9+6*n]))
    i = 9 + n*6
    nc = struct.unpack_from('<H', buf, i)[0]
    ids = struct.unpack_from(f'<{nc}H', buf, i+2)
    i += 2 + nc*3
    for _ in ids:
        i += 1 + (0 if buf[i] == 255 else buf[i])
    frames = []
    j = 0
    for tag, frame in tags(buf, i):
        if tag == 11:
            length = struct.unpack_from('<H', frame)[0]
            frames.append([(ids[k], mat, col) for k, mat, col in records[j:j+length]])
            j += length
    assert len(frames) == count and j == n
    return frames


def compose(left, right):
    a,b,c,d,x,y = left
    e,f,g,h,u,v = right
    return a*e+c*f, b*e+d*f, a*g+c*h, b*g+d*h, x+a*u+c*v, y+b*u+d*v


def tint(image, colors):
    for color in reversed(colors):
        if color == (0,0,0,255,255,255,255):
            continue
        tables = [[min(255, int(add + x*mul/255)) for x in range(256)]
                  for add,mul in zip((*color[:3],0), (*color[4:],color[3]))]
        image = image.point(sum(tables, []))
    return image


class SceneArt:
    def __init__(self, path):
        raw = path.read_bytes()
        size = int.from_bytes(raw[5:9], 'little')
        if size > 64*1024*1024:
            raise ValueError(path)
        data = lzma.decompress(raw[:9]+bytes(4)+raw[9:], format=lzma.FORMAT_ALONE)
        assert len(data) == size
        count = struct.unpack_from('<H', data, 17)[0]
        ids = struct.unpack_from(f'<{count}H', data, 19)
        pos = 19 + count*2
        self.exports = {}
        for key in ids:
            n = data[pos]
            pos += 1
            self.exports[data[pos:pos+n].decode()] = key
            pos += n
        self.textures, self.matrices, self.colors = [], [], []
        self.shapes, self.clips = {}, {}
        for typ, buf in tags(data, pos):
            if typ == 1:
                self.textures.append(texture(buf))
            elif typ == 8:
                a,b,c,d,x,y = struct.unpack('<6i',buf)
                self.matrices.append((a/1024,b/1024,c/1024,d/1024,x/10,y/10))
            elif typ == 9:
                self.colors.append(tuple(buf))
            elif typ == 2:
                key, n = struct.unpack_from('<HH',buf)
                parts = []
                for code, part in tags(buf,4):
                    assert code == 4
                    xy = [v/10 for v in struct.unpack_from('<8i',part,1)]
                    uv = struct.unpack_from('<8H',part,33)
                    parts.append((part[0],xy,uv))
                assert len(parts) == n
                self.shapes[key] = parts
            elif typ == 12:
                self.clips[struct.unpack_from('<H',buf)[0]] = clip(buf)

    def length(self, key):
        if key not in self.clips:
            return 1
        frames = self.clips[key]
        if len(frames) > 1:
            return len(frames)
        return max((self.length(k) for k,_,_ in frames[0]), default=1)

    def layers(self, key, step, mat, colors):
        if key in self.clips:
            frames = self.clips[key]
            for child, m, c in frames[step % len(frames)]:
                transform = mat if m == 65535 else compose(mat,self.matrices[m])
                palette = colors if c == 65535 else colors+[self.colors[c]]
                yield from self.layers(child, step, transform, palette)
        else:
            for page, xy, uv in self.shapes[key]:
                # The four corners can be rotated and mirrored in the atlas.
                a,b,c,d,x,y = mat
                dst = [(x+a*u+c*v,y+b*u+d*v) for u,v in zip(xy[::2],xy[1::2])]
                left,top = (math.floor(min(s)) for s in zip(*dst))
                right,bottom = (math.ceil(max(s)) for s in zip(*dst))
                if left == right or top == bottom:
                    continue
                u0,v0,u1,v1,_,_,u3,v3 = uv
                x0,y0 = dst[0]
                ax,ay = dst[1][0]-x0,dst[1][1]-y0
                bx,by = dst[3][0]-x0,dst[3][1]-y0
                det = ax*by-ay*bx
                if abs(det) < .001:
                    continue
                clip_x,clip_y = min(uv[::2]),min(uv[1::2])
                src = self.textures[page].crop((clip_x,clip_y,max(uv[::2]),max(uv[1::2])))
                def row(p,q,r,offset):
                    aa = ((q-p)*by-(r-p)*ay)/det
                    bb = ((r-p)*ax-(q-p)*bx)/det
                    return aa,bb,p-offset+(left-x0)*aa+(top-y0)*bb
                tr = row(u0,u1,u3,clip_x) + row(v0,v1,v3,clip_y)
                patch = src.transform((right-left,bottom-top),Image.Transform.AFFINE,tr,Image.Resampling.BILINEAR)
                yield left,top,tint(patch,colors)

    def render(self, name, step=0):
        layers = list(self.layers(self.exports[name],step,(1,0,0,1,0,0),[]))
        x,y = min(i for i,_,_ in layers),min(j for _,j,_ in layers)
        w = max(i+im.width for i,_,im in layers)-x
        h = max(j+im.height for _,j,im in layers)-y
        frame = Image.new('RGBA',(w,h))
        for i,j,im in layers:
            frame.alpha_composite(im,(i-x,j-y))
        l,t,r,b = frame.getbbox()
        return frame.crop((l,t,r,b)), x+(r+l)/2, -y-(b+t)/2
