/* Explorar o movimento: todos os movimentos do ombro/cotovelo/antebraço (membros superiores) ou do quadril/joelho
   (membros inferiores), cada um com a amplitude normal de referência (AAOS / Kisner & Colby).
   Cada controle é um par de movimentos opostos (ex.: flexão ↔ extensão): o lado positivo é o primeiro nome.
   Movimentos.monta({host, modo:"braco"|"perna", pose(spec), aoMudar({texto, algum}), camera(az)}) → {zera()}.
   Convenção do modelo (membro direito): x− = lado de fora, z+ = para a frente, y+ = para cima. */
(function(){
  const R=d=>d*Math.PI/180,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const nrm=v=>{const n=Math.hypot(v[0],v[1],v[2])||1;return v.map(x=>x/n)};
  const rot=(v,k,t)=>{const c=Math.cos(t),s=Math.sin(t),x=[k[1]*v[2]-k[2]*v[1],k[2]*v[0]-k[0]*v[2],k[0]*v[1]-k[1]*v[0]],d=dot(k,v);return v.map((q,i)=>q*c+x[i]*s+k[i]*d*(1-c))};
  const perp=(d1,z)=>{const n=[0,0,z],p=dot(n,d1),w=[n[0]-p*d1[0],n[1]-p*d1[1],n[2]-p*d1[2]];return Math.hypot(...w)<.15?null:nrm(w)};
  /* [id, grupo, nome positivo, nome negativo, referência positiva (°), referência negativa (°), nota] */
  const ARM=[
    ["fl","Ombro","Flexão","Extensão",180,60,"Levantar o braço à frente ↔ levá-lo para trás (extensão: 60° na AAOS; alguns livros usam 40–45°)."],
    ["ab","Ombro","Abdução","Adução",180,30,"Levantar o braço de lado ↔ trazê-lo para o corpo (adução: valor aproximado)."],
    ["hz","Ombro","Adução horizontal","Abdução horizontal",135,45,"Com o braço na altura do ombro: cruzar o peito ↔ abrir para trás (adução: valor de referência aproximado)."],
    ["rt","Ombro","Rotação externa","Rotação interna",90,70,"Cotovelo a 90° e braço ao lado: girar o antebraço para fora ↔ para dentro (no exame clínico também se mede com o ombro a 90° de abdução)."],
    ["co","Cotovelo","Flexão","",150,0,"Dobrar o cotovelo."],
    ["pr","Antebraço","Pronação","Supinação",80,80,"Palma para baixo ↔ palma para cima (o modelo começa em supinação, como na posição anatômica)."]];
  const LEG=[
    ["fl","Quadril","Flexão","Extensão",120,30,"Levantar a coxa à frente ↔ levá-la para trás."],
    ["ab","Quadril","Abdução","Adução",45,30,"Abrir a perna de lado ↔ trazê-la para o centro."],
    ["rt","Quadril","Rotação externa","Rotação interna",45,45,"Medida com o joelho a 90°: na rotação externa o pé vai para dentro; na rotação interna, para fora (a coxa gira no sentido contrário ao do pé)."],
    ["jo","Joelho","Flexão","",135,0,"Dobrar o joelho (calcanhar em direção ao glúteo)."]];
  const MUSC={
    braco:{fl:["Flexão do ombro: deltoide anterior, peitoral maior (parte clavicular), coracobraquial e bíceps.","Extensão do ombro: deltoide posterior, latíssimo do dorso, redondo maior e cabeça longa do tríceps."],
      ab:["Abdução: o supraespinal começa (até ~15°) e o deltoide lateral continua; ao longo de todo o movimento o trapézio e o serrátil giram a escápula para cima.","Adução: peitoral maior, latíssimo do dorso e redondo maior."],
      hz:["Adução horizontal: peitoral maior e deltoide anterior.","Abdução horizontal: deltoide posterior, infraespinal e redondo menor."],
      rt:["Rotação externa: infraespinal e redondo menor.","Rotação interna: subescapular, peitoral maior, latíssimo do dorso e redondo maior."],
      co:["Flexão do cotovelo: bíceps, braquial e braquiorradial.",""],
      pr:["Pronação: pronador redondo e pronador quadrado.","Supinação: supinador e bíceps."]},
    perna:{fl:["Flexão do quadril: iliopsoas, reto femoral e sartório.","Extensão do quadril: glúteo máximo e isquiotibiais."],
      ab:["Abdução: glúteo médio, glúteo mínimo e tensor da fáscia lata.","Adução: adutores (longo, curto e magno), pectíneo e grácil."],
      rt:["Rotação externa: glúteo máximo e rotadores profundos do quadril.","Rotação interna: glúteo mínimo, fibras anteriores do glúteo médio e tensor da fáscia lata."],
      jo:["Flexão do joelho: isquiotibiais, com ajuda do grácil, do sartório e da panturrilha (gastrocnêmio); o quadríceps controla a volta.",""]}};
  /* câmera por movimento: movimentos no plano sagital (frente/trás) ficam melhores vistos de lado */
  const AZ={braco:{fl:-70,ab:0,hz:-70,rt:0,co:-70,pr:-70},perna:{fl:-80,ab:0,rt:0,jo:-80}};
  function espec(modo,s){
    if(modo==="braco"){
      let d1=[0,-1,0],elev=0;
      if(s.fl){const f=R(s.fl);d1=[0,-Math.cos(f),Math.sin(f)];elev=Math.max(0,s.fl)}
      else if(s.ab>0){const a=R(s.ab);d1=[-Math.sin(a),-Math.cos(a),0];elev=s.ab}
      else if(s.ab<0){const t=R(-s.ab);d1=nrm([Math.sin(t),-Math.cos(t),.6*Math.sin(t)])}
      else if(s.hz){const h=R(s.hz);d1=[-Math.cos(h),0,Math.sin(h)];elev=90}
      const c=R(s.co),n=perp(d1,1)||[0,1,0];
      let d2=nrm(d1.map((x,i)=>x*Math.cos(c)+n[i]*Math.sin(c)));
      if(s.rt)d2=rot(d2,d1,R(s.rt));
      return {omoplata:{sobe:Math.max(0,elev-30)/3},braco:{d1,d2,giro1:s.rt,giro2:s.pr+80}};
    }
    const h=R(s.fl),a=R(s.ab),d1=nrm([-Math.sin(a),-Math.cos(h)*Math.cos(a),Math.sin(h)*Math.cos(a)]),k=R(s.jo),n=perp(d1,-1)||[0,-1,0];
    let d2=nrm(d1.map((x,i)=>x*Math.cos(k)+n[i]*Math.sin(k)));
    if(s.rt)d2=rot(d2,d1,R(s.rt));
    return {perna:{d1,d2,giro1:s.rt,giro2:0}};
  }
  function monta(o){
    const L=o.modo==="perna"?LEG:ARM,S={},I={pr:-80};L.forEach(r=>S[r[0]]=I[r[0]]||0);const ativo=id=>S[id]!==(I[id]||0);
    const EXCL=o.modo==="braco"?["fl","ab","hz"]:[];
    let grupo="";
    o.host.innerHTML=L.map(r=>{
      const [id,g,pos,neg,mp,mn,nota]=r;
      const cab=g!==grupo?`<h4 class="mvG">${g}</h4>`:"";grupo=g;
      return `${cab}<label class="mvR" data-id="${id}"><span class="mvN"><b>${pos}${neg?" ↔ "+neg:""}</b><output id="mv_${id}_o">0°</output></span>
      <input type="range" id="mv_${id}" min="${-mn}" max="${mp}" value="0" step="1" aria-label="${pos}${neg?" / "+neg:""}">
      <small>Amplitude normal: ${pos.toLowerCase()} até ${mp}°${neg?` · ${neg.toLowerCase()} até ${mn}°`:""}. ${nota}</small></label>`}).join("");
    const el=id=>o.host.querySelector("#mv_"+id);
    const nome=(r,v)=>v>0?r[2]:v<0?r[3]:"";
    function pinta(){
      L.forEach(r=>{const v=S[r[0]],ref=v>0?r[4]:r[5],pc=v&&ref?Math.round(Math.abs(v)/ref*100):0;
        el(r[0]).value=v;el(r[0]).parentNode.querySelector("output").textContent=v?`${nome(r,v)} ${Math.abs(v)}° · ${pc}% do normal`:"0°"});
    }
    let ultAz=null;
    function aplica(id){
      const az=AZ[o.modo][id];if(o.camera&&az!==ultAz){ultAz=az;o.camera(az)}
      if(EXCL.includes(id)&&S[id])EXCL.forEach(q=>{if(q!==id)S[q]=0});
      if((id==="rt")&&S.rt&&!(S.co||S.jo)){const q=o.modo==="perna"?"jo":"co";S[q]=90}
      pinta();
      const t=[];L.forEach(r=>{const v=S[r[0]];if(ativo(r[0])&&Math.abs(v)>=3){const m=MUSC[o.modo][r[0]][v>0?0:1];if(m)t.push(m)}});
      const algum=L.some(r=>ativo(r[0]));
      o.pose(espec(o.modo,S));
      o.aoMudar({texto:t.join(" "),algum});
    }
    L.forEach(r=>el(r[0]).addEventListener("input",e=>{S[r[0]]=+e.target.value;aplica(r[0])}));
    return {zera(){L.forEach(r=>S[r[0]]=I[r[0]]||0);ultAz=null;pinta()}};
  }
  window.Movimentos={monta};
})();
