
(async function(){
  const track=document.querySelector('.feature-track');
  if(!track)return;
  // V6.46: one source of truth for galleries, covers, and featured artwork.
  // Serve via Live Server / Cloudflare Pages (fetch does not work from file://).
  let data;
  try {
    const response=await fetch('portfolio-data.json',{cache:'no-cache'});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    data=await response.json();
    if(!data.collections||!data.covers||!Array.isArray(data.featured)||!data.featured.length)throw new Error('Invalid portfolio data');
  } catch(error) {
    console.error('Portfolio data failed to load:',error);
    const notice=document.createElement('p');
    notice.textContent='Portfolio artwork could not load. Please refresh the page.';
    notice.setAttribute('role','alert');
    track.parentElement.append(notice);
    return;
  }
  // Render carousel, navigation dots, thumbnails, and collection covers from JSON.
  const dots=document.querySelector('.feature-dots');
  const thumbs=document.querySelector('.featured-thumbnails');
  track.replaceChildren();dots.replaceChildren();thumbs.replaceChildren();
  const labels=new Map();
  Object.values(data.collections).forEach(items=>items.forEach(([src,label])=>labels.set(src,label)));
  data.featured.forEach((src,i)=>{
    const label=labels.get(src)||src.split('/').pop().replace(/\.[^.]+$/,'').replace(/[-_]/g,' ');
    const slide=document.createElement('div');slide.className='feature-slide'+(i===0?' is-active':'');
    slide.dataset.slide=String(i);slide.setAttribute('aria-hidden',String(i!==0));
    const img=document.createElement('img');img.src=src;img.alt=label;img.loading=i===0?'eager':'lazy';img.fetchPriority=i===0?'high':'auto';slide.append(img);track.append(slide);
    const dot=document.createElement('button');dot.className='feature-dot'+(i===0?' active':'');dot.dataset.dot=String(i);dot.type='button';dot.setAttribute('aria-label',`Show ${label}`);dot.setAttribute('aria-current',String(i===0));dots.append(dot);
    const thumb=document.createElement('button');thumb.className='featured-thumb'+(i===0?' selected':'');thumb.dataset.feature=String(i);thumb.type='button';thumb.setAttribute('aria-label',`View ${label}`);
    const preview=document.createElement('img');preview.src=src;preview.alt='';preview.loading='lazy';thumb.append(preview);thumbs.append(thumb);
  });
  document.querySelectorAll('.project-card[data-open]').forEach(card=>{
    const cover=data.covers[card.dataset.open];if(!cover)return;
    const image=card.querySelector('.project-image img');if(image)image.src=cover[2];
    const title=card.querySelector('.project-info > span');
    if(title){title.replaceChildren(document.createTextNode(cover[0]));if(card.dataset.open.startsWith('client-')){const small=document.createElement('small');small.textContent=cover[1];title.append(small)}}
    card.setAttribute('aria-label',`View ${cover[0]} ${cover[1]}`);
  });
  // Randomize the ten featured works once per page load, keeping the
  // large slides, pagination dots and thumbnail buttons in the same order.
  const initialSlides=[...track.querySelectorAll('.feature-slide')];
  const initialDots=[...document.querySelectorAll('[data-dot]')];
  const initialThumbs=[...document.querySelectorAll('[data-feature]')];
  const order=initialSlides.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  // Avoid repeating the original authored sequence in the unlikely event
  // the random shuffle happens to return it unchanged.
  if(order.length>1 && order.every((value,i)=>value===i)){
    [order[0],order[1]]=[order[1],order[0]];
  }
  const dotContainer=document.querySelector('.feature-dots');
  const thumbContainer=document.querySelector('.featured-thumbnails');
  order.forEach((oldIndex,newIndex)=>{
    const slide=initialSlides[oldIndex],dot=initialDots[oldIndex],thumb=initialThumbs[oldIndex];
    slide.dataset.slide=String(newIndex);
    dot.dataset.dot=String(newIndex);
    thumb.dataset.feature=String(newIndex);
    track.append(slide);
    dotContainer.append(dot);
    thumbContainer.append(thumb);
  });
  const slides=[...track.querySelectorAll('.feature-slide')];
  let active=0, art=[],lightIndex=0;
  const $=id=>document.getElementById(id);
  // Seamless directional carousel: clones permit continued forward/backward motion.
  const count=slides.length;
  const before=slides[count-1].cloneNode(true),after=slides[0].cloneNode(true);
  before.removeAttribute('data-slide');after.removeAttribute('data-slide');
  track.prepend(before);track.append(after);
  let position=1, transitioning=false;
  function renderSelection(){
    slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===active);slide.setAttribute('aria-hidden',String(i!==active))});
    $('slide-number').textContent=String(active+1).padStart(2,'0');
    document.querySelectorAll('[data-dot]').forEach(b=>{const yes=Number(b.dataset.dot)===active;b.classList.toggle('active',yes);b.setAttribute('aria-current',String(yes))});
    document.querySelectorAll('[data-feature]').forEach(b=>{const yes=Number(b.dataset.feature)===active;b.classList.toggle('selected',yes);if(yes){const shelf=b.parentElement;shelf.scrollTo({left:Math.max(0,b.offsetLeft-shelf.offsetLeft-shelf.clientWidth/2+b.clientWidth/2),behavior:'smooth'})}});
  }
  function setPosition(animate=true){
    track.style.transition=animate?'transform .8s cubic-bezier(.22,1,.36,1)':'none';
    track.style.transform=`translateX(${-position*100}%)`;
    if(!animate){void track.offsetWidth;track.style.transition='transform .8s cubic-bezier(.22,1,.36,1)'}
  }
  function step(direction){if(transitioning)return;transitioning=true;active=(active+direction+count)%count;position+=direction;renderSelection();setPosition()}
  track.addEventListener('transitionend',e=>{
    if(e.target!==track||e.propertyName!=='transform')return;
    if(position===count+1){position=1;setPosition(false)}
    else if(position===0){position=count;setPosition(false)}
    transitioning=false;
  });
  function jump(index){if(transitioning||index===active)return;const forward=(index-active+count)%count;const backward=(active-index+count)%count;
    if(Math.min(forward,backward)===1){step(forward===1?1:-1);return}
    active=index;position=index+1;renderSelection();setPosition(false);
  }
  // V6.41: swipe on mobile, including embedded WebKit browsers that
  // sometimes cancel touchend during horizontal gestures. No desktop wheel handler.
  const featureViewport=document.querySelector('.feature-viewport');
  if(featureViewport){
    let gesture=null;
    const mobile=()=>matchMedia('(max-width: 700px)').matches;
    featureViewport.addEventListener('touchstart',e=>{
      if(!mobile()||e.touches.length!==1){gesture=null;return}
      const t=e.touches[0];gesture={x:t.clientX,y:t.clientY,lastX:t.clientX,lastY:t.clientY,done:false};
    },{passive:true});
    featureViewport.addEventListener('touchmove',e=>{
      if(!gesture||!mobile()||e.touches.length!==1)return;
      const t=e.touches[0];gesture.lastX=t.clientX;gesture.lastY=t.clientY;
      const dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
      if(!gesture.done&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.3){
        gesture.done=true;
        step(dx<0?1:-1);
      }
    },{passive:true});
    featureViewport.addEventListener('touchend',e=>{
      if(!gesture)return;
      if(!gesture.done&&mobile()){
        const t=e.changedTouches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
        if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.3)step(dx<0?1:-1);
      }
      gesture=null;
    },{passive:true});
    featureViewport.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
  }
  $('next').addEventListener('click',()=>step(1));
  $('prev').addEventListener('click',()=>step(-1));
  document.querySelectorAll('[data-dot]').forEach(b=>b.addEventListener('click',()=>jump(Number(b.dataset.dot))));
  document.querySelectorAll('[data-feature]').forEach(b=>b.addEventListener('click',()=>{jump(Number(b.dataset.feature));document.getElementById('featured-work')?.scrollIntoView({behavior:'smooth',block:'start'})}));
  renderSelection();setPosition(false);
  // Portfolio data is loaded once from portfolio-data.json above.
  const collections=$('collections'),detail=$('collection-view'),feature=document.querySelector('.feature-section');
  const gallery=$('art-grid'), galleryPrev=$('gallery-prev'), galleryNext=$('gallery-next');
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let galleryIndex=0, galleryFrame=0, lightReturn=null;
  function updateGallery(){
    const tiles=[...gallery.children]; if(!tiles.length||detail.hidden)return;
    const max=Math.max(0,gallery.scrollWidth-gallery.clientWidth), left=gallery.scrollLeft;
    galleryIndex=tiles.reduce((best,t,i)=>Math.abs(t.offsetLeft-tiles[0].offsetLeft-left)<Math.abs(tiles[best].offsetLeft-tiles[0].offsetLeft-left)?i:best,0);
    const end=max>1&&left>=max-2;
    $('gallery-count').textContent=`${String(end?tiles.length:galleryIndex+1).padStart(2,'0')} / ${String(tiles.length).padStart(2,'0')}`;
    $('gallery-progress-fill').style.width=`${max?Math.max(1/tiles.length,left/max)*100:100}%`;
    galleryPrev.disabled=left<=2; galleryNext.disabled=left>=max-2;
  }
  function moveGallery(direction){
    const tiles=[...gallery.children]; if(!tiles.length)return;
    const target=tiles[Math.max(0,Math.min(tiles.length-1,galleryIndex+direction))];
    gallery.scrollTo({left:target.offsetLeft-tiles[0].offsetLeft,behavior:reduced()?'instant':'smooth'});
  }
  galleryPrev.addEventListener('click',()=>moveGallery(-1));galleryNext.addEventListener('click',()=>moveGallery(1));
  gallery.addEventListener('scroll',()=>{cancelAnimationFrame(galleryFrame);galleryFrame=requestAnimationFrame(updateGallery)},{passive:true});
  window.addEventListener('resize',updateGallery);
  let drag=null, suppressClick=false;
  gallery.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={x:e.clientX,left:gallery.scrollLeft,id:e.pointerId,moved:false};suppressClick=false;});
  gallery.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>6&&!drag.moved){drag.moved=true;gallery.setPointerCapture(e.pointerId);gallery.classList.add('is-dragging');}if(drag.moved){gallery.scrollLeft=drag.left-dx;e.preventDefault();}});
  function finishDrag(){if(!drag)return;suppressClick=drag.moved;drag=null;gallery.classList.remove('is-dragging');setTimeout(()=>suppressClick=false,0);}
  gallery.addEventListener('pointerup',finishDrag);gallery.addEventListener('pointercancel',finishDrag);gallery.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)finishDrag()});
  gallery.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation()}},true);
  function openCollection(key){
    const items=data.caseStudies?.[key]||data.collections[key];if(!items)return;
    const isCase=!!data.caseStudies?.[key];art=items;const meta=data.covers[key];
    $('collection-title').textContent=meta[0];
    const isHamline=key==='client-2025'||key==='client-2026';
    $('collection-subtitle').textContent=isHamline?`${meta[1]} · Graphic Design Internship (Seasonal)`:meta[1];
    $('case-intro').hidden=key!=='client-2026';$('case-metrics').hidden=key!=='client-2026';gallery.classList.toggle('is-seamless',isCase);gallery.classList.toggle('is-basketball',key==='sport-basketball');
    $('gallery-label').textContent=isCase?'Season design portfolio':'Selected artwork';
    gallery.replaceChildren();
    items.forEach(([src,label,preview],i)=>{
      const btn=document.createElement('button');btn.className='art-tile';btn.type='button';btn.setAttribute('aria-label',`View ${label}`);
      const img=document.createElement('img');img.src=preview||src;img.alt=label;img.loading=i<3?'eager':'lazy';img.draggable=false;img.decoding='async';btn.append(img);btn.addEventListener('click',()=>showLightbox(i));gallery.append(btn);
    });
    collections.hidden=true;feature.hidden=true;detail.hidden=false;gallery.scrollLeft=0;galleryIndex=0;
    history.replaceState(null,'','#'+key);requestAnimationFrame(()=>{detail.scrollIntoView({behavior:'instant',block:'start'});updatePortfolioActive();updateGallery()});
  }
  function back(){detail.hidden=true;collections.hidden=false;feature.hidden=false;history.replaceState(null,'',location.pathname);requestAnimationFrame(()=>{document.getElementById('collections')?.scrollIntoView({behavior:'instant',block:'start'});updatePortfolioActive()});renderSelection()}
  document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>openCollection(b.dataset.open)));
  $('back-to-collections').addEventListener('click',back);
  const portfolioLink=document.querySelector('.nav-portfolio');
  const featuredTarget=document.getElementById('featured-work');
  // Portfolio navigation always leads to the actual artwork, never the intro.
  portfolioLink?.addEventListener('click',e=>{
    e.preventDefault();
    if(!detail.hidden){detail.hidden=true;collections.hidden=false;feature.hidden=false;renderSelection()}
    history.replaceState(null,'',location.pathname+'#featured-work');
    requestAnimationFrame(()=>featuredTarget?.scrollIntoView({behavior:'smooth',block:'start'}));
  });
  // Highlight Portfolio only when its content is in view; never on initial intro.
  function updatePortfolioActive(){
    if(!portfolioLink || !featuredTarget)return;
    const viewportHeight=window.innerHeight;
    const rect=featuredTarget.getBoundingClientRect();
    const collectionRect=collections.getBoundingClientRect();
    const visiblePortfolio=!detail.hidden || (rect.top < viewportHeight*.65 && collectionRect.bottom > viewportHeight*.3);
    portfolioLink.classList.toggle('is-current',visiblePortfolio);
    if(visiblePortfolio)portfolioLink.setAttribute('aria-current','page');
    else portfolioLink.removeAttribute('aria-current');
  }
  window.addEventListener('scroll',updatePortfolioActive,{passive:true});
  window.addEventListener('resize',updatePortfolioActive);
  requestAnimationFrame(updatePortfolioActive);
  function showLightbox(i){if($('lightbox').hidden)lightReturn=document.activeElement;lightIndex=(i+art.length)%art.length;$('lightbox-image').src=art[lightIndex][0];$('lightbox-image').alt=art[lightIndex][1];$('mobile-lightbox-count').textContent=`${String(lightIndex+1).padStart(2,'0')} / ${String(art.length).padStart(2,'0')}`;$('mobile-lightbox-progress').style.width=`${(lightIndex+1)/art.length*100}%`;$('lightbox').hidden=false;document.body.style.overflow='hidden';$('lightbox-close').focus({preventScroll:true})}
  function closeLightbox(){if(matchMedia('(max-width:600px)').matches){const tiles=[...gallery.children];if(tiles[lightIndex])gallery.scrollTo({left:tiles[lightIndex].offsetLeft-tiles[0].offsetLeft,behavior:'instant'});lightReturn=tiles[lightIndex]||lightReturn;}$('lightbox').hidden=true;document.body.style.overflow='';lightReturn?.focus({preventScroll:true})}
  let lightTouch=null;
  $('lightbox-image').addEventListener('touchstart',e=>{lightTouch=matchMedia('(max-width:600px)').matches&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true});
  $('lightbox-image').addEventListener('touchmove',e=>{if(e.touches.length!==1)lightTouch=null},{passive:true});
  $('lightbox-image').addEventListener('touchcancel',()=>lightTouch=null,{passive:true});
  $('lightbox-image').addEventListener('touchend',e=>{if(!lightTouch)return;const t=e.changedTouches[0],dx=t.clientX-lightTouch.x,dy=t.clientY-lightTouch.y;lightTouch=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.4){showLightbox(lightIndex+(dx<0?1:-1));}},{passive:true});
  $('lightbox-close').addEventListener('click',closeLightbox);
  $('lightbox-prev').addEventListener('click',()=>showLightbox(lightIndex-1));
  $('lightbox-next').addEventListener('click',()=>showLightbox(lightIndex+1));
  $('lightbox').addEventListener('click',e=>{if(e.target===$('lightbox'))closeLightbox()});
  document.addEventListener('keydown',e=>{if(!$('lightbox').hidden){if(e.key==='Escape')closeLightbox();if(e.key==='ArrowRight')showLightbox(lightIndex+1);if(e.key==='ArrowLeft')showLightbox(lightIndex-1)}else if(!detail.hidden){if(e.key==='Escape')back();if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();moveGallery(e.key==='ArrowRight'?1:-1)}}else if(e.key==='ArrowRight')$('next').click();else if(e.key==='ArrowLeft')$('prev').click()});
  if(location.hash&&data.collections[location.hash.slice(1)])openCollection(location.hash.slice(1));
  else if(location.hash==='#featured-work')requestAnimationFrame(()=>document.getElementById('featured-work')?.scrollIntoView({behavior:'instant'}));
})();

(function(){
  const cursor=document.querySelector('.custom-cursor');
  if(!cursor || window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  // Activate only after actual mouse input, including on Windows hybrid devices.
  const root=document.documentElement;
  let x=-100,y=-100,cx=-100,cy=-100;
  function animate(){cx+=(x-cx)*.36;cy+=(y-cy)*.36;cursor.style.transform=`translate3d(${cx}px,${cy}px,0) translate(-50%,-50%)`;requestAnimationFrame(animate)}
  document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;root.classList.add('has-custom-cursor');x=e.clientX;y=e.clientY;cursor.classList.add('visible');const target=e.target.closest('button,a');cursor.classList.toggle('on-control',!!target);cursor.classList.toggle('on-project',!!e.target.closest('.project-card,.art-tile,.featured-thumb,.hero-arrow,.feature-dot,.nav-bubble a'))});
  document.addEventListener('pointerleave',()=>cursor.classList.remove('visible'));
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){root.classList.remove('has-custom-cursor');cursor.classList.remove('visible','pressed');return;}if(e.pointerType==='mouse')cursor.classList.add('pressed')});
  document.addEventListener('pointerup',()=>cursor.classList.remove('pressed'));
  requestAnimationFrame(animate);
})();

/* V6.18 — fades content into view and gently out in either scroll direction.
   No hidden-on-load state: the page remains readable without JavaScript. */
(function(){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const targets=[...document.querySelectorAll('.intro-section, .feature-viewport, .featured-shelf, .section-line, .project-card, .about-story, .resume-block')];
  if(!targets.length)return;
  targets.forEach(el=>el.classList.add('scroll-fade'));
  let pending=false;
  function update(){
    pending=false;
    const h=window.innerHeight;
    targets.forEach(el=>{
      if(el.closest('[hidden]'))return;
      const r=el.getBoundingClientRect();
      if(r.bottom < -100 || r.top > h+100)return;
      // Each element gradually appears near the bottom and fades near the top.
      const entering=Math.max(0,Math.min(1,(h-r.top)/(h*.28)));
      const leaving=Math.max(0,Math.min(1,r.bottom/(h*.22)));
      const visibility=Math.max(.18,Math.min(entering,leaving));
      el.style.setProperty('--scroll-visibility',visibility.toFixed(3));
      el.style.setProperty('--scroll-shift',((1-visibility)*8).toFixed(1)+'px');
    });
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  new MutationObserver(schedule).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden']});
  schedule();
})();

/* V6.38 — finite project shelves with natural trackpad movement.
   No duplicated cards, no looping; wheel gestures move smoothly to either end. */
(function(){
  function init(){
    document.querySelectorAll('.collections .slider-shell').forEach(shell=>{
      const row=shell.querySelector('.horizontal-card-row');
      if(!row || row.dataset.finiteWheelReady)return;
      row.dataset.finiteWheelReady='true';
      shell.addEventListener('wheel',e=>{
        if(e.ctrlKey||e.metaKey||e.defaultPrevented)return;
        let delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
        if(e.deltaMode===1)delta*=16;
        else if(e.deltaMode===2)delta*=row.clientWidth;
        if(Math.abs(delta)<.1)return;
        const max=Math.max(0,row.scrollWidth-row.clientWidth);
        if(max<=1)return;
        const atStart=row.scrollLeft<=1 && delta<0;
        const atEnd=row.scrollLeft>=max-1 && delta>0;
        if(atStart||atEnd)return; // Let the page scroll at the ends.
        e.preventDefault();
        row.scrollLeft=Math.max(0,Math.min(max,row.scrollLeft+delta));
      },{passive:false});
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();

/* V6.20: visible shelf navigation, including cards that extend off-screen. */
(function(){
  function initShelves(){
    document.querySelectorAll('.slider-shell').forEach(shell=>{
      const row=shell.querySelector('.horizontal-card-row,.horizontal-art-row');
      if(!row || row.dataset.loopReady)return;
      const prev=shell.querySelector('.row-arrow-prev'),next=shell.querySelector('.row-arrow-next');
      function update(){
        const overflow=row.scrollWidth>row.clientWidth+3;
        prev.disabled=!overflow||row.scrollLeft<=2;
        next.disabled=!overflow||row.scrollLeft+row.clientWidth>=row.scrollWidth-3;
        prev.setAttribute('aria-hidden',String(prev.disabled));
        next.setAttribute('aria-hidden',String(next.disabled));
      }
      const step=()=>Math.max(200,Math.round(row.clientWidth*.7));
      prev.addEventListener('click',()=>row.scrollBy({left:-step(),behavior:'smooth'}));
      next.addEventListener('click',()=>row.scrollBy({left:step(),behavior:'smooth'}));
      row.addEventListener('scroll',update,{passive:true});
      window.addEventListener('resize',update,{passive:true});
      new ResizeObserver(update).observe(row);
      new MutationObserver(update).observe(row,{childList:true});
      update();
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initShelves);else initShelves();
})();

