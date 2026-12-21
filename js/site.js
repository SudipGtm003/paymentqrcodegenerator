(function(){
  if(document.body.classList.contains("app-page"))return;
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

// PWA install prompt
(function(){
  // Register service worker (needed for installability)
  if('serviceWorker' in navigator){
    window.addEventListener('load', function(){
      navigator.serviceWorker.register('./sw.js').catch(function(){});
    });
  }

  var banner=document.getElementById('installBanner');
  var btn=document.getElementById('installBtn');
  var close=document.getElementById('installClose');
  var later=document.getElementById('installLater');
  var text=document.getElementById('installText');
  if(!banner) return;
  var dismissed = localStorage.getItem('pwaInstallDismissed');
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if(isStandalone || dismissed === '1') return;

  var deferred=null;
  function show(msg){ if(msg && text) text.textContent=msg; banner.classList.add('show'); }
  function hide(){ banner.classList.remove('show'); }

  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferred=e;
    show('Install this app on your phone for quick access.');
  });

  if(btn) btn.addEventListener('click', async function(){
    if(deferred){
      deferred.prompt();
      try { await deferred.userChoice; } catch(_){}
      deferred=null;
      hide();
      localStorage.setItem('pwaInstallDismissed','1');
    } else {
      var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
      if(isIos){
        show('On iPhone: tap Share, then "Add to Home Screen".');
      } else {
        show('Use your browser menu and choose "Install app" or "Add to Home screen".');
      }
    }
  });
  function dismiss(){ hide(); localStorage.setItem('pwaInstallDismissed','1'); }
  if(close) close.addEventListener('click', dismiss);
  if(later) later.addEventListener('click', dismiss);

  window.addEventListener('load', function(){
    var isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent);
    var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if(isMobile && !deferred && !isStandalone && localStorage.getItem('pwaInstallDismissed') !== '1'){
      if(isIos){
        show('On iPhone: tap Share, then "Add to Home Screen" to install.');
      } else {
        setTimeout(function(){ if(!deferred && localStorage.getItem('pwaInstallDismissed') !== '1') show('Add this app to your home screen for quick access.'); }, 1200);
      }
    }
  });
})();
