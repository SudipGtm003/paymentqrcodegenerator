(function(){
  var btn=document.getElementById('settingsMenuBtn');
  var menu=document.getElementById('settingsMenu');
  if(!btn||!menu) return;
  function close(){ menu.classList.remove('open'); btn.setAttribute('aria-expanded','false'); }
  function open(){ menu.classList.add('open'); btn.setAttribute('aria-expanded','true'); }
  btn.addEventListener('click', function(e){
    e.stopPropagation();
    if(menu.classList.contains('open')) close(); else open();
  });
  document.addEventListener('click', function(e){ if(!menu.contains(e.target) && e.target!==btn) close(); });
  document.addEventListener('keydown', function(e){ if(e.key==='Escape') close(); });
  menu.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){
      close();
      // on index page, hashchange/app logic will handle; allow normal navigation otherwise
    });
  });
})();
