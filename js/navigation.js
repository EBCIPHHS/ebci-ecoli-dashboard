(() => {
  const links=Array.from(document.querySelectorAll('.site-sidebar nav a[href^="#"]'));
  const entries=links.map(link=>({link,section:document.getElementById(link.getAttribute('href').slice(1))})).filter(entry=>entry.section);
  if(!entries.length)return;
  let queued=false;
  function update(){
    queued=false;
    const line=Math.min(120,window.innerHeight*.2);
    let active=entries[0];
    for(const entry of entries){if(entry.section.getBoundingClientRect().top<=line)active=entry;}
    if(window.scrollY>0 && window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2)active=entries[entries.length-1];
    for(const entry of entries){if(entry===active)entry.link.setAttribute('aria-current','location');else entry.link.removeAttribute('aria-current');}
  }
  function schedule(){if(!queued){queued=true;window.requestAnimationFrame(update);}}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('load',schedule);
  document.addEventListener('toggle',schedule,true);
  update();
})();
