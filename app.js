(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const element = (tag,text,cls) => {
    const el=document.createElement(tag)
    if (text!=null) el.textContent=text
    if (cls) el.className=cls
    return el
  }
  const listen = (id,event,handler) => $(id).addEventListener(event,handler)
  const edit = $('editor')
  const demoSeal = $('sealImg').getAttribute('src')
  const details = [
    ['学院','college','学院名称','计算机科学与技术学院'],
    ['专业','major','专业名称','计算机科学与技术'],
    ['姓名','author','学生姓名','林知远'],
    ['学号','studentId','学号','2022010608'],
    ['指导教师','advisor','指导教师姓名','陈文博 副教授']
  ]
  const fonts = {'宋体':'"Songti SC", SimSun, "Noto Serif CJK SC", serif','黑体':'SimHei, "PingFang SC", sans-serif','楷体':'"Kaiti SC", STKaiti, KaiTi, serif'}
  const wordTypes = {docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    dotx:'application/vnd.openxmlformats-officedocument.wordprocessingml.template'}
  let logo=null, loading=false, imageRequest=0, toastTimer
  function toast(message) {
    $('toast').textContent=message
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>{ $('toast').textContent='' },3600)
  }
  function value(key) {
    return edit.elements.namedItem(key).value.trim().replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,'').trim()
  }
  function read() {
    const d={logo,margins:{}}
    for (const key of ['school','title','kind','font','date',...details.map(row=>row[1])]) d[key]=value(key)
    for (const key of ['size','line']) d[key]=Number(value(key))
    for (const key of ['top','bottom','left','right']) d.margins[key]=Math.min(35,Math.max(15,Number(value(key))||25))
    return d
  }
  function preview() {
    const d=read()
    const filled=details.filter(row=>d[row[1]]).length+Number(Boolean(d.date))
    const sample=!d.school && !logo && !d.title && !filled
    $('sample').hidden=!sample
    $('schoolName').textContent=sample?'明远大学':d.school||'学校名称'
    $('kindName').textContent=d.kind
    $('topic').textContent=sample?'基于深度学习的图像分类研究':d.title||'论文题目'
    $('sealImg').hidden=!sample && !logo
    if (sample || logo) $('sealImg').src=sample?demoSeal:logo.url
    else $('sealImg').removeAttribute('src')
    $('lines').replaceChildren()
    for (const [label,key,blank,example] of details) {
      const dt=element('dt')
      for (const char of label) dt.append(element('span',char))
      const data=sample?example:d[key]||blank
      const dd=element('dd',data)
      if (data.length>15) dd.style.fontSize=Math.max(1.5,39/data.length)+'cqw'
      $('lines').append(dt,dd)
    }
    $('month').textContent=sample?'二〇二六年六月':d.date||'年　月'
    $('cover').classList.toggle('long', d.title.length>28||d.school.length>11)
    $('detailState').textContent=filled?'已填 '+filled+' 项':'姓名、学号等'
    $('styleState').textContent=[d.font,edit.elements.namedItem('size').selectedOptions[0].text,d.line+' 倍行距'].join(' · ')
    const margins=['top','right','bottom','left'].map(k=>(d.margins[k]/2.1)+'cqw')
    $('paper').style.setProperty('--margins',margins.join(' '))
    for (const id of ['abstract','body']) {
      Object.assign($(id).style,{fontFamily:fonts[d.font],fontSize:(d.size*25.4/72/2.1)+'cqw',lineHeight:d.line})
    }
    if (d.school) {
      $('school').removeAttribute('aria-invalid')
      $('schoolError').textContent=''
    }
  }
  function setPage(page) {
    for (const btn of $('pageTabs').querySelectorAll('button')) {
      const active=btn.dataset.page===page
      btn.setAttribute('aria-pressed',String(active))
      $(btn.dataset.page).hidden=!active
    }
    if ($('big').open) $('big').scrollTop=0
  }
  for (const btn of $('pageTabs').querySelectorAll('button')) btn.onclick=()=>setPage(btn.dataset.page)
  listen('editor','input',e=>{
    if (e.target.type==='file') return
    if (e.target.closest('#format')) setPage('body')
    else setPage('cover')
    preview()
  })
  listen('editor','change',preview)
  for(const id of ['personal','format']) listen(id,'toggle',()=>{
    if($(id).open) setPage(id==='format'?'body':'cover')
  })
  listen('expand','click',()=>{
    const dlg=$('big')
    if (dlg.open) { dlg.close(); return }
    dlg.append($('preview'))
    $('expand').querySelector('use').setAttribute('href','#i-close')
    $('expand').setAttribute('aria-label','关闭放大预览')
    $('expand').title='关闭放大预览'
    dlg.showModal()
    $('expand').focus()
  })
  listen('big','close',()=>{
    $('generator').append($('preview'))
    $('expand').querySelector('use').setAttribute('href','#i-zoom')
    $('expand').setAttribute('aria-label','放大预览')
    $('expand').title='放大预览'
    $('expand').focus({preventScroll:true})
  })
  // Decode and redraw the image locally. The exported PNG contains no EXIF metadata.
  const originalPrompt=$('prompt').cloneNode(true)
  const originalHint=$('fileTip').textContent
  function clearLogo() {
    ++imageRequest
    logo=null
    $('fileError').textContent=''
    $('logo').value=''
    $('thumb').removeAttribute('src')
    $('thumb').hidden=$('remove').hidden=true
    $('up').removeAttribute('hidden')
    $('drop').classList.remove('loaded')
    $('prompt').replaceWith(originalPrompt.cloneNode(true))
    $('fileTip').textContent=originalHint
    toggleBusy(false)
    preview()
  }
  function toggleBusy(on) {
    loading=on
    edit.querySelectorAll('button[type=submit]').forEach(el=>el.disabled=on)
    $('drop').setAttribute('aria-busy',String(on))
  }
  async function upload(file) {
    if (!file) return
    const request=++imageRequest
    $('fileError').textContent=''
    toggleBusy(true)
    $('fileTip').textContent='正在读取校徽…'
    let url
    try {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('请使用 PNG、JPG 或 WebP 格式。')
      if (file.size>5*1024*1024) throw Error('校徽不能超过 5 MB。')
      const img=new Image()
      url=URL.createObjectURL(file)
      img.src=url
      await img.decode()
      if (request!==imageRequest) return
      const iw=img.naturalWidth, ih=img.naturalHeight
      if (!iw || !ih || iw*ih>40000000) throw Error('图片尺寸过大或无效，请换一张校徽。')
      const canvas=element('canvas'),scale=Math.min(1,1600/Math.max(iw,ih))
      const width=canvas.width=Math.max(1,Math.round(iw*scale))
      const height=canvas.height=Math.max(1,Math.round(ih*scale))
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(img,0,0,width,height)
      const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if (!png) throw Error('无法转换图片，请使用其他文件。')
      const bytes=new Uint8Array(await png.arrayBuffer())
      if (request!==imageRequest) return
      logo={bytes,width,height,url:canvas.toDataURL('image/png')}
      $('thumb').src=logo.url
      $('up').setAttribute('hidden','')
      $('thumb').hidden=$('remove').hidden=false
      $('drop').classList.add('loaded')
      $('prompt').textContent=file.name
      setPage('cover')
      preview()
    } catch(error) {
      if(request===imageRequest) $('fileError').textContent=(error instanceof DOMException?'图片损坏或无法读取，请更换文件。':error.message)+(logo?' 仍保留原校徽。':'')
    } finally {
      if (url) URL.revokeObjectURL(url)
      if (request===imageRequest) {
        $('fileTip').textContent=logo?'点击或拖放以更换校徽':originalHint
        toggleBusy(false)
        $('logo').value=''
      }
    }
  }
  listen('drop','click',()=>$('logo').click())
  listen('logo','change',e=>upload(e.target.files[0]))
  listen('remove','click',()=>{clearLogo();setPage('cover')})
  for (const event of ['dragenter','dragover','dragleave','drop']) listen('drop',event,e=>{
    e.preventDefault()
    $('drop').classList.toggle('over',event==='dragenter'||event==='dragover')
    if(event==='drop') upload(e.dataTransfer.files[0])
  })
  for(const event of ['dragover','drop']) window.addEventListener(event,e=>{
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })
  listen('resetButton','click',()=>{ $('confirm').returnValue=''; $('confirm').showModal() })
  listen('confirm','close',()=>{
    if ($('confirm').returnValue!=='reset') return
    edit.reset()
    $('personal').open=$('format').open=false
    $('school').removeAttribute('aria-invalid')
    $('schoolError').textContent=''
    clearLogo()
    setPage('cover')
    toast('已重置模板')
  })
  function toggleMenu(open) {
    $('wordMenu').hidden=!open
    $('more').setAttribute('aria-expanded',String(open))
  }
  listen('more','click',()=>toggleMenu($('wordMenu').hidden))
  document.addEventListener('click',event=>{ if(!event.target.closest('.split')) toggleMenu(false) })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('wordMenu').hidden) {toggleMenu(false);$('more').focus()}
  })
  listen('editor','submit',e=>{
    e.preventDefault()
    toggleMenu(false)
    if(loading) return
    const d=read()
    if (!d.school) {
      $('schoolError').textContent='请先填写学校名称。'
      $('school').setAttribute('aria-invalid','true')
      $('school').focus()
      return
    }
    if (!edit.checkValidity()) {
      $('format').open=true
      requestAnimationFrame(()=>edit.reportValidity())
      return
    }
    try {
      const type=e.submitter?.value||'docx'
      const tex=type==='latex'
      const files=tex?makeLatex(d):makeWord(d,type==='dotx')
      const blob=makeZip(files,wordTypes[type])
      const a=element('a')
      a.download=(d.school+'-'+d.kind).replace(/[\\/:*?"<>|]/g,'_')+(tex?'-LaTeX.zip':'.'+type)
      a.href=URL.createObjectURL(blob)
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
      toast(tex?'已生成 LaTeX 压缩包，用 XeLaTeX 编译 main.tex 两次。':'已生成 Word '+(type==='docx'?'文档':'模板')+'，请查看浏览器下载列表。')
    } catch {
      toast('生成失败，请检查输入和校徽，重新尝试。')
    }
  })

  // Catalog links are vetted at curation time. Live repository metadata is untrusted.
  function link(title,url) {
    const a=element('a',title)
    a.href=url
    a.target='_blank'
    a.rel='noopener noreferrer'
    return a
  }
  const normalize=t=>t.toLowerCase().replace(/\s+/g,'').normalize('NFKC')
  const query=()=>$('query').value.trim()
  function bySchool(q) {
    return CATALOG.find(item=>[item.school,...item.aliases].some(s=>normalize(s)===normalize(q)))?.school
  }
  function useSchool(name) {
    if (!name) return
    if ($('school').value.trim()!==name) clearLogo()
    $('school').value=name.slice(0,28)
    setPage('cover')
    preview()
    location.hash='generate'
  }
  function card(item) {
    const article=element('article',null,'resource panel')
    const tags=element('div',null,'tags')
    for(const s of [item.source,item.degree,item.format]) tags.append(element('span',s,s==='学校官网'?'school':''))
    const actions=element('div',null,'row between')
    const use=element('button','用此校名生成','quiet')
    use.onclick=()=>useSchool(item.school)
    actions.append(link(item.source==='学校官网'?'查看官网':'查看仓库',item.url),use)
    article.append(tags,element('h3',item.school),element('h4',item.title),element('p',item.description),actions)
    return article
  }
  let current=null
  function cancelSearch() {
    if(current) current.abort()
    current=null
    $('network').hidden=true
  }
  function filter() {
    const q=normalize(query())
    const all=CATALOG.filter(item=>
      item.format.includes($('fileFilter').value) && item.source.includes($('sourceFilter').value)
      && item.degree.includes($('degreeFilter').value)
      && (!q || [item.school,item.title,...item.aliases,item.format,item.source].some(s=>normalize(s).includes(q))))
    $('count').textContent='已收录模板（'+all.length+'）'
    $('empty').hidden=!!all.length
    $('useQuery').hidden=!q||query().length>28
    $('results').replaceChildren(...all.map(card))
  }
  function resetSearch(q='') {
    cancelSearch()
    $('query').value=q
    for (const k of ['fileFilter','degreeFilter','sourceFilter']) $(k).value=''
    filter()
  }
  listen('clearFilters','click',()=>{resetSearch();$('query').focus()})
  listen('query','input',()=>{cancelSearch();filter()})
  for(const key of ['fileFilter','degreeFilter','sourceFilter']) listen(key,'change',filter)
  listen('useQuery','click',e=>{
    e.preventDefault()
    useSchool(bySchool(query())||query())
  })
  function repository(repo) {
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo.full_name)||repo.full_name.split('/').some(s=>s==='..'||s==='.')) return null
    const node=element('article',null,'resource panel')
    node.append(element('h3',repo.full_name),element('p',(repo.description||'暂无项目介绍').slice(0,140)))
    const actions=element('div',null,'row between')
    actions.append(link('查看仓库','https://github.com/'+repo.full_name),element('small','★ '+Number(repo.stargazers_count||0).toLocaleString()))
    node.append(actions)
    return node
  }
  listen('searchForm','submit',async e=>{
    e.preventDefault()
    const q=query().replace(/["\u0000-\u001f:]/g,' ').trim()
    if (!q) {toast('请输入学校名称或简称');$('query').focus();return}
    cancelSearch()
    const controller=new AbortController()
    current=controller
    const timeout=setTimeout(()=>controller.abort(),11000)
    const term='"'+(bySchool(q)||q)+'" 论文 模板 in:name,description,readme'
    const params=new URLSearchParams({q:term,per_page:'6'})
    $('network').hidden=false
    $('feedback').textContent='正在查找公开仓库…'
    $('online').replaceChildren()
    $('onGithub').href='https://github.com/search?type=repositories&q='+encodeURIComponent(term)
    try {
      const res=await fetch('https://api.github.com/search/repositories?'+params,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
      if(!res.ok) throw Error([403,429].includes(res.status)?'rate':'search')
      const data=await res.json()
      if (current!==controller) return
      const nodes=data.items.map(repository).filter(Boolean)
      $('feedback').textContent=nodes.length?'来自 GitHub 的公开仓库，未逐一核对。下方筛选仅用于已收录模板。':'没有匹配的公开仓库，可尝试校名全称或英文简称。'
      $('online').replaceChildren(...nodes)
    } catch(err) {
      if(current!==controller) return
      $('feedback').textContent=(err.message==='rate'?'GitHub 暂时限制了搜索频率。':'暂时无法连接 GitHub。')+'可在 GitHub 中直接查看，或继续使用下方已收录的模板。'
    } finally {
      clearTimeout(timeout)
      if (current===controller) current=null
    }
  })
  function route() {
    const library=location.hash==='#library'
    $('generator').hidden=library
    $('library').hidden=!library
    $(library?'libraryTab':'generateTab').setAttribute('aria-current','page')
    $(library?'generateTab':'libraryTab').removeAttribute('aria-current')
    document.title='ThesisKit · '+(library?'查找论文模板':'毕业论文模板生成器')
    if (!library) cancelSearch()
    window.scrollTo(0,0)
  }
  function findMine() {
    resetSearch(value('school'))
    location.hash='library'
    route()
  }
  listen('findMine','click',findMine)
  listen('help','click',()=>$('guide').showModal())
  $('guide').querySelector('.icon').onclick=()=>$('guide').close()
  listen('goLibrary','click',()=>{$('guide').close();findMine()})
  window.addEventListener('hashchange',route)
  preview()
  filter()
  route()
})()
