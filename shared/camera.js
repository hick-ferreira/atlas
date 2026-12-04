/* Praticar com a câmera: o modelo 3D copia o seu braço/perna ao vivo (espelho) e o medidor mostra quanto falta para a
   posição do alongamento; ao chegar perto, conta o tempo de manutenção.
   Tudo roda no navegador (MediaPipe Pose Landmarker): o vídeo não é gravado nem enviado a lugar nenhum.
   Camera.monta({host, stage, camera(az), modo:"braco"|"perna", alvo(), pose(spec), progresso(), restaura(), aoParar()}) → {parar(), suporta(spec)}.
   Coordenadas: mundo do MediaPipe (x → esquerda da pessoa, y ↓, z ← para longe da câmera) vira o mundo do modelo (x+ esquerda, y+ cima, z+ frente). */
(function(){
  const BASE=(()=>{try{return new URL("mp",document.currentScript.src).href}catch(e){return null}})();
  const MP="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  const MODELO="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";
  const DEG=180/Math.PI,nrm=v=>{const n=Math.hypot(v[0],v[1],v[2])||1;return v.map(x=>x/n)},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  /* filtro One Euro: tira o tremor quando parado e quase não atrasa quando você se move */
  class Euro{constructor(mc=1.1,beta=1.5){this.mc=mc;this.beta=beta;this.x=null;this.dx=0;this.t=0}
    al(fc,dt){const r=2*Math.PI*fc*dt;return r/(r+1)}
    f(v,t){if(this.x===null){this.x=v;this.t=t;return v}const dt=Math.max(1e-3,(t-this.t)/1000);this.t=t;
      const d=(v-this.x)/dt;this.dx+=this.al(1,dt)*(d-this.dx);const fc=this.mc+this.beta*Math.abs(this.dx);this.x+=this.al(fc,dt)*(v-this.x);return this.x}}
  const MODELO_LITE="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
  const toque=matchMedia("(pointer:coarse)").matches,CK="atlas:cam:cpu2";
  /* "usar CPU" fica guardado só por 3 dias (uma queda momentânea não condena o aparelho para sempre) */
  const lembra=()=>{try{return Date.now()-(+localStorage.getItem(CK)||0)<3*864e5}catch(e){return false}},guarda=()=>{try{localStorage.setItem(CK,String(Date.now()))}catch(e){}};
  let pl=null,plModo="";
  /* GPU + modelo completo no computador; no tablet/celular começa com o modelo leve. Se o reconhecimento falhar, cai para CPU + leve. */
  /* Fontes, em ordem: cópia local (shared/mp, não depende de rede externa) e depois o CDN. Cada etapa tem prazo, para nunca ficar
     "Carregando…" para sempre: se a GPU travar, cai para CPU; se uma fonte falhar, tenta a outra. */
  const FONTES=[BASE&&{n:"local",lib:BASE,full:BASE+"/pose_landmarker_full.task",lite:BASE+"/pose_landmarker_lite.task"},
    {n:"cdn",lib:MP,full:MODELO,lite:MODELO_LITE}].filter(Boolean);
  const limite=(p,ms,msg)=>{let t;return Promise.race([p,new Promise((_,rj)=>{t=setTimeout(()=>rj(new Error(msg+" demorou demais")),ms)})]).finally(()=>clearTimeout(t))};
  let fonteUsada="";const cacheM={};
  async function carrega(forcaCpu,aviso){
    const modo=(forcaCpu||lembra())?"cpu":"gpu";forcaCpu=modo==="cpu";
    if(pl&&plModo===modo)return pl;
    if(pl){try{pl.close()}catch(e){}pl=null}
    let erro;
    for(const f of FONTES){
      try{
        aviso&&aviso("Carregando o reconhecimento de movimento ("+(f.n==="local"?"neste site":"rede")+")…");
        const {FilesetResolver,PoseLandmarker}=await limite(import(f.lib+"/vision_bundle.mjs"),20000,"A biblioteca");
        const fs=await limite(FilesetResolver.forVisionTasks(f.lib+"/wasm"),20000,"A biblioteca");
        /* baixa o modelo à parte (sem prazo curto: depende da internet) e só então mede o prazo de iniciar o motor */
        const baixa=async u=>{if(cacheM[u])return cacheM[u];aviso&&aviso("Baixando o modelo de reconhecimento (só na primeira vez)…");
          const r=await limite(fetch(u),120000,"O download do modelo");if(!r.ok)throw new Error("modelo não encontrado ("+r.status+")");
          return cacheM[u]=new Uint8Array(await limite(r.arrayBuffer(),120000,"O download do modelo"))};
        const mk=async(d,m)=>{const buf=await baixa(m);aviso&&aviso("Iniciando o reconhecimento ("+d+")…");
          return limite(PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetBuffer:buf,delegate:d},runningMode:"VIDEO",numPoses:1}),d==="GPU"?20000:40000,"Iniciar o motor "+d)};
        const cpuM=f.lite;
        fonteUsada=f.n;
        if(forcaCpu){pl=await mk("CPU",cpuM);plModo="cpu";return pl}
        try{pl=await mk("GPU",toque?f.lite:f.full);plModo="gpu"}catch(e){pl=await mk("CPU",cpuM);plModo="cpu";guarda()}
        return pl;
      }catch(e){erro=e;pl=null}
    }
    throw erro;
  }
  /* Spec do modelo a partir dos pontos 3D (w) do lado escolhido ("d" direito, "e" esquerdo, espelhado para o membro direito do modelo). */
  function especDe(w,modo,lado,alvo,pitch){
    const cp=Math.cos(pitch||0),sp_=Math.sin(pitch||0),rx=v=>[v[0],v[1]*cp+v[2]*sp_,-v[1]*sp_+v[2]*cp];
    const bruto=i=>rx([w[i].x,-w[i].y,-w[i].z]);
    /* giro do corpo (yaw): o eixo esquerda-direita do corpo vira o eixo x do modelo, então de frente, de lado ou de 3/4 dá o mesmo resultado */
    const E=[bruto(11),bruto(23)],D=[bruto(12),bruto(24)],Lx=E[0][0]+E[1][0]-D[0][0]-D[1][0],Lz=E[0][2]+E[1][2]-D[0][2]-D[1][2];
    const yaw=Math.max(-1.45,Math.min(1.45,Math.atan2(Lz,Lx))),cy=Math.cos(yaw),sy=Math.sin(yaw),ry=v=>[v[0]*cy+v[2]*sy,v[1],-v[0]*sy+v[2]*cy];
    const sx=lado==="d"?1:-1,ids=modo==="perna"?(lado==="d"?[24,26,28]:[23,25,27]):(lado==="d"?[12,14,16]:[11,13,15]);
    const m=i=>{const p=ry(bruto(i));return [sx*p[0],p[1],p[2]]},a=m(ids[0]),b=m(ids[1]),c=m(ids[2]);
    const d1=nrm(sub(b,a)),d2=nrm(sub(c,b));
    const pm=(i,j)=>{const p=ry(bruto(i)),q=ry(bruto(j));return [(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2]},t=sub(pm(11,12),pm(23,24));
    const tronco={lateral:sx*Math.atan2(t[0],t[1])*DEG,frente:Math.atan2(t[2],t[1])*DEG};
    const sp={tronco};
    if(modo==="perna")sp.perna={d1,d2};
    else{sp.braco={d1,d2};sp.omoplata={sobe:Math.max(0,Math.acos(Math.max(-1,Math.min(1,-d1[1])))*DEG-30)/3}}
    if(alvo&&alvo.espelho)sp.espelho=true;
    return {sp,yaw:yaw*DEG,movimento:Math.hypot(d1[0],d1[1]+1,d1[2])+Math.hypot(d2[0],d2[1]+1,d2[2])};
  }
  const mistura=(a,b,k)=>typeof a==="number"?a+(b-a)*k:Array.isArray(a)?a.map((x,i)=>x+(b[i]-x)*k):Object.fromEntries(Object.keys(b).map(q=>[q,a&&a[q]!==undefined?mistura(a[q],b[q],k):b[q]]));
  function monta(o){
    const css=document.createElement("style");
    css.textContent=`.cam-bt{min-height:48px;border-radius:12px;font-weight:700;background:var(--surface2,#1d2a38);color:var(--ink);border:1.5px solid var(--line);padding:0 16px;cursor:pointer;width:100%}
.cam-aviso{display:grid;gap:8px;padding:12px;border-radius:12px;background:var(--surface2,#1d2a38);border:1px solid var(--line);font-size:.9rem}
.cam-aviso p{margin:0}.cam-aviso div{display:flex;gap:8px;flex-wrap:wrap}
.cam-aviso button{min-height:44px;border-radius:10px;padding:0 14px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);font-weight:700;cursor:pointer}
.cam-aviso button.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.cam-box{position:absolute;right:10px;bottom:92px;z-index:6;width:132px;border-radius:12px;overflow:hidden;border:2px solid var(--line);background:#000;box-shadow:0 6px 24px rgba(0,0,0,.45)}
.cam-box video,.cam-box canvas{display:block;width:100%;transform:scaleX(-1)}.cam-box canvas{position:absolute;inset:0;height:100%}
.cam-info{margin:0;font-size:.72rem;opacity:.65;font-variant-numeric:tabular-nums}
.cam-st{margin:0;font-weight:700;font-size:.95rem;min-height:1.4em}
.cam-tempo{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.cam-tempo i{display:block;height:100%;width:0;background:var(--ok,#4cd07d);transition:width .25s}`;
    document.head.appendChild(css);
    const area=document.createElement("div");area.style.cssText="display:grid;gap:8px";o.host.appendChild(area);
    const bt=document.createElement("button");bt.type="button";bt.className="cam-bt";bt.textContent="📷 Praticar com a câmera (o modelo copia você)";area.appendChild(bt);
    const st=document.createElement("p");st.className="cam-st";st.setAttribute("aria-live","polite");st.hidden=true;area.appendChild(st);
    const inf=document.createElement("p");inf.className="cam-info";inf.hidden=true;area.appendChild(inf);
    const tm=document.createElement("div");tm.className="cam-tempo";tm.hidden=true;tm.innerHTML="<i></i>";area.appendChild(tm);
    let aquece=0,lento=0,fN=0,fT=0,ativo=false,stream=null,video=null,box=null,cv=null,raf=0,ultT=-1,ultA=0,suave=null,seg=0,fora=0,ultS=0,lado="d",okSeg=0;
    const alvoSeg=30;
    bt.addEventListener("click",()=>{
      if(ativo){parar();return}
      bt.hidden=true;
      const av=document.createElement("div");av.className="cam-aviso";
      av.innerHTML=`<p><b>Antes de ligar:</b> a câmera é usada só neste aparelho. O vídeo <b>não é gravado nem enviado</b>. Fique em pé, de frente, com o corpo todo visível, a uns 2 metros, com boa luz.</p><div><button class="pri" type="button">Ligar a câmera</button><button type="button">Agora não</button></div>`;
      area.appendChild(av);
      const [sim,nao]=av.querySelectorAll("button");
      nao.onclick=()=>{av.remove();bt.hidden=false};
      sim.onclick=()=>{av.remove();inicia()};
    });
    async function inicia(){
      st.hidden=false;st.textContent="Carregando o reconhecimento de movimento (só na primeira vez)…";
      try{
        try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false})}
        catch(e){throw Object.assign(new Error(e&&e.message||String(e)),{cam:true,name:e&&e.name})}
        await carrega(false,m=>{st.textContent=m});
      }catch(e){
        st.textContent=e&&e.cam?(e.name==="NotAllowedError"?"A câmera foi bloqueada. Libere nas permissões do navegador para usar.":e.name==="NotFoundError"?"Não encontrei uma câmera neste aparelho.":"Não consegui abrir a câmera ("+e.message+")."):"Não consegui carregar o reconhecimento de movimento ("+(e&&e.message||e)+"). Verifique a internet e toque de novo em “Praticar com a câmera”.";
        if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
        bt.hidden=false;return;
      }
      video=document.createElement("video");video.setAttribute("playsinline","");video.setAttribute("autoplay","");video.playsInline=true;video.muted=true;video.srcObject=stream;
      box=document.createElement("div");box.className="cam-box";cv=document.createElement("canvas");cv.width=160;cv.height=120;box.append(video,cv);
      (o.stage.querySelector(".v3-stage")||o.stage).appendChild(box);
      await video.play().catch(()=>{});
      reinic=false;semImg=0;falhas=0;semPessoa=0;zeraFiltros();fN=0;fT=0;aquece=0;ativo=true;suave=null;seg=0;okSeg=0;fora=0;ultS=performance.now();o.camera&&o.camera(180);o.leve&&o.leve(true);
      bt.hidden=false;bt.textContent="⏹ Parar a câmera";tm.hidden=false;
      st.textContent="Procurando você… afaste-se até aparecer o corpo todo.";
      loop();
    }
    /* alongamentos com o braço/perna para a frente ou para trás são vistos melhor de lado */
    const perfil=a=>{const l=a.braco||a.perna;return !!l&&Math.abs(l.d1?l.d1[2]:0)>.35};
    const USADOS=[11,12,13,14,15,16,23,24,25,26,27,28];
    let semImg=0,falhas=0,semPessoa=0,reinic=false;
    async function reinicia(){if(reinic||plModo==='cpu')return;reinic=true;lento=0;st.textContent='Trocando para o modo compatível com o seu aparelho…';try{await carrega(true,m=>{st.textContent=m});guarda()}catch(e){st.textContent='Este aparelho não conseguiu rodar o reconhecimento de movimento ('+(e&&e.message||e)+').'}}
    let euro=null,ultimo=null,calib=[],pitch=0,pronto=false,pS=null;
    const zeraFiltros=()=>{euro={};ultimo={};USADOS.forEach(i=>{euro[i]=[new Euro(),new Euro(),new Euro()]});calib=[];pitch=0;pronto=false;pS=null};
    function loop(){
      if(!ativo)return;raf=requestAnimationFrame(loop);
      if(!video||video.readyState<2||video.currentTime===ultT)return;ultT=video.currentTime;
      const agora=performance.now();let r;
      if(!video.videoWidth){if(!semImg)semImg=agora;if(agora-semImg>3500)st.textContent="A câmera abriu mas não enviou imagem. Feche outros apps que usam a câmera e tente de novo.";return}
      semImg=0;
      try{r=pl.detectForVideo(video,agora);falhas=0}catch(e){if(++falhas>=3)reinicia("falhou");return}
      fN++;if(!fT)fT=agora;if(agora-fT>2000){inf.hidden=false;inf.textContent="motor "+plModo.toUpperCase()+" · "+(fonteUsada==="local"?"local":"rede")+" · "+Math.round(fN*1000/(agora-fT))+" quadros/s · vídeo "+video.videoWidth+"×"+video.videoHeight;const fps=fN*1000/(agora-fT);if(++aquece>2&&plModo==="gpu"&&fps<4){if(++lento>=3)reinicia("lento")}else lento=0;fN=0;fT=agora}
      const g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);
      const w0=r.worldLandmarks&&r.worldLandmarks[0],n=r.landmarks&&r.landmarks[0];
      if(!w0||!n){if(!semPessoa)semPessoa=agora;
        if(plModo!=="cpu"&&agora-semPessoa>4000)reinicia("sem detecção");
        st.textContent="Não vejo você. Fique de frente e com o corpo inteiro na imagem."+(reinic?" (modo compatível ativado)":"");return}
      semPessoa=0;
      /* pontos filtrados; os pouco visíveis (mão atrás das costas, braço cruzado) mantêm o último valor bom */
      const w=[],vis={};let soma=0;
      USADOS.forEach(i=>{const v=n[i].visibility??1;vis[i]=v;soma+=v;
        if(v>=.25){const f=euro[i];ultimo[i]={x:f[0].f(w0[i].x,agora),y:f[1].f(w0[i].y,agora),z:f[2].f(w0[i].z,agora)}}
        w[i]=ultimo[i]||w0[i]});
      g.lineWidth=3;
      [[11,13],[13,15],[12,14],[14,16],[11,12],[23,24],[11,23],[12,24],[23,25],[25,27],[24,26],[26,28]].forEach(([a,b])=>{
        g.strokeStyle=Math.min(vis[a]??1,vis[b]??1)>=.25?"#4cd07d":"#ff6b6b";g.beginPath();g.moveTo(n[a].x*160,n[a].y*120);g.lineTo(n[b].x*160,n[b].y*120);g.stroke()});
      if(agora-ultA<(plModo==="cpu"||toque?110:66))return;ultA=agora;
      const alvo=o.alvo();if(!alvo)return;
      const perna=o.modo==="perna",ids={d:perna?[24,26,28]:[12,14,16],e:perna?[23,25,27]:[11,13,15]};
      const visL=l=>Math.min(...ids[l].map(i=>vis[i]));
      if(soma/USADOS.length<.45){st.textContent="Pouca visibilidade: melhore a luz, afaste-se um pouco e mostre o corpo inteiro.";return}
      /* calibração: com você em pé e reto, descobre a inclinação da câmera e passa a tratar isso como "reto" */
      if(!pronto){
        const tr=[(w[11].x+w[12].x)/2-(w[23].x+w[24].x)/2,-((w[11].y+w[12].y)/2-(w[23].y+w[24].y)/2),-((w[11].z+w[12].z)/2-(w[23].z+w[24].z)/2)];
        calib.push(Math.atan2(tr[2],tr[1]));
        st.textContent=`Calibrando… fique em pé, reto, com os braços ao lado do corpo (${Math.round(Math.min(100,calib.length/8*100))}%)`+(perfil(alvo)?" Depois, vire de lado para a câmera.":"");
        if(calib.length>=8){calib.sort((a,b)=>a-b);pitch=calib[Math.floor(calib.length/2)];pronto=true;ultS=agora}
        return;
      }
      const A=especDe(w,o.modo,"d",alvo,pitch),B=especDe(w,o.modo,"e",alvo,pitch);
      if(visL("d")<.25&&visL("e")<.25){st.textContent="Mostre o "+(perna?"corpo todo, até os pés":"tronco e os braços")+" para a câmera.";return}
      lado=visL("e")<.25?"d":visL("d")<.25?"e":(B.movimento>A.movimento+.2?"e":A.movimento>B.movimento+.2?"d":lado);
      const alvoSp=lado==="d"?A.sp:B.sp;
      suave=alvoSp;o.pose(suave);
      const p0=o.progresso();if(p0==null)return;
      pS=pS==null?p0:pS*.6+p0*.4;const p=pS;
      const dt=(agora-ultS)/1000;ultS=agora;
      if(p>=85){fora=0;seg=Math.min(alvoSeg,seg+dt)}else if(p<70){fora+=dt;if(fora>1.5)seg=0}
      tm.firstChild.style.width=Math.round(seg/alvoSeg*100)+"%";
      const dica=perfil(alvo)&&Math.abs((lado==="d"?A:B).yaw)<30&&p<85?"Vire de lado para a câmera: assim eu vejo o braço indo para frente ou para trás. ":"";
      st.textContent=dica+(seg>=alvoSeg?"Muito bem! Alongamento concluído. Troque de lado e repita.":p>=85?`Mantenha a posição: ${Math.floor(seg)} de ${alvoSeg} s · respire devagar`:p>=50?`Quase lá (${Math.round(p)}%). Continue devagar, sem dor.`:`Siga os passos do alongamento (${Math.round(p)}%).`);
    }
    function parar(sem){
      if(!ativo&&!stream){return}
      ativo=false;cancelAnimationFrame(raf);
      if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
      box&&box.remove();box=video=cv=null;
      bt.textContent="📷 Praticar com a câmera (o modelo copia você)";bt.hidden=false;st.hidden=true;tm.hidden=true;inf.hidden=true;
      o.leve&&o.leve(false);if(!sem&&o.restaura)o.restaura();o.aoParar&&o.aoParar();
    }
    return {parar,suporta:sp=>!!sp&&!sp.postura&&!sp.perna2&&!sp.braco2,mostra(v){area.hidden=!v;if(!v)parar(true)},ativo:()=>ativo,_especDe:especDe};
  }
  window.Camera={monta,_especDe:especDe};
})();
