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
    ['学院','college','学院名称','信息管理学院'],
    ['专业','major','专业名称','信息管理与信息系统'],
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
    const sample=!d.school && !logo && !d.title && !d.date && !details.some(row=>d[row[1]])
    $('findMine').hidden=!d.school
    $('schoolName').textContent=sample?'明远大学':d.school||'学校名称'
    $('kindName').textContent=d.kind
    $('topic').textContent=sample?'高校图书馆座位利用率研究':d.title||'论文题目'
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
    Object.assign($('fontLine').style,{fontFamily:fonts[d.font],fontSize:d.size+'pt',lineHeight:d.line})
    $('styleState').textContent=[d.font,edit.elements.namedItem('size').selectedOptions[0].text,d.line+' 倍行距'].join(' · ')
    const margins=['top','right','bottom','left'].map(k=>(d.margins[k]/2.1)+'cqw')
    $('paper').style.setProperty('--margins',margins.join(' '))
    for (const id of pageOrder.slice(1)) {
      Object.assign($(id).style,{fontFamily:fonts[d.font],fontSize:(d.size*25.4/72/2.1)+'cqw',lineHeight:d.line})
    }
    fitPreview()
    if (d.school) {
      $('school').removeAttribute('aria-invalid')
      $('schoolError').textContent=''
    }
  }
  // The preview, Word and TeX share one example, including the simulated observations.
  const sampleData=THESIS_SAMPLE
  const pageOrder=['cover','abstract','english','toc','body','methods','figures','conclusion','references','thanks','appendix']
  const sectionPages=pageOrder.slice(4)
  const pageLabels=['封面','中文摘要','英文摘要','目录',...sampleData.contents.filter(s=>s.level===1).map(s=>s.title.split('  ')[0])]
  const pageGroup={english:'abstract',methods:'body',conclusion:'body',thanks:'references',appendix:'references'}
  let visiblePage='cover'
  const picture=URL.createObjectURL(new Blob([sampleData.png],{type:'image/png'}))
  function buildPreview() {
    const data=sampleData
    for(const [item,english] of [['abstract',false],['english',true]]){
      const keys=element('p',null,'keys')
      keys.append(element('b',english?'Keywords　':'关键词　'),english?data.keywordsEn:data.keywords)
      $(item).append(element('h3',english?'ABSTRACT':'摘　要'),element('p',english?data.abstractEn:data.abstract),keys)
    }
    function addBlock(box,block) {
      if(block==='@figure'){
        const img=element('img')
        img.src=picture
        img.alt=data.rows.slice(1).map(row=>row[0]+' '+row[3]+'%').join('，')
        const chart=element('figure')
        chart.append(img,element('figcaption','图3-1　'+data.figureTitle))
        box.append(chart)
      }else if(block==='@table'){
        const table=element('table')
        table.createCaption().textContent='表3-1　'+data.tableTitle
        const head=table.createTHead(),body=table.createTBody()
        data.rows.forEach((items,i)=>{
          const row=(i?body:head).insertRow()
          for(const val of items) row.append(element(i?'td':'th',val))
        })
        box.append(table)
      }else if(block==='@equation'){
        const equation=element('div',null,'equation')
        const fraction=element('i')
        fraction.append(element('span','n'),element('span','N'))
        equation.append(element('i','R'),' = ',fraction,' × 100%',element('small','（2-1）'))
        box.append(equation)
      }else if(block==='@references'){
        data.references.forEach((text,i)=>{
          const ref=element('p',null,'entry')
          ref.append(element('span','['+(i+1)+']'),text)
          box.append(ref)
        })
      }else{
        const p=element('p')
        for (const part of block.split(/(\[\d+\])/)) {
          if(/^\[\d+\]$/.test(part)){
            const cite=element('button',part)
            cite.title='查看参考文献 '+part
            cite.onclick=()=>setPage('references')
            p.append(cite)
          }else p.append(part)
        }
        box.append(p)
      }
    }
    for (const {page,level,title,number,blocks} of data.contents){
      const key=sectionPages[page-1]
      const name=(number?number+'　':'')+title
      if (level<=3) {
        const li=element('li',null,level===1?'':'minor indent'+level)
        const jump=element('button',name)
        jump.append(element('i'),element('span',page))
        jump.onclick=()=>setPage(key)
        li.append(jump)
        $('contents').append(li)
      }
      $(key).append(element('h'+(level+2),name))
      for (const block of blocks) addBlock($(key),block)
    }
    pageOrder.forEach((key,i)=>{
      $('turnTo').append(new Option((i+1)+' / '+pageOrder.length+'　'+pageLabels[i],key))
      if(i){
        const box=$(key),inner=element('div',null,'copy')
        inner.append(...box.childNodes)
        box.append(inner,element('div',i<=3?['','I','II','III'][i]:String(i-3),'folio'))
      }
    })
  }
  function fitPreview() {
    const box=$(visiblePage),inner=box.querySelector('.copy')
    if(!inner||!box.offsetHeight)return
    const style=getComputedStyle(box)
    const available=box.clientHeight-parseFloat(style.paddingTop)-Math.max(parseFloat(style.paddingBottom),box.clientWidth*.1)
    inner.style.transform=''
    if(inner.offsetHeight>available)inner.style.transform='scale('+available/inner.offsetHeight+')'
  }
  function setPage(page) {
    visiblePage=page
    for(const item of pageOrder) $(item).hidden=item!==page
    for (const btn of $('pageTabs').querySelectorAll('button')) {
      btn.setAttribute('aria-pressed',String(btn.dataset.page===(pageGroup[page]||page)))
    }
    $('turnTo').value=page
    $('turnTo').title=pageLabels[pageOrder.indexOf(page)]
    $('previousPage').disabled=page===pageOrder[0]
    $('nextPage').disabled=page===pageOrder.at(-1)
    if ($('big').open) scrollPaper()
    fitPreview()
  }
  buildPreview()
  listen('previousPage','click',()=>setPage(pageOrder[pageOrder.indexOf(visiblePage)-1]))
  listen('nextPage','click',()=>setPage(pageOrder[pageOrder.indexOf(visiblePage)+1]))
  listen('turnTo','change',e=>setPage(e.target.value))
  if(window.ResizeObserver)new ResizeObserver(fitPreview).observe($('paper'))
  setPage('cover')
  for (const btn of $('pageTabs').querySelectorAll('button')) btn.onclick=()=>setPage(btn.dataset.page)
  listen('editor','input',e=>{
    if (e.target.type==='file') return
    if (e.target.closest('#format')) setPage('body')
    else setPage('cover')
    preview()
  })
  listen('editor','change',preview)
  const tabs=Array.from($('editorTabs').querySelectorAll('button'))
  function editTab(id){
    for(const tab of tabs){
      const active=tab.dataset.tab===id
      tab.setAttribute('aria-selected',String(active))
      tab.tabIndex=active?0:-1
      $(tab.dataset.tab).hidden=!active
    }
    hideSuggestions()
    setPage(id==='format'?'body':'cover')
  }
  for (const [i,tab] of tabs.entries()) {
    tab.onclick=()=>editTab(tab.dataset.tab)
    tab.onkeydown=e=>{
      const n=tabs.length
      const next={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key]
      if(next==null)return
      e.preventDefault()
      tabs[next].focus()
      editTab(tabs[next].dataset.tab)
    }
  }
  function jumpTo(target,focus){
    $(target).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'})
    $(focus).focus({preventScroll:true})
  }
  listen('mobilePreview','click',()=>jumpTo('preview','turnTo'))
  listen('backToForm','click',()=>jumpTo('generator',$('editorTabs').querySelector('[aria-selected=true]').id))
  $('preview').addEventListener('keydown',e=>{
    if(e.target.closest('select')||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      const next=pageOrder.indexOf(visiblePage)+(e.key==='ArrowLeft'?-1:1)
      if(pageOrder[next])setPage(pageOrder[next])
    }
  })
  // Swipe on the inset paper only. Leave vertical scroll, pinch zoom and the enlarged reader native.
  let gesture=null
  listen('paper','pointerdown',e=>{
    gesture=e.isPrimary && e.pointerType==='touch' && !$('big').open && !e.target.closest('button')
      ? {x:e.clientX,y:e.clientY,id:e.pointerId} : null
  })
  listen('paper','pointercancel',()=>{gesture=null})
  listen('paper','pointerup',e=>{
    if (gesture?.id!==e.pointerId) return
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
    gesture=null
    if (Math.abs(dx)<50 || Math.abs(dx)<Math.abs(dy)*1.8) return
    const target=pageOrder[pageOrder.indexOf(visiblePage)+(dx<0?1:-1)]
    if (target) setPage(target)
  })
  // Scroll the sheet independently, so navigation stays reachable at any magnification.
  let magnification=100
  function scrollPaper() {
    const box=$('stage')
    box.scrollTop=0
    box.scrollLeft=(box.scrollWidth-box.clientWidth)/2
  }
  function zoom(percent) {
    const box=$('stage')
    const y=box.scrollTop/box.scrollHeight||0
    magnification=Math.min(250,Math.max(75,percent))
    box.style.setProperty('--scale',magnification/100)
    $('scale').textContent=magnification+'%'
    $('smaller').disabled=magnification===75
    $('larger').disabled=magnification===250
    scrollPaper()
    box.scrollTop=y*box.scrollHeight
  }
  listen('smaller','click',()=>zoom(magnification-25))
  listen('larger','click',()=>zoom(magnification+25))
  listen('scale','click',()=>zoom(100))
  listen('big','click',e=>{ if(e.target===$('big')) $('big').close() })
  listen('expand','click',()=>{
    const dlg=$('big')
    if (dlg.open) { dlg.close(); return }
    dlg.append($('preview'))
    $('expand').querySelector('use').setAttribute('href','#i-close')
    $('expand').setAttribute('aria-label','关闭放大预览')
    $('expand').title='关闭放大预览'
    dlg.showModal()
    zoom(100)
    scrollPaper()
    $('expand').focus({preventScroll:true})
  })
  listen('big','close',()=>{
    $('generator').append($('preview'))
    $('stage').style.removeProperty('--scale')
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
    editTab('basic')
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
  document.addEventListener('focusin',event=>{if(!event.target.closest('.split'))toggleMenu(false)})
  listen('more','keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();toggleMenu(true);$('wordMenu').querySelector('button').focus()}
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('wordMenu').hidden) {toggleMenu(false);$('more').focus()}
  })
  listen('editor','submit',e=>{
    e.preventDefault()
    toggleMenu(false)
    if(loading) return
    const d=read()
    if (!d.school) {
      editTab('basic')
      $('schoolError').textContent='请先填写学校名称。'
      $('school').setAttribute('aria-invalid','true')
      $('school').focus()
      return
    }
    if (!edit.checkValidity()) {
      editTab('format')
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
  const colleges=new Map()
  const aliases=new Map()
  for(const item of CATALOG) {
    const names=colleges.get(item.school)||new Set()
    for(const name of [item.school,...item.aliases]) {
      const alias=normalize(name)
      names.add(alias)
      if(!aliases.has(alias)) aliases.set(alias,new Set())
      aliases.get(alias).add(item.school)
    }
    colleges.set(item.school,names)
  }
  function bySchool(q) {
    const possible=aliases.get(normalize(q))
    return possible?.size===1?[...possible][0]:null
  }
  const locations=[...new Set(CATALOG.map(item=>item.province))].sort((a,b)=>a.localeCompare(b,'zh-CN'))
  for(const province of locations) $('provinceFilter').append(new Option(province,province))
  $('badge').textContent=colleges.size
  $('badge').title=colleges.size+' 所高校'
  function useSchool(name) {
    if (!name) return
    if ($('school').value.trim()!==name) clearLogo()
    editTab('basic')
    $('school').value=name.slice(0,28)
    hideSuggestions()
    setPage('cover')
    preview()
    location.hash='generate'
  }
  let selected=-1
  function hideSuggestions(){
    selected=-1
    $('suggestions').hidden=true
    $('school').setAttribute('aria-expanded','false')
    $('school').removeAttribute('aria-activedescendant')
  }
  function suggest() {
    const q=normalize(value('school'))
    const menu=$('suggestions')
    menu.replaceChildren()
    hideSuggestions()
    if(!q||colleges.has(value('school')))return
    const choices=[...colleges].filter(([,names])=>[...names].some(n=>n.includes(q)))
      .sort((a,b)=>Number(b[1].has(q))-Number(a[1].has(q)))
    for(const [name] of choices.slice(0,6)){
      const option=element('button',name)
      option.type='button'
      option.tabIndex=-1
      option.id='suggest-'+menu.childElementCount
      option.setAttribute('role','option')
      option.setAttribute('aria-selected','false')
      option.append(element('small',CATALOG.find(item=>item.school===name).province))
      option.onmousedown=e=>e.preventDefault()
      option.onclick=()=>{
        $('school').value=name
        hideSuggestions()
        setPage('cover')
        preview()
      }
      menu.append(option)
    }
    menu.hidden=!menu.childElementCount
    $('school').setAttribute('aria-expanded',String(!menu.hidden))
  }
  listen('school','input',suggest)
  listen('school','focus',suggest)
  listen('school','keydown',e=>{
    if(e.isComposing||$('suggestions').hidden)return
    const options=[...$('suggestions').children]
    if(e.key==='Escape')hideSuggestions()
    if(e.key==='Enter'){
      e.preventDefault()
      if(selected>=0||bySchool(value('school'))||options.length===1)options[Math.max(0,selected)].click()
      else hideSuggestions()
    }
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      const up=e.key==='ArrowUp'
      selected=up&&selected===-1?options.length-1:(selected+(up?-1:1)+options.length)%options.length
      options.forEach((option,i)=>option.setAttribute('aria-selected',String(i===selected)))
      $('school').setAttribute('aria-activedescendant',options[selected].id)
    }
  })
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.school-field'))hideSuggestions()})
  document.addEventListener('focusin',e=>{if(e.target!==$('school'))hideSuggestions()})
  const bookmarks=new Set()
  const storageKey='thesiskit.saved.urls.v1'
  try{
    const urls=JSON.parse(localStorage.getItem(storageKey)||'[]')
    if(Array.isArray(urls)) for(const url of urls) if(CATALOG.some(item=>item.url===url)) bookmarks.add(url)
  }catch{}
  function icon(name) {
    const ns='http://www.w3.org/2000/svg'
    const svg=document.createElementNS(ns,'svg')
    const use=document.createElementNS(ns,'use')
    use.setAttribute('href','#i-'+name)
    svg.setAttribute('aria-hidden','true')
    svg.append(use)
    return svg
  }
  let savedOnly=false
  function card(item,index) {
    const article=element('article',null,'resource panel')
    const head=element('div',null,'row')
    const badge=element('span',String((page-1)*perPage+index+1).padStart(2,'0'),'number')
    badge.setAttribute('aria-hidden','true')
    const heading=element('div',null,'resource-heading')
    heading.append(element('h3',item.school),element('small',item.province+'　/　'+item.degree))
    const save=element('button',null,'icon bookmark')
    function sync(){
      save.setAttribute('aria-pressed',String(bookmarks.has(item.url)))
      save.title=bookmarks.has(item.url)?'取消收藏':'收藏模板'
      save.setAttribute('aria-label',save.title+' · '+item.school+' '+item.title)
      $('starCount').textContent=bookmarks.size
    }
    save.onclick=()=>{
      if(bookmarks.has(item.url))bookmarks.delete(item.url)
      else bookmarks.add(item.url)
      try{localStorage.setItem(storageKey,JSON.stringify([...bookmarks]))}
      catch{toast('当前浏览器无法保存收藏，关闭页面后会清除。')}
      sync()
      if(savedOnly)filter(page)
    }
    save.append(icon('bookmark'))
    sync()
    head.append(badge,heading)
    const title=element('h4',item.title)
    const formats=element('div',null,'formats')
    for(const f of item.format.split(' / ')) formats.append(element('span',f,f.toLowerCase()))
    const actions=element('div',null,'row between')
    const use=element('button','用此校名生成','quiet')
    use.onclick=()=>useSchool(item.school)
    const url=link(item.source==='学校官网'?'学校官网':'GitHub',item.url)
    url.prepend(icon(item.source==='学校官网'?'school':'github'))
    url.append(icon('chevron'))
    url.setAttribute('aria-label',item.school+' '+item.title+' · '+item.source)
    actions.append(url,use)
    const summary=element('div',null,'description')
    summary.append(title,element('p',item.description))
    article.append(head,summary,formats,actions,save)
    return article
  }
  let current=null
  function cancelSearch() {
    if(current) current.abort()
    current=null
    $('network').hidden=true
  }
  const selectors=['fileFilter','degreeFilter','sourceFilter','provinceFilter']
  let page=1
  const perPage=12
  function filter(requested=1) {
    const q=normalize(query())
    const exact=aliases.get(q)
    const all=CATALOG.filter(item=>
      item.format.includes($('fileFilter').value) && item.source.includes($('sourceFilter').value)
      && item.degree.includes($('degreeFilter').value)
      && (!$('provinceFilter').value||item.province===$('provinceFilter').value)
      && (!savedOnly || bookmarks.has(item.url))
      && (!q || (exact?exact.has(item.school):[item.school,item.title,...item.aliases,item.format,item.source,item.province].some(s=>normalize(s).includes(q)))))
    $('count').textContent=(savedOnly?'我的收藏':'模板列表')+'  '
    $('count').append(element('small',new Set(all.map(i=>i.school)).size+' 所高校，'+all.length+' 个资源'))
    $('starCount').textContent=bookmarks.size
    $('starFilter').setAttribute('aria-pressed',String(savedOnly))
    $('empty').hidden=!!all.length
    $('empty').textContent=savedOnly&&!bookmarks.size?'还没有收藏的模板。点击资源旁的书签，即可在本机收藏。':'未找到符合条件的模板。可以调整筛选、搜索 GitHub，或使用校名生成通用模板。'
    $('useQuery').hidden=!q||query().length>28||(!bySchool(query())&&all.length>0)
    const pages=Math.max(1,Math.ceil(all.length/perPage))
    page=Math.min(requested,pages)
    $('results').replaceChildren(...all.slice((page-1)*perPage,page*perPage).map(card))
    const pager=$('pager')
    pager.hidden=pages===1
    pager.replaceChildren()
    function navButton(label,n) {
      const btn=element('button',label)
      btn.disabled=n<1||n>pages
      if(n===page)btn.setAttribute('aria-current','page')
      btn.onclick=()=>{
        filter(n)
        $('count').scrollIntoView({block:'start'})
        $('count').focus({preventScroll:true})
      }
      pager.append(btn)
    }
    navButton('上一页',page-1)
    for(let i=1;i<=pages;i++){
      if(i===1||i===pages||Math.abs(page-i)<=1)navButton(i,i)
      else if(i===page-2||i===page+2)pager.append(element('span','…'))
    }
    navButton('下一页',page+1)
  }
  $('count').tabIndex=-1
  function resetSearch(q='') {
    cancelSearch()
    $('query').value=q
    for (const k of selectors)$(k).value=''
    savedOnly=false
    filter()
  }
  listen('starFilter','click',()=>{cancelSearch();savedOnly=!savedOnly;filter()})
  listen('clearFilters','click',()=>{resetSearch();$('query').focus()})
  listen('query','input',()=>{cancelSearch();filter()})
  for(const key of selectors)listen(key,'change',()=>{cancelSearch();filter()})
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
    $('librarySubtitle').textContent=colleges.size+' 所高校 · '+CATALOG.length+' 个资源入口'
    document.body.classList.toggle('browsing',library)
    $('librarySubtitle').append(element('span','收录学校官网与 GitHub 社区模板'))
    $('generator').hidden=library
    $('library').hidden=!library
    $(library?'libraryTab':'generateTab').setAttribute('aria-current','page')
    $(library?'generateTab':'libraryTab').removeAttribute('aria-current')
    document.title='ThesisKit · '+(library?'查找论文模板':'毕业论文模板生成器')
    if (!library) cancelSearch()
    window.scrollTo(0,0)
    if(!library)requestAnimationFrame(fitPreview)
  }
  function findMine() {
    hideSuggestions()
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
