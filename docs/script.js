window.DREAMLITE_MEDIA={"generation.mp4":"assets/generation.mp4","generation.webp":"assets/generation.webp","interactive.mp4":"assets/interactive.mp4","interactive.webp":"assets/interactive.webp","multi.mp4":"assets/multi.mp4","multi.webp":"assets/multi.webp","single.mp4":"assets/single.mp4","single.webp":"assets/single.webp"};
(() => {
  "use strict";
  const media = window.DREAMLITE_MEDIA || {};
  const asset = file => media[file] || "media/" + file;
  const clips = {
    generation: {title:"Image Generation", seconds:18.25, resultAt:433 / 30},
    single: {title:"Single-image Editing", seconds:10.45, resultAt:5.2, description:"Remove the glasses from a portrait."},
    multi: {title:"Multi-image Editing", seconds:9.63, resultAt:178 / 30, description:"Bring a cat and a puppy into the same lakeside campsite."},
    interactive: {title:"Interactive Editing", seconds:37.57, resultAt:1055 / 30, holdAt:35.8, closeAt:36.3,
      speedHint:"Mixed speed: 2× until the portrait opens, then 0.75× with a two-second hold. Switch to 1×."}
  };
  const paths = {
    play:'<path d="M6 3.8a.8.8 0 0 1 1.22-.66l11.5 7.4a.8.8 0 0 1 0 1.34l-11.5 7.4A.8.8 0 0 1 6 18.6z" fill="currentColor"/>',
    pause:'<path d="M6 4h4v15H6zm7 0h4v15h-4z" fill="currentColor"/>',
    expand:'<path d="M4.5 9V4.5H9m5 0h4.5V9m0 5v4.5H14m-5 0H4.5V14" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    replay:'<path d="M5 9a7.5 7.5 0 1 1 .4 6M5 4.5V9h4.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const icon = kind => '<svg viewBox="0 0 23 23" aria-hidden="true">'+paths[kind]+'</svg>';
  const clock = t => {const s=Math.floor(Math.max(0,t));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0");};
  const dialog=document.querySelector("#expanded");
  const closeButton=document.querySelector("#close-dialog");
  let expanded=null;
  closeButton.addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener("close",()=>{
    if(!expanded)return;
    const {viewer,slot,button}=expanded;
    move(viewer,slot);expanded=null;
    document.body.style.overflow="";button.focus();
  });
  function move(viewer,parent){
    const video=viewer.querySelector("video");
    const playing=!video.paused&&!video.ended;
    parent.append(viewer);
    if(playing)video.play().catch(()=>{});
  }
  for(const card of document.querySelectorAll(".card")){
    const slot=card.querySelector(".viewer-slot");
    slot.append(document.querySelector("#viewer-template").content.cloneNode(true));
    const viewer=slot.querySelector(".viewer");
    const video=viewer.querySelector("video");
    video.muted = true;
    const play=viewer.querySelector(".play"), screen=viewer.querySelector(".screen-action"), seek=viewer.querySelector(".scrub");
    const expand=viewer.querySelector(".expand"), speed=viewer.querySelector(".speed"), time=viewer.querySelector(".clock");
    const region=viewer.querySelector(".air-region"), feedback=viewer.querySelector(".feedback");
    const samples=document.createElement("canvas");samples.width=samples.height=1;
    const ctx=samples.getContext("2d",{willReadFrequently:true});
    let mixedSpeed = true;
    let speedTimer, holdTimer = 0;
    let holdPassed = false;
    let key, revision=0, radioTimer=0;
    expand.innerHTML=icon("expand");
    const duration=()=>Number.isFinite(video.duration)&&video.duration>0?video.duration:clips[key].seconds;
    function syncSpeed(){
      clearTimeout(speedTimer);
      const {resultAt, holdAt, closeAt} = clips[key];
      const now = video.currentTime;
      if (now < holdAt) holdPassed = false;
      const rate = mixedSpeed ? (now < resultAt ? 2 : 0.75) : 1;
      if (video.playbackRate !== rate) video.playbackRate = rate;
      const label = rate + "×";
      if (speed.textContent !== label) speed.textContent = label;
      const hint = mixedSpeed
        ? (clips[key].speedHint || "Mixed speed: 2× until the result, then 0.75×. Switch to 1×.")
        : "Playing at 1×. Switch to mixed speed.";
      if (speed.title !== hint) {
        speed.title = hint;
        speed.setAttribute("aria-label", hint);
      }
      if (!mixedSpeed || video.paused || video.seeking || video.readyState < 3) return;
      if (holdAt !== undefined && !holdPassed && now >= holdAt && now < closeAt) {
        holdPassed = true;
        holdTimer = setTimeout(() => {
          holdTimer = 0;
          start();
        }, 2000);
        video.pause();
        return;
      }
      const next = now < resultAt ? resultAt : holdAt;
      if (next !== undefined && now < next) speedTimer = setTimeout(syncSpeed, Math.max(20, 1000 * (next - now) / rate));
    }
    function update(){
      syncSpeed();
      const total=duration(), now=Math.min(total,video.currentTime||0);
      seek.max=total;seek.value=now;seek.style.setProperty("--progress",(now/total*100)+"%");
      seek.setAttribute("aria-valuetext",clock(now)+" of "+clock(total));
      time.textContent=clock(now)+" / "+clock(total);
      const kind=video.ended?"replay":video.paused&&!holdTimer?"play":"pause";
      play.innerHTML=icon(kind);
      const action={replay:"Replay",play:"Play",pause:"Pause"}[kind]+" "+clips[key].title;
      play.setAttribute("aria-label",action);screen.setAttribute("aria-label",action);
    }
    function radioColor(){
      if(viewer.dataset.radio!=="redrawn"||!video.videoWidth||video.readyState<2||!ctx)return;
      try{
        ctx.drawImage(video,Math.round(video.videoWidth*.716),Math.round(video.videoHeight*.032),2,2,0,0,1,1);
        const rgb=ctx.getImageData(0,0,1,1).data;
        region.style.backgroundColor="rgb("+rgb[0]+","+rgb[1]+","+rgb[2]+")";
        region.firstElementChild.style.filter=rgb[1]<90?"invert(1)":"none";
      }catch{}
    }
    function radioLoop(){
      clearTimeout(radioTimer);radioColor();
      if(!video.paused&&viewer.dataset.radio==="redrawn")radioTimer=setTimeout(radioLoop,120);
    }
    async function start(){
      const current=revision;
      if(video.ended)video.currentTime=0;
      try {
        syncSpeed();
        await video.play();
        if (current === revision) feedback.textContent = "";
      }
      catch(err){if(current===revision&&err.name!=="AbortError")feedback.textContent="Playback could not start. Press play to try again.";}
    }
    function clearHold(){
      clearTimeout(holdTimer);
      holdTimer = 0;
    }
    function pause(){
      clearHold();
      video.pause();
      update();
    }
    function toggle(){if((video.paused&&!holdTimer)||video.ended)start();else pause();}
    document.querySelector("#overview-video").addEventListener("play",pause);
    function select(next,autoplay=false){
      clearHold();holdPassed = false;
      revision++;video.pause();key=next;
      video.autoplay = autoplay;
      viewer.dataset.radio=(next==="multi"||next==="single")?"redrawn":"native";
      clearTimeout(radioTimer);region.style.backgroundColor="#fdfdfd";region.firstElementChild.style.filter="";
      video.poster=asset(key+".webp");video.src=asset(key+".mp4");
      video.setAttribute("aria-label",clips[key].title+" screen recording on iPhone 17 Pro");
      video.defaultPlaybackRate = mixedSpeed ? 2 : 1;
      video.load();feedback.textContent="";
      for(const b of card.querySelectorAll("[data-clip]"))b.setAttribute("aria-pressed",String(b.dataset.clip===key));
      const description=card.querySelector(".edit-description");
      if(description)description.textContent=clips[key].description;
      update();if(autoplay)start();
    }
    video.addEventListener("seeking",()=>{
      // Seeking before the portrait (including a loop) arms the hold for the next pass.
      holdPassed = video.currentTime >= clips[key].holdAt;
      if (holdTimer) { clearHold(); start(); }
    });
    for(const name of ["play","pause","loadedmetadata","seeking","seeked","timeupdate","ended","ratechange"]){
      video.addEventListener(name,()=>{if(key)update();});
    }
    video.addEventListener("playing",()=>{feedback.textContent="";radioLoop();});
    video.addEventListener("seeked",radioColor);
    video.addEventListener("pause",()=>{clearTimeout(radioTimer);radioColor();});
    video.addEventListener("error",()=>{feedback.textContent="This video could not load. Reload the page to try again.";});
    play.addEventListener("click",toggle);screen.addEventListener("click",toggle);
    seek.addEventListener("input",()=>{
      const target=Number(seek.value);
      if(video.readyState>=1)video.currentTime=target;
      else{
        const current=revision;
        video.addEventListener("loadedmetadata",()=>{if(current===revision){video.currentTime=target;update();}},{once:true});
        video.preload="auto";video.load();
      }
    });
    speed.addEventListener("click",()=>{
      mixedSpeed = !mixedSpeed;
      video.defaultPlaybackRate = mixedSpeed ? 2 : 1;
      if (holdTimer) { clearHold(); start(); }
      else syncSpeed();
    });
    expand.addEventListener("click",()=>{
      expanded={viewer,slot,button:expand};
      dialog.querySelector("h2").textContent=clips[key].title;
      move(viewer,dialog.querySelector(".modal-target"));dialog.showModal();document.body.style.overflow="hidden";closeButton.focus();
    });
    for(const button of card.querySelectorAll("[data-clip]")){
      button.addEventListener("click",()=>{if(key!==button.dataset.clip)select(button.dataset.clip,!video.paused);});
    }
    select(card.dataset.card==="editing"?"single":card.dataset.card, true);
  }
})();

(() => {
  const dialog=document.querySelector("#figure-view");
  const scroll=dialog.querySelector(".figure-scroll");
  const image=scroll.querySelector("img");
  const zoom=document.querySelector("#figure-zoom");
  let opener;
  function setZoom(on){
    dialog.classList.toggle("zoomed",on);
    zoom.setAttribute("aria-pressed",String(on));
    zoom.textContent=on?"Fit figure":"Zoom in";
    scroll.scrollTo(0,0);
  }
  document.querySelectorAll("[data-figure]").forEach(button=>{
    button.addEventListener("click",()=>{
      const figure=button.closest("figure");
      const source=figure.querySelector("img");
      image.src=source.currentSrc||source.src;
      image.alt=source.alt;
      document.querySelector("#figure-label").textContent=figure.dataset.title;
      opener=button;setZoom(false);dialog.showModal();document.body.style.overflow="hidden";
    });
  });
  zoom.addEventListener("click",()=>setZoom(!dialog.classList.contains("zoomed")));
  image.addEventListener("click",()=>setZoom(!dialog.classList.contains("zoomed")));
  document.querySelector("#figure-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener("close",()=>{document.body.style.overflow="";if(opener)opener.focus();});
})();

(() => {
  const tiles = Array.from(document.querySelectorAll(".sample-tile"));
  const pairs = new Map();
  for (const tile of tiles) {
    const {pair, kind} = tile.dataset;
    if (!pairs.has(pair)) pairs.set(pair, {});
    pairs.get(pair)[kind] = tile;
  }
  const samples = Array.from(pairs.values());
  const dialog = document.querySelector("#sample-view");
  const frame = dialog.querySelector(".sample-frame");
  const image = frame.querySelector("img");
  const prompt = dialog.querySelector(".sample-caption p");
  const promptLabel = dialog.querySelector(".sample-caption h3");
  const modes = dialog.querySelectorAll("[data-mode]");
  const position = dialog.querySelector(".sample-position");
  const zoom = dialog.querySelector(".sample-zoom");
  const close = dialog.querySelector(".sample-close");
  let selected = 0;
  let kind = "gen";
  let opener;

  function setZoom(on) {
    dialog.classList.toggle("zoomed", on);
    zoom.setAttribute("aria-pressed", String(on));
    zoom.textContent = on ? "Fit image" : "View at 100%";
    frame.scrollTo(0, 0);
  }

  function show(index, mode = kind) {
    selected = (index + samples.length) % samples.length;
    kind = mode;
    const tile = samples[selected][kind];
    image.alt = tile.querySelector("img").alt;
    image.src = tile.dataset.original;
    promptLabel.textContent = kind === "gen" ? "Generation prompt" : "Editing instruction";
    prompt.textContent = tile.querySelector(".tile-prompt").textContent;
    for (const button of modes) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === kind));
    }
    position.textContent = (selected + 1) + " / " + samples.length;
    setZoom(false);
  }

  for (const tile of tiles) {
    tile.addEventListener("click", () => {
      opener = tile;
      show(samples.indexOf(pairs.get(tile.dataset.pair)), tile.dataset.kind);
      dialog.showModal();
      document.body.style.overflow = "hidden";
      close.focus({preventScroll:true});
    });
  }
  for (const button of modes) {
    button.addEventListener("click", () => show(selected, button.dataset.mode));
  }
  dialog.querySelector(".sample-prev").addEventListener("click", () => show(selected - 1));
  dialog.querySelector(".sample-next").addEventListener("click", () => show(selected + 1));
  function toggleZoom() { setZoom(!dialog.classList.contains("zoomed")); }
  zoom.addEventListener("click", toggleZoom);
  image.addEventListener("click", toggleZoom);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", event => {
    if (event.target === frame && dialog.classList.contains("zoomed")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(selected + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    if (opener) opener.focus({preventScroll:true});
  });
})();

// Keep the header buttons and Resources card in sync with site-config.js.
for (const link of document.querySelectorAll('[data-resource]')) {
  const url = window.DREAMLITE_LINKS?.[link.dataset.resource];
  if (!url) continue;
  link.href = url;
  if (/^https?:/.test(url)) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
}
document.querySelector('#copy-citation').addEventListener('click', async () => {
  const text = document.querySelector('#bibtex').textContent;
  const status = document.querySelector('.citation-status');
  try { await navigator.clipboard.writeText(text); status.textContent = 'Citation copied.'; }
  catch { const selection = window.getSelection(); const range = document.createRange(); range.selectNodeContents(document.querySelector('#bibtex')); selection.removeAllRanges(); selection.addRange(range); status.textContent = 'Citation selected. Press Ctrl+C or Command+C to copy.'; }
});

const visitorBadge = document.querySelector(".visitors-badge");
if (location.protocol === "https:" && visitorBadge) {
  visitorBadge.src = visitorBadge.dataset.onlineSrc;
  visitorBadge.hidden = false;
}
