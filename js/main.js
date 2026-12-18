(() => {
  const $ = selector => document.querySelector(selector);
  const dialog = $('#folio');
  // Keep the readable HTML portfolio when interactive APIs are unavailable.
  if (!dialog.showModal || typeof kenney==='undefined' ||
      typeof createHarbour==='undefined' || !$('#sea').getContext('2d')) return;
  document.body.classList.add('playing');
  dialog.close();
  let harbour, origin;
  try {
    harbour = createHarbour($('#sea'), message=>{ $('#near').textContent = message; });
  } catch (error) {
    console.error('Could not load Paper Harbour', error);
    document.body.classList.remove('playing');
    dialog.setAttribute('open','');
    return;
  }

  function read(view) {
    if(!dialog.open) {
      harbour.pause();
      origin = document.activeElement;
      dialog.showModal();
    }
    const all = view==='all';
    $('#heading').textContent = all ? 'Quick View' : $('#'+view+' h3').textContent;
    $('.intro').hidden = !all;
    for(const section of dialog.querySelectorAll('section')){
      section.hidden = !all && view!==section.id;
      section.querySelector('h3').hidden = !all;
    }
    for(const link of dialog.querySelectorAll('[data-view]')) {
      if(link.dataset.view===view) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    $('.pages').scrollTop = 0;
    $('#heading').focus({preventScroll:true});
  }
  for(const button of document.querySelectorAll('[data-view]')){
    button.addEventListener('click',()=>read(button.dataset.view));
  }
  $('#quick').addEventListener('click',()=>read('all'));
  $('#reset').addEventListener('click',harbour.reset);
  $('.close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if (e.target!==dialog) return;
    const r = dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open) return;
    if(origin && origin!==document.body) origin.focus({preventScroll:true});
    harbour.play();
  });
  const keys = {arrowup:'w', arrowdown:'s', arrowleft:'a', arrowright:'d', w:'w', a:'a', s:'s', d:'d'};
  function keyEvent(e) {
    const down = e.type==='keydown';
    if(dialog.open || (down && (e.ctrlKey || e.altKey || e.metaKey || e.isComposing))) return;
    const key = e.key.toLowerCase();
    if(keys[key]){
      e.preventDefault();
      harbour.move(keys[key],down);
    } else if(down && !e.repeat && (key==='escape' || (key==='e' && harbour.near()))) {
      e.preventDefault();
      read(key==='escape'?'all':harbour.near());
    }
  }
  window.addEventListener('keydown',keyEvent);
  window.addEventListener('keyup',keyEvent);
  harbour.play();
})();
