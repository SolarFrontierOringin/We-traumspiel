(function(){
  'use strict';
  function initSolarSystemSizeToggle(){
    const viewport=document.getElementById('solar-system-viewport');
    const frame=viewport&&viewport.closest('.solar-system-frame');
    const button=document.getElementById('solar-system-size-toggle');
    if(!viewport||!frame||!button||button.dataset.ready==='1') return;
    button.dataset.ready='1';
    button.addEventListener('click',function(){
      const minimized=viewport.classList.toggle('is-minimized');
      frame.classList.toggle('is-minimized',minimized);
      button.textContent=minimized?'＋':'−';
      button.setAttribute('aria-pressed',minimized?'true':'false');
      button.setAttribute('aria-label',minimized?'Fenster des Sonnensystems auf volle Größe vergrößern':'Fenster des Sonnensystems verkleinern');
      button.title=minimized?'Fenster maximieren':'Fenster minimieren';
    });
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',initSolarSystemSizeToggle,{once:true});
  }else{
    initSolarSystemSizeToggle();
  }
})();
