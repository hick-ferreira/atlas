/* Boneco animado em 2D (pictograma) para explicar alongamentos. Desenhado a partir da mesma pose usada no 3D.
   Boneco.monta(el, spec, {cor}) anima do repouso até a pose (laço). spec: {perna|braco:{d1,d2}, tronco, vista, zona, setas, cam}
   Mundo: x+ = esquerda do homem, y+ = cima, z+ = frente. Vista: frente (sx=x), lado (sx=z), costas (sx=-x). */
(function(){
  const L={coxa:.43,perna:.43,braco:.295,ante:.247};
  const rad=d=>d*Math.PI/180,add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const norm=a=>{const n=Math.hypot(...a)||1;return [a[0]/n,a[1]/n,a[2]/n]};
  const lerp=(a,b,t)=>norm([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
  const DOWN=[0,-1,0];
  function rotTronco(p,t){ // gira em torno da pelve: frente (x), gira (y), lateral (z), ordem YXZ como no 3D
    const f=rad(t.frente||0),g=rad(t.gira||0),l=rad(-(t.lateral||0));
    let [x,y,z]=[p[0],p[1]-.95,p[2]];
    let x1=x*Math.cos(l)-y*Math.sin(l),y1=x*Math.sin(l)+y*Math.cos(l),z1=z;
    let y2=y1*Math.cos(f)-z1*Math.sin(f),z2=y1*Math.sin(f)+z1*Math.cos(f);
    let x3=x1*Math.cos(g)+z2*Math.sin(g),z3=-x1*Math.sin(g)+z2*Math.cos(g);
    return [x3,y2+.95,z3];
  }
  function juntas(par,spec){
    const t=par.tronco,isLeg=!!spec.perna,hipR=[-.09,.95,0],hipL=[.09,.95,0];
    const shR=rotTronco([-.19,1.42,0],t),shL=rotTronco([.19,1.42,0],t),neck=rotTronco([0,1.5,0],t),head=rotTronco([0,1.63,0],t);
    const J={shR,shL,neck,head,hipR,hipL,pelve:[0,.95,0],omb:shR};
    // membro de pose (direito) e o outro neutro
    const o=par.limb;
    if(isLeg){J.kneeR=add(hipR,mul(o.d1,L.coxa));J.ankR=add(J.kneeR,mul(o.d2,L.perna));
      const f=norm(sub(o.d2));J.toeR=add(J.ankR,mul(f,.12));
      J.kneeL=add(hipL,mul(DOWN,L.coxa));J.ankL=add(J.kneeL,mul(DOWN,L.perna));J.toeL=add(J.ankL,[0,0,.12]);
      J.elbR=add(shR,mul(DOWN,L.braco));J.wrR=add(J.elbR,mul(DOWN,L.ante));
    }else{J.elbR=add(shR,mul(o.d1,L.braco));J.wrR=add(J.elbR,mul(o.d2,L.ante));
      J.kneeR=add(hipR,mul(DOWN,L.coxa));J.ankR=add(J.kneeR,mul(DOWN,L.perna));J.toeR=add(J.ankR,[0,0,.12]);
      J.kneeL=add(hipL,mul(DOWN,L.coxa));J.ankL=add(J.kneeL,mul(DOWN,L.perna));J.toeL=add(J.ankL,[0,0,.12]);}
    J.elbL=add(shL,mul(DOWN,L.braco));J.wrL=add(J.elbL,mul(DOWN,L.ante));
    return J;
  }
  function sub(d){ // direção do pé: (0,0,1) sem a componente ao longo da canela
    const dot=d[2];return [-d[0]*dot,-d[1]*dot,1-d[2]*dot];
  }
  /* contorno de uma "cápsula" com raios diferentes nas pontas (membro afilado) */
  function hull(a,b,ra,rb){
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    if(d<1e-4)return `M${a[0]-ra},${-a[1]}a${ra},${ra} 0 1,0 ${2*ra},0a${ra},${ra} 0 1,0 ${-2*ra},0z`;
    const ang=Math.atan2(dy,dx),sn=(ra-rb)/d,al=Math.acos(Math.max(-1,Math.min(1,sn))),
      p=(c,r,t)=>[c[0]+r*Math.cos(ang+t),c[1]+r*Math.sin(ang+t)];
    const A1=p(a,ra,al),B1=p(b,rb,al),B2=p(b,rb,-al),A2=p(a,ra,-al),f=n=>(+n.toFixed(4));
    return `M${f(A1[0])},${f(-A1[1])}L${f(B1[0])},${f(-B1[1])}A${rb},${rb} 0 1,1 ${f(B2[0])},${f(-B2[1])}L${f(A2[0])},${f(-A2[1])}A${ra},${ra} 0 1,1 ${f(A1[0])},${f(-A1[1])}z`;
  }
  function suave(pts){ // curva fechada suave (Catmull-Rom) por pontos 2D (y para cima)
    const n=pts.length,f=v=>(+v.toFixed(4));let d=`M${f(pts[0][0])},${f(-pts[0][1])}`;
    for(let i=0;i<n;i++){const p0=pts[(i-1+n)%n],p1=pts[i],p2=pts[(i+1)%n],p3=pts[(i+2)%n];
      const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];
      d+=`C${f(c1[0])},${f(-c1[1])} ${f(c2[0])},${f(-c2[1])} ${f(p2[0])},${f(-p2[1])}`}
    return d+"z";
  }
  function monta(el,spec,o){
    o=o||{};const cor=o.cor||"#e8553f";
    const vista=spec.vista||(spec.cam&&(spec.cam.az===-90?"lado":spec.cam.az===180?"costas":"frente"))||"frente";
    const isLeg=!!spec.perna,alvo=spec.perna||spec.braco||{};
    const fim={tronco:Object.assign({frente:0,gira:0,lateral:0},spec.tronco||{}),limb:{d1:norm(alvo.d1||DOWN),d2:norm(alvo.d2||alvo.d1||DOWN)}};
    const ini={tronco:{frente:0,gira:0,lateral:0},limb:{d1:DOWN,d2:DOWN}};
    const P=p=>vista==="lado"?[p[2],p[1]]:vista==="costas"?[-p[0],p[1]]:[p[0],p[1]];
    const NS="http://www.w3.org/2000/svg",id="bn"+Math.random().toString(36).slice(2,7);
    const svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","-0.72 -1.86 1.44 1.96");svg.setAttribute("role","img");
    svg.setAttribute("aria-label",o.rotulo||"Figura humana mostrando a posição do alongamento");svg.style.cssText="width:100%;height:auto;display:block;max-height:440px";
    const mk=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e};
    const defs=mk("defs",{});
    const gp=(i,c1,c2)=>{const g=mk("linearGradient",{id:id+i,x1:0,y1:0,x2:1,y2:0},defs);mk("stop",{offset:0,"stop-color":c1},g);mk("stop",{offset:.55,"stop-color":c2},g);mk("stop",{offset:1,"stop-color":c1},g)};
    gp("p","#b98d72","#e9c6ab");gp("l","#7d6554","#a68775");
    const bl=mk("radialGradient",{id:id+"s"},defs);mk("stop",{offset:0,"stop-color":"#000","stop-opacity":.38},bl);mk("stop",{offset:1,"stop-color":"#000","stop-opacity":0},bl);
    const sombra=mk("ellipse",{cx:0,cy:.005,rx:.42,ry:.04,fill:`url(#${id}s)`});
    const parte=(longe)=>({path:mk("path",{fill:`url(#${id}${longe?"l":"p"})`,stroke:longe?"#5c4a3d":"#8d6a53","stroke-width":.006,"stroke-linejoin":"round"})});
    const camadas={};
    const nomes=["kneeLshin","hipL","shL","torso","hipR","shR","head"];
    const P_={};
    const novo=(k,longe)=>P_[k]=parte(longe).path;
    // ordem: membros do lado de longe, tronco, membros do lado de perto, cabeça
    const lado=vista==="lado";
    const pernaL=[novo("tL1",1),novo("tL2",1),novo("fL",1)],bracoL=[novo("aL1",1),novo("aL2",1),novo("hL",1)];
    const torso=novo("torso",0),pescoco=novo("neck",0);
    const pernaR=[novo("tR1",0),novo("tR2",0),novo("fR",0)],bracoR=[novo("aR1",0),novo("aR2",0),novo("hR",0)];
    const cabeca=mk("ellipse",{rx:.078,ry:.098,fill:`url(#${id}p)`,stroke:"#8d6a53","stroke-width":.006});
    const nariz=lado?mk("path",{d:"",fill:`url(#${id}p)`,stroke:"#8d6a53","stroke-width":.006}):null;
    const cabelo=mk("path",{fill:"#3a2e27",opacity:.92});
    const zona=spec.zona||null;let zEl=null,halo=null;
    if(zona){
      if(zona.tipo==="seg")zEl=mk("path",{fill:cor,"fill-opacity":.7,stroke:cor,"stroke-width":.008,"stroke-linejoin":"round"});
      else halo=mk("circle",{r:zona.r||.07,fill:cor,"fill-opacity":.35,stroke:cor,"stroke-width":.012,"stroke-dasharray":".03 .02"});
    }
    const setas=(spec.setas||[]).map(()=>{const g=mk("g",{opacity:0});mk("line",{"stroke-linecap":"round","stroke-width":.024,stroke:"#fff"},g);mk("polygon",{fill:"#fff"},g);return g});
    const g2=(e,a,b)=>{e.setAttribute("x1",a[0]);e.setAttribute("y1",-a[1]);e.setAttribute("x2",b[0]);e.setAttribute("y2",-b[1])};
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
    function sub3(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
    function contornoTronco(par,J){
      const t=par.tronco,R=p=>P(rotTronco(p,t));
      if(lado){ // perfil: peito, cintura, quadril
        const pts=[[0,1.49,.06],[0,1.40,.115],[0,1.30,.125],[0,1.12,.105],[0,.99,.12],[0,.93,.04],[0,.95,-.12],[0,1.12,-.1],[0,1.3,-.12],[0,1.42,-.1],[0,1.49,-.05]];
        return suave(pts.map(R));
      }
      const pts=[[.06,1.5,0],[.19,1.45,0],[.2,1.38,0],[.17,1.27,0],[.135,1.12,0],[.16,.97,0],[.1,.92,0],[-.1,.92,0],[-.16,.97,0],[-.135,1.12,0],[-.17,1.27,0],[-.2,1.38,0],[-.19,1.45,0],[-.06,1.5,0]];
      return suave(pts.map(R));
    }
    function desenha(par,fase){
      const J=juntas(par,spec),q=k=>P(J[k]),RA=(a,b,ra,rb)=>hull(a,b,ra,rb);
      P_.torso.setAttribute("d",contornoTronco(par,J));
      P_.neck.setAttribute("d",RA(q("neck"),q("head"),.034,.03));
      P_.tL1.setAttribute("d",RA(q("hipL"),q("kneeL"),.064,.045));P_.tL2.setAttribute("d",RA(q("kneeL"),q("ankL"),.046,.03));P_.fL.setAttribute("d",RA(q("ankL"),P(J.toeL),.028,.02));
      P_.aL1.setAttribute("d",RA(q("shL"),q("elbL"),.043,.033));P_.aL2.setAttribute("d",RA(q("elbL"),q("wrL"),.033,.022));P_.hL.setAttribute("d",RA(q("wrL"),P(add(J.wrL,[0,-.08,0])),.022,.016));
      P_.tR1.setAttribute("d",RA(q("hipR"),q("kneeR"),.066,.046));P_.tR2.setAttribute("d",RA(q("kneeR"),q("ankR"),.047,.03));P_.fR.setAttribute("d",RA(q("ankR"),P(J.toeR),.029,.02));
      P_.aR1.setAttribute("d",RA(q("shR"),q("elbR"),.044,.034));P_.aR2.setAttribute("d",RA(q("elbR"),q("wrR"),.034,.022));
      const mao=add(J.wrR,mul(norm(sub3(J.wrR,J.elbR)),.085));P_.hR.setAttribute("d",RA(q("wrR"),P(mao),.022,.016));
      const h=q("head");cabeca.setAttribute("cx",h[0]);cabeca.setAttribute("cy",-h[1]-.0);
      const topo=P(add(J.head,[0,.04,0]));
      cabelo.setAttribute("d",lado?`M${h[0]-.08},${-h[1]}A.08,.1 0 0,1 ${h[0]+.02},${-h[1]-.098}A.06,.06 0 0,1 ${h[0]+.0},${-h[1]-.03}z`:`M${h[0]-.078},${-h[1]-.01}A.078,.098 0 0,1 ${h[0]+.078},${-h[1]-.01}Q${h[0]},${-h[1]-.07} ${h[0]-.078},${-h[1]-.01}z`);
      if(nariz)nariz.setAttribute("d",`M${h[0]+.07},${-h[1]-.01}l.025,.03l-.025,.012z`);
      if(zona){
        if(zona.tipo==="seg"){const a=zona.seg==="coxa"?["hipR","kneeR",.066,.046]:zona.seg==="perna"?["kneeR","ankR",.047,.03]:zona.seg==="braco"?["shR","elbR",.044,.034]:["elbR","wrR",.034,.022],t=zona.t||[0,1],A=q(a[0]),B=q(a[1]),
            pa=[A[0]+(B[0]-A[0])*t[0],A[1]+(B[1]-A[1])*t[0]],pb=[A[0]+(B[0]-A[0])*t[1],A[1]+(B[1]-A[1])*t[1]],ra=a[2]+(a[3]-a[2])*t[0]-.004,rb=a[2]+(a[3]-a[2])*t[1]-.004;
          zEl.setAttribute("d",hull(pa,pb,ra,rb));zEl.setAttribute("fill-opacity",.5+.3*Math.abs(Math.sin(fase*5)))}
        else{const p=P(add(J[zona.ancora||"shR"],zona.desloca||[0,0,0]));halo.setAttribute("cx",p[0]);halo.setAttribute("cy",-p[1]);halo.setAttribute("fill-opacity",.22+.2*Math.abs(Math.sin(fase*5)))}
      }
      return J;
    }
    const ANC=J=>({ombro:J.shR,cotovelo:J.elbR,punho:J.wrR,mao:J.wrR,antebraco:mid(J.elbR,J.wrR),braco:mid(J.shR,J.elbR),quadril:J.hipR,joelho:J.kneeR,tornozelo:J.ankR,pe:J.toeR,coxa:mid(J.hipR,J.kneeR),perna:mid(J.kneeR,J.ankR)});
    function mostraSetas(J,a){
      const An=ANC(J);(spec.setas||[]).forEach((s,i)=>{const g=setas[i],de=typeof s.de==="string"?(An[s.de]||J.shR):s.de,d0=add(de,s.desloca||[0,0,0]),d=norm(s.dir),len=(s.comp||.12)*1.15;
        const A=P(d0),B=P(add(d0,mul(d,len))),dx=B[0]-A[0],dy=B[1]-A[1],n=Math.hypot(dx,dy);
        if(n<.02){g.setAttribute("opacity",0);return}
        const ux=dx/n,uy=dy/n,hx=B[0],hy=B[1],w=.036;
        const ln=g.children[0],pl=g.children[1];g2(ln,A,[hx-ux*.03,hy-uy*.03]);
        pl.setAttribute("points",`${hx},${-hy} ${hx-ux*.065-uy*w},${-(hy-uy*.065+ux*w)} ${hx-ux*.065+uy*w},${-(hy-uy*.065-ux*w)}`);g.setAttribute("opacity",a)});
    }
    function par(t){return {tronco:{frente:fim.tronco.frente*t,gira:fim.tronco.gira*t,lateral:fim.tronco.lateral*t},limb:{d1:lerp(ini.limb.d1,fim.limb.d1,t),d2:lerp(ini.limb.d2,fim.limb.d2,t)}}}
    el.innerHTML="";el.classList.add("boneco");el.appendChild(svg);
    const reduz=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let J=desenha(par(1),0);mostraSetas(J,1);
    if(reduz)return;
    let t0=performance.now(),vis=true;
    new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(el);
    const T1=1800,T2=2600,T3=700;
    (function loop(now){
      if(!el.isConnected)return;
      if(vis){
        const ms=(now-t0)%(T1+T2+T3);let k;
        if(ms<T1){const x=ms/T1;k=x*x*(3-2*x)}else if(ms<T1+T2)k=1;else{const x=(ms-T1-T2)/T3;k=1-x*x*(3-2*x)}
        const J=desenha(par(k),now/1000);mostraSetas(J,k>.97?1:0);
      }
      requestAnimationFrame(loop);
    })(t0);
  }
  /* procura <div data-boneco="id"> e monta quando houver pose com zona */
  function scan(root,get,corDe){
    root.querySelectorAll("[data-boneco]:not([data-ok])").forEach(el=>{
      const sp=get(el.dataset.boneco);if(!sp||!sp.zona)return;
      el.dataset.ok="1";monta(el,sp,{cor:corDe?corDe(el.dataset.boneco):undefined,rotulo:el.dataset.rotulo});
      const c=el.nextElementSibling;if(c&&c.classList.contains("boneco-leg"))c.textContent=sp.zona.rotulo||"";
    });
  }
  window.Boneco={monta,scan,tem:sp=>!!(sp&&sp.zona)};
})();
