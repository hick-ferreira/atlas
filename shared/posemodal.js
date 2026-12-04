/* Janela por cima da página para ver um alongamento no modelo 3D, sem sair do lugar na ficha.
   PoseModal.abrir({stage, side, titulo, aoFechar}) leva o palco 3D e o painel de movimento para dentro da janela;
   ao fechar (botão, Esc ou clique fora) eles voltam ao lugar de origem. */
(function(){
  const CSS=`.pm{position:fixed;inset:0;z-index:300;background:rgba(5,10,18,.72);display:grid;place-items:center;padding:12px}
.pm[hidden]{display:none}
.pm-box{position:relative;background:var(--surface,#16202c);color:var(--ink,#fff);border-radius:20px;width:min(1100px,100%);height:min(88vh,780px);display:grid;grid-template-columns:minmax(0,1.4fr) minmax(290px,1fr);overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,.5)}
.pm-stage{position:relative;min-height:0;min-width:0}
.pm-stage .v3-stage,.pm-stage #v3stage{position:absolute!important;inset:0;height:100%!important;min-height:0!important;border:0!important;border-radius:0!important;top:0!important}
.pm-side{overflow:auto;padding:56px 18px 18px;display:grid;gap:12px;align-content:start;border-left:1px solid var(--line,#2a3644);min-width:0}
.pm-side .poseBar{margin:0;border:0;background:none;padding:0}
.pm-x{position:absolute;top:10px;right:10px;z-index:3;min-height:44px;min-width:44px;border-radius:999px;border:1.5px solid var(--line,#2a3644);background:var(--surface2,#1d2a38);color:inherit;font:700 1rem var(--f-body,inherit);padding:0 16px;cursor:pointer}
.pm-t{display:none}
@media (max-width:820px){.pm{padding:0}.pm-box{width:100%;height:100dvh;border-radius:0;grid-template-columns:1fr;grid-template-rows:56px minmax(300px,54%) minmax(0,1fr)}.pm-x{top:6px}.pm-side{border-left:0;border-top:1px solid var(--line,#2a3644);padding:14px}.pm-t{display:flex;align-items:center;padding:0 130px 0 14px;font-size:1rem;line-height:1.2}}
body.pm-aberto{overflow:hidden}`;
  let el,st,sd,tt,volta=null,opener=null,aoFechar=null;
  function monta(){
    if(el)return;
    const s=document.createElement("style");s.textContent=CSS;document.head.appendChild(s);
    el=document.createElement("div");el.className="pm";el.hidden=true;
    el.innerHTML='<div class="pm-box" role="dialog" aria-modal="true" aria-labelledby="pmT"><h2 class="pm-t" id="pmT"></h2><button type="button" class="pm-x">Fechar ✕</button><div class="pm-stage"></div><div class="pm-side"></div></div>';
    document.body.appendChild(el);
    st=el.querySelector(".pm-stage");sd=el.querySelector(".pm-side");tt=el.querySelector(".pm-t");
    el.querySelector(".pm-x").addEventListener("click",fechar);
    el.addEventListener("mousedown",e=>{if(e.target===el)fechar()});
    document.addEventListener("keydown",e=>{
      if(el.hidden)return;
      if(e.key==="Escape"){e.preventDefault();fechar()}
      else if(e.key==="Tab"){const f=[...el.querySelectorAll("button,input,summary,[tabindex]:not([tabindex='-1'])")].filter(x=>x.offsetParent&&!x.disabled);if(!f.length)return;const a=f[0],z=f[f.length-1];
        if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}
    });
  }
  function abrir(o){
    monta();
    opener=document.activeElement;aoFechar=o.aoFechar||null;
    const marca=n=>{const m=document.createComment("pm");n.parentNode.insertBefore(m,n);return m};
    const m1=marca(o.stage),m2=marca(o.side);
    volta=()=>{m1.parentNode.insertBefore(o.stage,m1);m1.remove();m2.parentNode.insertBefore(o.side,m2);m2.remove()};
    tt.textContent=o.titulo||"";el.querySelector(".pm-box").setAttribute("aria-label",o.titulo||"Modelo 3D");el.querySelector(".pm-box").removeAttribute("aria-labelledby");st.appendChild(o.stage);sd.appendChild(o.side);
    if(o.side.tagName==="DETAILS"){o.side.open=true;const c=o.side.querySelector(".poseCtl");if(c&&matchMedia("(max-width:820px)").matches)c.open=false}
    el.hidden=false;document.body.classList.add("pm-aberto");
    el.querySelector(".pm-x").focus();
  }
  function fechar(){
    if(!el||el.hidden)return;
    el.hidden=true;document.body.classList.remove("pm-aberto");
    if(volta){volta();volta=null}
    if(aoFechar){const f=aoFechar;aoFechar=null;f()}
    if(opener&&opener.focus&&document.contains(opener))opener.focus();
  }
  window.PoseModal={abrir,fechar,aberta:()=>!!el&&!el.hidden};
})();
