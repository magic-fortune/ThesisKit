// Small ZIP32 writer. Store mode keeps PNGs byte-exact. No server or CDN required.
(() => {
  const utf8 = new TextEncoder()
  const table = Uint32Array.from({length: 256}, (_, n) => {
    for (let i=0; i<8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
    return n
  })
  function crc32(bytes) {
    let sum = 0xffffffff
    for (const byte of bytes) sum = (sum >>> 8) ^ table[(sum ^ byte) & 255]
    return (sum ^ 0xffffffff) >>> 0
  }
  // Single-element arrays indicate little-endian 32-bit fields.
  function header(parts) {
    const out = new Uint8Array(parts.reduce((n,x)=>n+(Array.isArray(x)?4:2),0))
    const view = new DataView(out.buffer)
    let pos = 0
    for (const item of parts) {
      if (Array.isArray(item)) { view.setUint32(pos,item[0],true); pos+=4 }
      else { view.setUint16(pos,item,true); pos+=2 }
    }
    return out
  }
  globalThis.makeZip = (files,type='application/zip') => {
    const contents=[], directory=[]
    let offset=0, dirSize=0, count=0
    for (const [path,data] of Object.entries(files)) {
      if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')) throw Error('打包路径不正确')
      const name = utf8.encode(path)
      const bytes = typeof data==='string' ? utf8.encode(data) : data
      if (!(bytes instanceof Uint8Array) || name.length>65535) throw Error('打包文件不正确')
      const meta=[20,0x800,0,0,33,[crc32(bytes)],[bytes.length],[bytes.length],name.length,0]
      const start=header([[0x04034b50],...meta])
      const entry=header([[0x02014b50],20,...meta,0,0,0,[0],[offset]])
      contents.push(start,name,bytes)
      directory.push(entry,name)
      offset+=start.length+name.length+bytes.length
      dirSize+=entry.length+name.length
      count++
    }
    if (count>65535 || offset+dirSize>0xffffffff) throw Error('文件过大')
    return new Blob([...contents,...directory,header([[0x06054b50],0,0,count,count,[dirSize],[offset],0])],{type})
  }
})()
