/**
 * Tạo bản HTML dễ đọc, dễ thao tác của hướng dẫn vận hành từ docs/HUONG_DAN_VAN_HANH.md.
 * Chạy: npm run guide  → docs/HUONG_DAN_VAN_HANH.html (một file duy nhất, mở bằng trình duyệt, không cần mạng).
 * Markdown hỗ trợ: # / ## / ###, đoạn văn, danh sách -, 1., - [ ], lồng 1 cấp, **đậm**, *nghiêng*, `mã`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'docs', 'HUONG_DAN_VAN_HANH.md');
const OUT = path.join(root, 'docs', 'HUONG_DAN_VAN_HANH.html');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function slug(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** **đậm**, `mã` (mã bấm để chép) */
function inline(text) {
  return esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, (_, c) => `<code class="copy" title="Bấm để chép">${c}</code>`);
}

/** Tách md thành khối: h1/h2/h3, p, list (item có children) */
function parse(md) {
  const blocks = [];
  let para = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') });
    para = [];
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      flush();
      continue;
    }
    const h = /^(#{1,3}) (.+)$/.exec(line);
    if (h) {
      flush();
      blocks.push({ kind: 'h', level: h[1].length, text: h[2].trim() });
      continue;
    }
    const li = /^(\s*)(?:([-*])|(\d+)\.) (.+)$/.exec(line);
    if (li) {
      flush();
      const ordered = Boolean(li[3]);
      let text = li[4];
      let check;
      const cb = /^\[( |x)\] (.+)$/i.exec(text);
      if (cb) {
        check = true;
        text = cb[2];
      }
      const item = { text, check, children: [] };
      const prev = blocks[blocks.length - 1];
      if (li[1].length >= 2 && prev?.kind === 'list' && prev.items.length) prev.items[prev.items.length - 1].children.push(item);
      else if (prev?.kind === 'list' && prev.ordered === ordered) prev.items.push(item);
      else blocks.push({ kind: 'list', ordered, items: [item] });
      continue;
    }
    para.push(line.trim());
  }
  flush();
  return blocks;
}

let checkId = 0;
function renderList(b, sectionId) {
  // Danh sách kiểm tra → ô tích lưu lại được
  if (b.items.every((i) => i.check)) {
    return `<ul class="checklist" data-section="${sectionId}">${b.items
      .map((i) => {
        const id = `chk-${++checkId}`;
        return `<li><label><input type="checkbox" data-key="${id}"><span>${inline(i.text)}</span></label></li>`;
      })
      .join('')}</ul>`;
  }
  // Mục "Xử lý sự cố": mỗi dòng "**Triệu chứng:** cách xử lý" → thẻ gập/mở
  if (sectionId.includes('xu-ly-su-co') && b.items.every((i) => /^\*\*[^*]+\*\*/.test(i.text))) {
    return `<div class="faq">${b.items
      .map((i) => {
        const m = /^\*\*([^*]+)\*\*\s*(.*)$/.exec(i.text);
        return `<details><summary>${inline(m[1].replace(/:$/, ''))}</summary><p>${inline(m[2])}</p></details>`;
      })
      .join('')}</div>`;
  }
  const tag = b.ordered ? 'ol' : 'ul';
  const items = b.items
    .map((i) => {
      const kids = i.children.length ? renderList({ ordered: false, items: i.children }, sectionId) : '';
      return `<li>${inline(i.text)}${kids}</li>`;
    })
    .join('');
  return `<${tag}${b.ordered ? ' class="steps"' : ''}>${items}</${tag}>`;
}

function render(md) {
  const blocks = parse(md);
  let title = 'Hướng dẫn vận hành';
  let intro = '';
  const sections = [];
  let cur = null;
  let sub = null;
  const target = () => (sub ? sub.body : cur ? cur.body : null);

  for (const b of blocks) {
    if (b.kind === 'h' && b.level === 1) {
      title = b.text;
      continue;
    }
    if (b.kind === 'h' && b.level === 2) {
      cur = { id: slug(b.text), title: b.text, body: [], subs: [] };
      sub = null;
      sections.push(cur);
      continue;
    }
    if (b.kind === 'h' && b.level === 3 && cur) {
      sub = { id: `${cur.id}-${slug(b.text)}`, title: b.text, body: [] };
      cur.subs.push(sub);
      continue;
    }
    const sid = cur?.id ?? 'intro';
    let html;
    if (b.kind === 'p') {
      // Đoạn mở bằng **Nhãn:** → hộp ghi chú nổi bật
      html = /^\*\*[^*]+:\*\*/.test(b.text) ? `<div class="note">${inline(b.text)}</div>` : `<p>${inline(b.text)}</p>`;
    } else html = renderList(b, sid);
    const t = target();
    if (t) t.push(html);
    else intro += html;
  }

  const toc = sections
    .map((s) => {
      const subs = s.subs.length
        ? `<ul>${s.subs.map((x) => `<li><a href="#${x.id}">${esc(x.title)}</a></li>`).join('')}</ul>`
        : '';
      return `<li><a href="#${s.id}">${esc(s.title)}</a>${subs}</li>`;
    })
    .join('');

  const body = sections
    .map((s) => {
      const subs = s.subs
        .map((x) => {
          const m = /^Bước (\d+):\s*(.+)$/.exec(x.title);
          const head = m
            ? `<h3><span class="badge">${m[1]}</span>${esc(m[2])}</h3>`
            : `<h3>${esc(x.title)}</h3>`;
          return `<div class="sub${m ? ' step' : ''}" id="${x.id}">${head}${x.body.join('')}</div>`;
        })
        .join('');
      return `<section id="${s.id}" class="card"><h2>${esc(s.title)}</h2>${s.body.join('')}${subs}</section>`;
    })
    .join('\n');

  return { title, intro, toc, body };
}

const md = fs.readFileSync(SRC, 'utf8');
const { title, intro, toc, body } = render(md);
const builtAt = new Date().toLocaleDateString('vi-VN');

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#0b0e14;--panel:#12161f;--panel2:#0f131b;--line:#1f2937;--text:#cbd5e1;--muted:#94a3b8;--head:#fff;--accent:#f59e0b;--accent2:#fcd34d;--ok:#10b981;--code:#1e293b;--mark:#854d0e}
html.light{--bg:#f6f7fb;--panel:#fff;--panel2:#f1f3f8;--line:#e2e8f0;--text:#334155;--muted:#64748b;--head:#0f172a;--accent:#d97706;--accent2:#b45309;--ok:#059669;--code:#f1f5f9;--mark:#fde68a}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:76px}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.7 "Segoe UI",system-ui,-apple-system,Roboto,sans-serif}
header{position:sticky;top:0;z-index:10;background:var(--panel);border-bottom:1px solid var(--line);display:flex;align-items:center;gap:12px;padding:10px 20px}
header .logo{width:34px;height:34px;border-radius:9px;background:var(--accent);color:#111;display:grid;place-items:center;font-weight:900}
header h1{font-size:16px;margin:0;color:var(--head);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
header .sp{flex:1}
#q{width:min(320px,40vw);padding:8px 12px;border-radius:9px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font:inherit;font-size:14px}
#q:focus{outline:2px solid var(--accent);outline-offset:1px}
.btn{border:1px solid var(--line);background:var(--panel2);color:var(--text);border-radius:9px;padding:7px 11px;cursor:pointer;font:inherit;font-size:13px;white-space:nowrap}
.btn:hover{border-color:var(--accent)}
#menuBtn{display:none}
.layout{display:grid;grid-template-columns:270px 1fr;max-width:1240px;margin:0 auto}
nav{position:sticky;top:57px;align-self:start;height:calc(100vh - 57px);overflow:auto;padding:18px 12px 30px;border-right:1px solid var(--line)}
nav .lbl{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);padding:0 10px 6px}
nav ul{list-style:none;margin:0;padding:0}
nav ul ul{margin:2px 0 6px 12px;border-left:1px solid var(--line)}
nav a{display:block;padding:6px 10px;border-radius:8px;color:var(--text);text-decoration:none;font-size:14px;line-height:1.35}
nav ul ul a{font-size:13px;color:var(--muted);padding:4px 10px}
nav a:hover{background:var(--panel)}
nav a.active{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent2);font-weight:600}
main{padding:24px 28px 80px;min-width:0}
.hero{padding:22px 24px;border-radius:16px;background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 18%,var(--panel)),var(--panel));border:1px solid var(--line);margin-bottom:18px}
.hero h2{margin:0 0 6px;font-size:24px;color:var(--head)}
.hero p{margin:0;color:var(--muted)}
.hero .meta{margin-top:10px;font-size:12px;color:var(--muted)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:20px 24px;margin:0 0 18px}
.card h2{margin:0 0 10px;font-size:20px;color:var(--head)}
.sub{margin-top:16px;padding-top:14px;border-top:1px dashed var(--line)}
.sub h3{margin:0 0 6px;font-size:16px;color:var(--accent2);display:flex;align-items:center;gap:10px}
.badge{display:inline-grid;place-items:center;min-width:28px;height:28px;border-radius:50%;background:var(--accent);color:#111;font-size:14px;font-weight:900}
p{margin:8px 0}
ul,ol{margin:8px 0;padding-left:22px}
li{margin:4px 0}
li::marker{color:var(--accent)}
ol.steps{counter-reset:s;list-style:none;padding-left:0}
ol.steps>li{counter-increment:s;position:relative;padding-left:36px;margin:8px 0}
ol.steps>li::before{content:counter(s);position:absolute;left:0;top:1px;width:24px;height:24px;border-radius:50%;background:var(--panel2);border:1px solid var(--line);color:var(--accent2);font-size:12px;font-weight:700;display:grid;place-items:center}
strong{color:var(--head)}
code{background:var(--code);border:1px solid var(--line);border-radius:6px;padding:1px 6px;font:13px Consolas,"Cascadia Mono",monospace;color:var(--accent2)}
code.copy{cursor:copy}
code.copied{border-color:var(--ok);color:var(--ok)}
.note{margin:12px 0;padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--accent) 9%,transparent);border-left:4px solid var(--accent)}
.faq details{border:1px solid var(--line);border-radius:12px;margin:8px 0;background:var(--panel2)}
.faq summary{cursor:pointer;padding:10px 14px;font-weight:600;color:var(--head);list-style:none;display:flex;justify-content:space-between;gap:10px}
.faq summary::after{content:"+";color:var(--accent);font-weight:900}
.faq details[open] summary::after{content:"–"}
.faq details p{margin:0;padding:0 14px 12px}
.checklist{list-style:none;padding:0}
.checklist li{margin:6px 0}
.checklist label{display:flex;gap:10px;align-items:flex-start;padding:9px 12px;border:1px solid var(--line);border-radius:10px;cursor:pointer;background:var(--panel2)}
.checklist input{width:18px;height:18px;margin-top:3px;accent-color:var(--ok);flex:none}
.checklist input:checked+span{color:var(--muted);text-decoration:line-through}
.progress{display:flex;align-items:center;gap:12px;margin:6px 0 10px}
.bar{flex:1;height:8px;border-radius:9px;background:var(--panel2);border:1px solid var(--line);overflow:hidden}
.bar i{display:block;height:100%;width:0;background:var(--ok);transition:width .2s}
mark{background:var(--mark);color:inherit;border-radius:3px;padding:0 1px}
.hidden{display:none!important}
#empty{display:none;text-align:center;color:var(--muted);padding:30px}
#top{position:fixed;right:20px;bottom:20px;opacity:0;pointer-events:none;transition:opacity .2s}
#top.show{opacity:1;pointer-events:auto}
#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--panel);border:1px solid var(--ok);color:var(--ok);padding:8px 14px;border-radius:10px;font-size:13px;opacity:0;transition:opacity .2s;pointer-events:none}
#toast.show{opacity:1}
@media (max-width:860px){
  .layout{grid-template-columns:1fr}
  #menuBtn{display:inline-block}
  nav{position:fixed;left:0;top:57px;width:280px;z-index:9;background:var(--panel);transform:translateX(-100%);transition:transform .2s;border-right:1px solid var(--line)}
  nav.open{transform:none}
  main{padding:16px 14px 70px}
  .card{padding:16px}
  header h1,header .logo,header .sp,#printBtn{display:none}
  header{padding:10px 12px;gap:8px}
  #q{flex:1;width:auto;min-width:0}
}
@media print{
  header,nav,#top,#toast,.progress .btn{display:none!important}
  .layout{display:block}
  body{background:#fff;color:#000}
  .card{border:1px solid #ccc;break-inside:avoid-page}
  .faq details{display:block}
  .faq details p{display:block}
}
</style>
</head>
<body>
<header>
  <button class="btn" id="menuBtn" aria-label="Mở mục lục">☰ Mục lục</button>
  <div class="logo">X</div>
  <h1>${esc(title)}</h1>
  <div class="sp"></div>
  <input id="q" type="search" placeholder="Tìm trong hướng dẫn… (phím /)" aria-label="Tìm trong hướng dẫn">
  <button class="btn" id="theme" title="Đổi nền sáng / tối">◐ Nền</button>
  <button class="btn" id="printBtn" onclick="window.print()" title="In hoặc lưu thành PDF">⎙ In</button>
</header>
<div class="layout">
  <nav id="toc" aria-label="Mục lục"><div class="lbl">Mục lục</div><ul>${toc}</ul></nav>
  <main>
    <div class="hero"><h2>${esc(title)}</h2>${intro}<div class="meta">Mẹo: bấm vào ô <code>mã</code> để chép · gõ <code>/</code> để tìm nhanh · cập nhật ${builtAt}</div></div>
    ${body}
    <div id="empty">Không tìm thấy nội dung phù hợp.</div>
  </main>
</div>
<button class="btn" id="top" aria-label="Lên đầu trang">↑ Lên đầu</button>
<div id="toast" role="status"></div>
<script>
(function(){
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  var toast=$('#toast'),tt;
  function say(t){toast.textContent=t;toast.classList.add('show');clearTimeout(tt);tt=setTimeout(function(){toast.classList.remove('show')},1400)}

  // Nền sáng / tối
  var root=document.documentElement;
  var saved=store.get('xhh-guide-theme');
  if(saved==='light'||(!saved&&matchMedia('(prefers-color-scheme: light)').matches))root.classList.add('light');
  $('#theme').onclick=function(){root.classList.toggle('light');store.set('xhh-guide-theme',root.classList.contains('light')?'light':'dark')};

  // Mục lục trên điện thoại
  var nav=$('#toc');
  $('#menuBtn').onclick=function(){nav.classList.toggle('open')};
  $$('#toc a').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();nav.classList.remove('open');var id=a.getAttribute('href').slice(1);var el=document.getElementById(id);if(el){el.scrollIntoView({behavior:'smooth',block:'start'});try{history.replaceState(null,'','#'+id)}catch(_){}}})});

  // Bấm mã để chép
  $$('code.copy').forEach(function(c){c.addEventListener('click',function(){
    var t=c.textContent;
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){c.classList.add('copied');say('Đã chép: '+t);setTimeout(function(){c.classList.remove('copied')},1200)},function(){say('Không chép được — hãy bôi đen để chép')});
  })});

  // Danh sách kiểm tra: lưu lại, có thanh tiến độ & nút làm lại
  $$('.checklist').forEach(function(list){
    var boxes=$$('input',list);
    var prog=document.createElement('div');prog.className='progress';
    prog.innerHTML='<div class="bar"><i></i></div><span class="cnt"></span><button class="btn" type="button">Làm lại</button>';
    list.parentNode.insertBefore(prog,list);
    function upd(){var n=boxes.filter(function(b){return b.checked}).length;$('i',prog).style.width=(100*n/boxes.length)+'%';$('.cnt',prog).textContent=n+'/'+boxes.length+(n===boxes.length?' — sẵn sàng đăng!':'')}
    boxes.forEach(function(b){b.checked=store.get('xhh-guide-'+b.dataset.key)==='1';b.onchange=function(){store.set('xhh-guide-'+b.dataset.key,b.checked?'1':'0');upd()}});
    $('button',prog).onclick=function(){boxes.forEach(function(b){b.checked=false;store.set('xhh-guide-'+b.dataset.key,'0')});upd()};
    upd();
  });

  // Đánh dấu mục đang đọc trong mục lục
  var links={};$$('#toc a').forEach(function(a){links[a.getAttribute('href').slice(1)]=a});
  var targets=$$('section.card,.sub[id]');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var id=e.target.id;var a=links[id];if(!a)return;$$('#toc a.active').forEach(function(x){x.classList.remove('active')});a.classList.add('active');var sec=e.target.closest('section');if(sec&&links[sec.id]&&sec.id!==id)links[sec.id].classList.add('active')}})},{rootMargin:'-80px 0px -65% 0px'});
  targets.forEach(function(t){io.observe(t)});

  // Tìm kiếm: ẩn mục không khớp, tô vàng chữ khớp
  var q=$('#q'),orig=new Map();
  $$('section.card').forEach(function(s){orig.set(s,s.innerHTML)});
  function norm(s){return s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/đ/gi,'d').toLowerCase()}
  function search(){
    var term=q.value.trim();var nt=norm(term);var any=false;
    orig.forEach(function(html,s){
      s.innerHTML=html;
      if(!nt){s.classList.remove('hidden');return}
      var ok=norm(s.textContent).indexOf(nt)>=0;
      s.classList.toggle('hidden',!ok);
      if(ok){any=true;highlight(s,nt);$$('details',s).forEach(function(d){if(norm(d.textContent).indexOf(nt)>=0)d.open=true})}
    });
    $('#empty').style.display=nt&&!any?'block':'none';
    rebind();
  }
  function highlight(el,nt){
    var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())nodes.push(w.currentNode);
    nodes.forEach(function(n){var t=n.nodeValue,i=t.split('').map(function(c){return norm(c)||' '}).join('').indexOf(nt);if(i<0)return;var m=document.createElement('mark');var r=document.createRange();r.setStart(n,i);r.setEnd(n,i+nt.length);try{r.surroundContents(m)}catch(e){}});
  }
  function rebind(){
    $$('code.copy').forEach(function(c){c.onclick=function(){var t=c.textContent;if(navigator.clipboard)navigator.clipboard.writeText(t).then(function(){say('Đã chép: '+t)})}});
    $$('.checklist').forEach(function(list){var boxes=$$('input',list);var prog=list.previousElementSibling;if(!prog||!prog.classList.contains('progress')){prog=document.createElement('div');prog.className='progress';prog.innerHTML='<div class="bar"><i></i></div><span class="cnt"></span><button class="btn" type="button">Làm lại</button>';list.parentNode.insertBefore(prog,list)}
      function upd(){var n=boxes.filter(function(b){return b.checked}).length;$('i',prog).style.width=(100*n/boxes.length)+'%';$('.cnt',prog).textContent=n+'/'+boxes.length+(n===boxes.length?' — sẵn sàng đăng!':'')}
      boxes.forEach(function(b){b.checked=store.get('xhh-guide-'+b.dataset.key)==='1';b.onchange=function(){store.set('xhh-guide-'+b.dataset.key,b.checked?'1':'0');upd()}});
      $('button',prog).onclick=function(){boxes.forEach(function(b){b.checked=false;store.set('xhh-guide-'+b.dataset.key,'0')});upd()};upd()});
    targets=$$('section.card,.sub[id]');targets.forEach(function(t){io.observe(t)});
  }
  var deb;q.addEventListener('input',function(){clearTimeout(deb);deb=setTimeout(search,150)});
  document.addEventListener('keydown',function(e){
    if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}
    if(e.key==='Escape'&&document.activeElement===q){q.value='';search();q.blur()}
  });

  // Lên đầu trang
  var top=$('#top');addEventListener('scroll',function(){top.classList.toggle('show',scrollY>600)});top.onclick=function(){scrollTo({top:0,behavior:'smooth'})};
})();
</script>
</body>
</html>
`;

fs.writeFileSync(OUT, html, 'utf8');
console.log(`Đã tạo ${path.relative(root, OUT)} (${(html.length / 1024).toFixed(1)} KB)`);
