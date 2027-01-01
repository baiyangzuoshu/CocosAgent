// 只在会话回收失败时提取第一条强引用路径。快照只在内存中解析，报告不写字符串值。
export async function retainingPath(cdp) {
    const chunks = []
    const collect = ({chunk}) => chunks.push(chunk)
    cdp.on('HeapProfiler.addHeapSnapshotChunk',collect)
    try { await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false}) }
    finally { cdp.off('HeapProfiler.addHeapSnapshotChunk',collect) }
    const {snapshot,nodes,edges,strings} = JSON.parse(chunks.join(''))
    const meta = snapshot.meta, n = meta.node_fields.length, e = meta.edge_fields.length
    const nodeTypes = meta.node_types[0], edgeTypes = meta.edge_types[0]
    const nodeName = i=>strings[nodes[i+1]], nodeType = i=>nodeTypes[nodes[i]]
    const offsets = new Uint32Array(nodes.length/n + 1)
    const counts = meta.node_fields.indexOf('edge_count')
    let pos = 0
    for (let i=0;i<nodes.length;i+=n) {
        offsets[i/n] = pos
        pos += nodes[i+counts]*e
    }
    offsets[nodes.length/n] = pos
    const via = new Int32Array(nodes.length/n).fill(-1)
    const from = new Int32Array(nodes.length/n).fill(-1)
    const queue = [0]
    const clean = name => /^[a-zA-Z_$. ]{1,60}$/.test(name) ? name : '*'
    for (let cursor=0;cursor<queue.length;cursor++) {
        const i = queue[cursor]
        for (let j=offsets[i/n]; j<offsets[i/n+1]; j+=e) {
            const kind = edgeTypes[edges[j]], child = edges[j+2]
            if (kind==='weak' || (i!==0 && kind==='shortcut')) continue
            if (kind==='property' && strings[edges[j+1]]==='restoreLayout') {
                const path = []
                for (let p=i;p>0;p=from[p/n]) {
                    const k = via[p/n], type = edgeTypes[edges[k]]
                    const key = ['property','context','internal'].includes(type)?clean(strings[edges[k+1]]):type
                    path.unshift([key,nodeType(p),clean(nodeName(p))])
                }
                return path
            }
            if (!child || via[child/n]!==-1) continue
            via[child/n] = j
            from[child/n] = i
            queue.push(child)
        }
    }
    return []
}
