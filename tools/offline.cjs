// Build an offline copy from exactly the files deployed on GitHub Pages.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const read = name => fs.readFileSync(path.join(__dirname, '..', 'dist', name))
const scripts=[]
const hashes=[]
let page = read('index.html').toString().replace(/\?v=\d+(?=")/g,'')
  .replace(/<script defer src="\.\/([\w-]+\.js)"><\/script>/g, (_,name)=>{
    const text = read(name).toString().replace(/\r\n?/g,'\n')
    if (/<\/script/i.test(text)) throw new Error('Cannot inline '+name)
    hashes.push("'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'")
    scripts.push('<script>'+text+'</script>')
    return ''
  })
  .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+read('styles.css')+'</style>')
  .replace('./example.pdf','https://magic-fortune.github.io/ThesisKit/example.pdf')
  .replace(/\.\/(desk|volumes)\.webp/g,(_,name)=> 'data:image/webp;base64,'+read(name+'.webp').toString('base64'))
  .replace(/\.\/(favicon|school)\.svg/g,(_,name)=>'data:image/svg+xml;base64,'+read(name+'.svg').toString('base64'))
  .replace("script-src 'self'", 'script-src '+hashes.join(' '))
  .replace('</body>',()=>scripts.join('\n')+'\n</body>')
if(scripts.length!==6 || /(?:src|href)="\.\//.test(page)) throw new Error('Check local dependencies')
fs.writeFileSync(path.join(__dirname,'..','ThesisKit.html'),page)
console.log('ThesisKit.html · '+Buffer.byteLength(page)+' bytes')
