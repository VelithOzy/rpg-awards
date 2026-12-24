import { ARCO, CARTA_REGIDA, FEIXES, GIRO, LINHA } from './sombrasRegidas';

/**
 * GLSL do céu. Convenção: `s` é a posição em alturas de janela, y para baixo; `m` é o menor lado nessa unidade.
 * O que está em `#ifdef REGIDO` só existe na segunda cópia de cada programa, usada enquanto alguém rege o céu:
 * no resto do tempo o código nem está na placa. O mesmo vale para as PEÇAS: cada hora compila só as que mostra.
 */

/** O que nem toda hora tem. Um programa sem a peça dá o mesmo ponto que o completo quando ela está apagada. */
export const PECAS = { LUA: 1, SOL: 2, RAIOS: 4, FEIXES: 8, NEVOEIRO: 16, VIA: 32, ECLIPSE: 64 } as const;
export const TODAS_AS_PECAS = 127;
export const comPecas = (fonte: string, quais: number) =>
  fonte.replace('#version 300 es', `#version 300 es${Object.entries(PECAS).map(([nome, bit]) => (quais & bit ? `\n#define ${nome}` : '')).join('')}`);

export const BASE = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uRuido;
uniform vec2 uTela;      // px CSS
uniform float uTempo;    // s, acelera com a energia
uniform float uHoriz;    // altura do horizonte
uniform vec2 uCam;       // câmera, em alturas de mundo, a partir do centro

float r(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return textureLod(uRuido,(i+f+.5)/256.,0.).r; }
const mat2 G = mat2(.80,.60,-.60,.80);
float fbm(vec2 p,int n){ float v=0.,a=.5,t=0.; for(int i=0;i<n;i++){ v+=a*r(p); t+=a; p=G*p*2.03+17.3; a*=.5; } return v/t; }

float serraLonge(float x){ x+=uCam.x*.07; float n=1.-abs(2.*r(vec2(x*2.3+3.2,8.5))-1.), m=1.-abs(2.*r(vec2(x*6.1+1.7,21.5))-1.);
  return .012+.082*n*n+.034*m*m*(.35+n)+.010*r(vec2(x*19.,33.5))+.004*r(vec2(x*61.,37.5)); }
float pinheiros(float x,float cel,float semente){ float c=x/cel, i=floor(c), f=fract(c)*2.-1.;
  float h=r(vec2(i*1.37+.5,semente)), alt=mix(.22,1.,h*h); float f2=max(0.,1.-abs(f)*mix(1.,1.7,h));
  return alt*(pow(f2,.85)+.15*abs(fract(f2*5.)-.5)*step(.02,f2)); }
float encosta(float x){ x+=uCam.x*.18; float n=r(vec2(x*1.5+9.1,44.5)); return -.062+.115*n+.016*r(vec2(x*5.,57.5)); }
float serraPerto(float x){ float e=encosta(x); x+=uCam.x*.18; float mata=smoothstep(.22,.62,r(vec2(x*3.1+4.,71.5)));
  return e+mix(.10,1.,mata)*.050*max(pinheiros(x,.0152,3.5),.8*pinheiros(x+.006,.0107,6.5)); }
`;

/** Triângulo que cobre a tela. */
export const VS_TELA = /* glsl */ `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;

/**
 * Campo de baixa resolução, em dados e não em cor: R nuvem, G luz na nuvem, B pigmento, A via láctea.
 * Colorir só na composição evita faixas e deixa a troca de hora de graça.
 */
export const FS_CAMPO = BASE + /* glsl */ `
uniform vec2 uRes; uniform float uZoom,uCobertura,uVia; uniform vec2 uLuz;
out vec4 o;
${GIRO}float nuvem(vec2 p){ vec2 w=vec2(fbm(p*.9+uTempo*.012,3),fbm(p*.9+9.3,3)); return fbm(p+1.5*w,6); }
void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes.y; float a=uRes.x/uRes.y;
  vec2 c=vec2(a*.5,.5), q=(s-c)/uZoom;
  // Nuvens num teto em perspectiva: largas em cima, riscos finos no horizonte.
  float h=max(uHoriz-s.y,0.), d=1./(h+.26);
  vec2 pn=vec2(q.x*d*1.7,d*2.9)+uCam*vec2(.16,-.10)+vec2(uTempo*.02,40.);
  float n=nuvem(pn), lim=1.-uCobertura;
  float dens=smoothstep(lim-.015,lim+.15,n);
  vec2 l=normalize(uLuz-s+vec2(0.,1e-4));
  float n2=nuvem(pn+vec2(l.x,-l.y*.8)*.20);
  float luz=clamp(.46+(n-n2)*4.2,0.,1.);
  // Pigmento: aguada com veios.
  vec2 pp=q*2.1+uCam*.05+5.; vec2 w=vec2(fbm(pp+uTempo*.008,4),fbm(pp+7.7-uTempo*.006,4));
  float veio=1.-abs(2.*fbm(pp*1.2+w*3.2,6)-1.);
  float pig=smoothstep(.62,1.,veio)*smoothstep(.40,.60,w.x)*.8+.35*smoothstep(.46,.66,w.y);
  float via=0.;
#ifdef VIA
  if(uVia>.004){
    vec2 qv=q;
#ifdef REGIDO
    qv=(desvirar(s)-c)/uZoom;
#endif
    vec2 v=mat2(.829,-.559,.559,.829)*(qv-vec2(-.02,-.10)+uCam*.04);
    float larg=.13+.05*r(vec2(v.x*2.,4.)); float f=v.y/larg+(.5-fbm(v*3.+3.,3))*.9;
    float miolo=exp(-f*f*1.1);
    float po=fbm(v*vec2(5.,9.)+20.,5);
    float fenda=smoothstep(.44,.64,fbm(v*vec2(3.4,7.5)+31.,5))*exp(-pow(f-.12,2.)*3.2);
    via=miolo*(.35+.95*po)*(1.-.86*fenda)*(.72+.5*r(vec2(v.x*1.7,9.)));
  }
#endif
  o=vec4(dens*smoothstep(0.,.05,h+.01),luz,pig,clamp(via,0.,1.));
}`;

export const FS_CEU = BASE + /* glsl */ `
uniform sampler2D uCampo,uSignos;
uniform vec2 uRes; uniform float uDpr,uMenor,uEnergia,uVeu,uGiro;
uniform vec3 uZenite,uAlto,uBaixo,uHorizonte,uPigA,uPigB,uNuvemLuz,uNuvemSombra,uTraco,uMetal,uSerraLonge,uSerraPerto,uNeblina,uSolCor,uLuaCor,uViaCor,uVeuCor;
uniform float uPig,uNuvens,uHachura,uPapel,uCarta,uNevoeiro,uViaF;
uniform vec3 uSol;   // x,y,raio
uniform vec4 uSolF;  // brilho, disco, raios, feixes
uniform vec3 uLua; uniform vec4 uLuaF; // brilho, fase, halo, luar
uniform vec2 uLuaLado; // para onde aponta o lado aceso
uniform vec4 uEcl;   // quanto escurece, coroa, dx e dy do disco que cobre (em raios)
uniform float uAnel; // anel de diamante
uniform float uEclipse;
uniform vec2 uPolo;  // centro da carta celeste
uniform vec4 uParte; // quanto da textura do campo está em uso, e até onde se pode ler
out vec4 o;

${LINHA}
float aro(float d,float rr,float esp){ float aa=1./uTela.y/uDpr; return smoothstep(esp+aa,esp,abs(d-rr)); }

// Círculos de astrolábio: dois limbos graduados e um eclíptica fora de centro.
float carta(vec2 s){
  vec2 p=s-uPolo; float d=length(p)/uMenor; float fino=.55/uTela.y/uMenor; float v=0.;
  float an=atan(p.y,p.x)/6.2831853+uGiro;
  v+=aro(d,.62,fino)+aro(d,.640,fino)*.8+aro(d,.712,fino)+aro(d,.720,fino)*.7;
  float b=step(.62,d)*step(d,.640);
  // Faixa do zodíaco: doze casas, um signo no meio de cada.
  if(d>.640&&d<.712){ float cz=an*12., k=floor(cz); v+=smoothstep(1.4*12./(6.2831853*d*uMenor*uTela.y),0.,min(fract(cz),1.-fract(cz)))*.8;
    vec2 u=vec2((fract(cz)-.5)*6.2831853*d/12.,-(d-.676))/.062+.5;
    if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float i=mod(k,12.); v+=textureLod(uSignos,(u+vec2(mod(i,4.),floor(i/4.)))/vec2(4.,3.),0.).a*1.25; } }
  float g=an*360., m=an*72.; float px=1./(6.2831853*d*uMenor*uTela.y);
  v+=b*smoothstep(1.2*px*360.,.2*px*360.,abs(fract(g)-.5))*step(.631,d)*.55;
  v+=b*smoothstep(1.4*px*72.,.4*px*72.,abs(fract(m)-.5));
  v+=aro(d,.98,fino)*.8;
  float g2=(an-uGiro*1.6)*72.; v+=step(.98,d)*step(d,1.0)*smoothstep(1.4*px*72.,.4*px*72.,abs(fract(g2)-.5))*.7;
  vec2 e=p/uMenor-.20*vec2(cos(uGiro*9.+.6),sin(uGiro*9.+.6)); float de=length(e);
  v+=aro(de,.40,fino)*.55*step(.35,fract(atan(e.y,e.x)*90./6.2831853));
  // Meridianos, só do limbo para fora.
  float me=an*12.; v+=smoothstep(1.*px*12.,.2*px*12.,abs(fract(me)-.5))*smoothstep(.72,.74,d)*.4;
  return v;
}

${CARTA_REGIDA}${FEIXES}
#ifdef LUA
vec4 lua(vec2 s){
  vec2 p=(s-uLua.xy)/uLua.z; float d=length(p), aa=1.5/(uTela.y*uDpr*uLua.z);
  float disco=smoothstep(1.+aa,1.-aa,d); if(disco<=0.) return vec4(0.);
  // As manchas ficam presas ao disco; o que gira com a fase é a luz.
  vec2 face=mat2(.92,.39,-.39,.92)*p, n=vec2(dot(p,uLuaLado),dot(p,vec2(-uLuaLado.y,uLuaLado.x))); float z=sqrt(max(0.,1.-dot(n,n)));
  // Terminador: a fase vai de 0 (nova) a 1 (cheia).
  float corte=sqrt(max(0.,1.-n.y*n.y))*(1.-2.*uLuaF.y);
  float claro=smoothstep(-.10,.16,n.x-corte);
  float mar=smoothstep(.46,.66,fbm(face*1.55+vec2(4.2,8.8),4)); float grao=fbm(face*7.+3.,3);
  float tom=(1.-.42*mar)*(.86+.28*grao)*(.72+.28*z);
  float meri=n.x/max(.05,sqrt(max(0.,1.-n.y*n.y)));
  float sombra=1.-claro;
  float h=linha(asin(clamp(meri,-1.,1.))*9.5,.18+.42*sombra*(.6+.4*mar)+.22*mar*claro);
  vec3 c=uLuaCor*tom*mix(.055,1.,claro);
  c=mix(uZenite*1.6+uAlto*.5+c*.35,c,claro); c=mix(c,c*mix(1.9,.62,claro),h*mix(.7,.75,claro));
  c+=uLuaCor*.35*smoothstep(.9,1.,d)*claro;
  return vec4(c,disco);
}
#endif

#ifdef SOL
vec3 sol(vec2 s,vec3 c,vec2 dir,float d){
  float rr=d/uSol.z, aa=1.4/(uTela.y*uDpr*uSol.z);
#ifdef RAIOS
  if(uSolF.z>.01 && rr<3.2){
    // Raios do Arcano XIX: retos e ondulados, alternados.
    float gir=uGiro*2.; float an=atan(dir.y,dir.x)/6.2831853+gir; float N=16.; float k=floor(an*N); float par=mod(k,2.);
    float f=(fract(an*N)-.5)/N*6.2831853;
    f+=par*.075*sin((rr-1.)*7.-uTempo*.5)*smoothstep(1.,1.5,rr);
    float fim=mix(2.55,2.2,par)+.05*sin(uTempo*.7+k); float t=(rr-1.16)/(fim-1.16);
    float w=mix(.17,.15,par)*(1.-t)*step(0.,t); float dd=abs(f)*rr;
    float raio=smoothstep(w+aa,w-aa,dd)*step(t,1.)*step(0.,t);
    float borda=raio*smoothstep(w-.035-aa,w-.035+aa,dd);
    float meio=raio*step(f,0.)*.45;
    c=mix(c,uSolCor*1.02,raio*.9*uSolF.z); c=mix(c,uMetal,max(borda*.8,meio*.5)*uSolF.z);
  }
#endif
  float disco=smoothstep(1.+aa,1.-aa,rr)*uSolF.y;
  vec3 cd=mix(uSolCor*1.25+.12,uSolCor,smoothstep(.2,1.,rr));
  c=mix(c,cd,disco);
  float g=aro(rr*uSol.z,.93*uSol.z,.45/uTela.y)+aro(rr*uSol.z,uSol.z,.8/uTela.y)+.55*linha(rr*7.,.16)*step(rr,.9)*smoothstep(.15,.9,rr);
  return mix(c,uMetal,min(1.,g)*uSolF.z*.7*step(rr,1.03));
}
#endif

#ifdef ECLIPSE
// Coroa: véu macio, plumas longas e o traço fino das gravuras de eclipse.
vec3 coroa(vec2 dir,float d,out float cobre){
  float R=uSol.z, rr=d/R; vec2 disc=uEcl.zw; float aa=1.4/(uTela.y*uDpr*R);
  float dl=length(dir*rr-disc);
  cobre=smoothstep(1.025+aa,1.025-aa,dl);
  vec3 c=vec3(0.); float x=max(0.,rr-1.); 
  if(uEcl.y>.003){
    vec2 e=mat2(.94,.34,-.34,.94)*dir;
    float sopro=1.+.07*sin(uTempo*1.7)+uEnergia*.1*sin(uTempo*4.3);
    float lobo=.55+1.5*pow(abs(e.x),2.2)+1.1*smoothstep(.45,.95,r(e*2.1+vec2(uTempo*.05,3.)));
    float L=lobo*sopro*mix(.35,1.,uEcl.y);
    float fil=fbm(e*7.+vec2(x*.35-uTempo*.05,x*.2),4), fil2=r(e*26.+vec2(uTempo*.12,x*.5));
    float corpo=pow(max(0.,1.-x/(L*1.5)),2.6);
    float pluma=corpo*(.2+1.35*smoothstep(.32,.72,fil)*(.55+.45*fil2));
    float interno=exp(-x*7.5);
    float an=atan(e.y,e.x)/6.2831853; float N=150.; float k=floor(an*N);
    float comp=L*(.35+1.1*r(vec2(k*1.7+.5,12.5))); float larg=.20*(1.-x/comp);
    float aan=N/(6.2831853*max(rr,.2)*R*uTela.y*uDpr);
    float risco=smoothstep(larg+aan,larg-aan*.2,abs(fract(an*N)-.5))*step(x,comp)*step(.03,x);
    vec3 ouro=mix(vec3(1.,.96,.88),vec3(1.,.66,.30),smoothstep(.0,1.7,x));
    c+=ouro*(interno*1.2+pluma*.58+risco*.42*corpo)*uEcl.y;
    c+=vec3(1.,.52,.22)*exp(-x*1.5)*.13*uEcl.y;
    // Protuberâncias na borda.
    float prot=smoothstep(.62,.9,r(e*5.5+2.))*exp(-x*26.)*step(1.,rr);
    c+=vec3(1.,.16,.10)*prot*1.7*uEcl.y;
  }
  return c;
}
#endif

void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr, s=px/uTela.y;
  vec4 f=texture(uCampo,min(gl_FragCoord.xy/uRes*uParte.xy,uParte.zw)); vec2 sv=s;
#ifdef REGIDO
  sv=desvirar(s);
  if(uRastro>.004) f.a=arrastar(f.a,s);
#endif
  float w=r(s*1.6+uCam*.06+2.)+.5*r(s*4.1+uCam*.06+uTempo*.01);
  float t=s.y/uHoriz+(w-.75)*.05;
  vec3 c=mix(uZenite,uAlto,smoothstep(0.,.5,t));
  c=mix(c,uBaixo,smoothstep(.50,.93,t));
  c=mix(c,uHorizonte,pow(smoothstep(.70,1.,t),1.8));

  // A cor viva desce: no alto e no meio, onde se lê, tudo fica mais fundo.
  float baixo=mix(smoothstep(.2,.95,t),1.,uPapel);
  float pigF=f.b*uPig; c=mix(c,mix(uPigA,uPigB,smoothstep(.45,1.05,w)),pigF*mix(.62,1.,baixo)*smoothstep(1.05,.5,t));
#ifdef REGIDO
  c=mix(c,vec3(.0016,.003,.007)+uZenite*mix(.22,.012,uPapel)+c*mix(.10,.02,uPapel),uSombra);
#endif
#ifdef VIA
  float via=uViaF;
#ifdef REGIDO
  via*=1.-.45*uSombra;
#endif
  if(uViaF>.004){
    c+=uViaCor*pow(f.a,2.4)*via*.34+uPigA*f.a*via*.30+vec3(.05,.03,.03)*pow(f.a,3.)*via;
    // Poeira de estrelas: um ponto por célula, sorteado pela densidade.
    vec2 g=(sv+uCam*.04)*uTela.y/2.6, gi=floor(g); vec4 h=textureLod(uRuido,(gi+.5)/256.,0.);
    float viva=step(1.-f.a*f.a*.20,h.r); vec2 gp=fract(g)-.5-(h.gb-.5)*.5; c+=mix(uViaCor,vec3(1.),.6)*viva*h.a*h.a*exp(-dot(gp,gp)*11.)*uViaF*.95
#ifdef REGIDO
      *(1.-.85*uRastro)
#endif
    ;
  }
#endif

#ifdef REGIDO
  { vec2 k=cartaRegida(s); float some=smoothstep(1.02,.8,t);
    c=mix(c,uMetal*(1.+.35*uAstro*(1.-uPapel)),min(1.,k.x)*mix(uCarta*.42*some,.80,uAstro));
    c=mix(c+uLuz*k.y,mix(c,uSolCor*1.1,min(.9,k.y)),uPapel); }
#else
  if(uCarta>.004) c=mix(c,uMetal,min(1.,carta(s))*uCarta*.42*smoothstep(1.02,.8,t));
#endif

  vec2 vs=s-uSol.xy; float ds=length(vs); vec2 dir=vs/max(ds,1e-4);
  float achat=length(vs*vec2(.62,1.5));
  c+=uSolCor*uSolF.x*(.42*exp(-ds/uMenor*5.)+.5*exp(-achat*7.5));
#ifdef FEIXES
  if(uSolF.w>.004){
    float an=atan(dir.x,-dir.y); vec2 u=vec2(an*5.5,uTempo*.05);
    float raio=smoothstep(.42,.8,r(u+3.)*.62+r(vec2(an*17.,uTempo*.08+8.))*.38);
    raio*=smoothstep(.02,.3,ds)*exp(-ds*2.3)*smoothstep(-.25,.1,-dir.y);
    // Cada feixe leva o seu traço a buril.
    float bur=linha(an*110./3.14159+.35*r(vec2(an*30.,ds*6.)),.5*sqrt(raio)); 
    c=mix(c,mix(uSolCor,uBaixo,.35),raio*uSolF.w*.55); c+=uSolCor*bur*raio*uSolF.w*.42;
  }
#endif
#ifdef LUA
  { float dl=length(s-uLua.xy)/uMenor; vec3 antesDoHalo=c; c+=((uPigA*.75+uLuaCor*.10)*uLuaF.x*exp(-dl*4.6)+uLuaCor*uLuaF.x*.20*exp(-dl*14.))*uLuaF.w;
#ifdef REGIDO
    c=mix(c,antesDoHalo,.55*uSombra);
#endif
  }
  if(uLuaF.z>.02){ float dl=length(s-uLua.xy)/uMenor; float an=exp(-pow((dl-.225)/.0035,2.))+.30*exp(-pow((dl-.240)/.016,2.))*step(.225,dl); c+=mix(uLuaCor,uPigA,.55)*an*uLuaF.z*uLuaF.x*uLuaF.w*.16; }
  if(uLuaF.x>.01){ vec4 l=lua(s); c=mix(c,l.rgb,l.a*min(1.,uLuaF.x*1.4)); }
#endif
#ifdef SOL
  if(uSolF.y>.01) c=sol(s,c,dir,ds);
#endif

  // Nuvens passam na frente dos astros, mais ralas ali para não apagar a luz.
  float junto=exp(-ds/uMenor*6.)*uSolF.x*(1.-uPapel);
  float perto=0., aceso=0.;
#ifdef SOL
  perto+=exp(-ds/uMenor*7.)*uSolF.y; aceso+=smoothstep(3.,1.,ds/uSol.z)*uSolF.y;
#endif
#ifdef LUA
  { float dl=length(s-uLua.xy); perto+=exp(-dl/uMenor*7.)*uLuaF.x; aceso+=smoothstep(1.04,1.,dl/uLua.z)*step(.01,uLuaF.x); }
#endif
  float nd=f.r*uNuvens*(1.-.85*min(1.,perto*1.4));
  float cl=f.g*f.g*(3.-2.*f.g); vec3 cn=mix(uNuvemSombra*mix(.8,1.,baixo),mix(uNuvemSombra*1.5,uNuvemLuz,mix(.18,1.,baixo)),cl);
  cn=mix(cn,uHorizonte,smoothstep(.7,1.,t)*.35); cn=mix(cn,uSolCor,min(.8,junto*1.6));
  c=mix(c,cn,nd);
  // Penumbra onde o texto mora: o meio do céu noturno fica no tom de --fundo.
  float leitura=mix(mix(.52,1.,smoothstep(.52,.98,t)),1.,uPapel); vec3 antes=c; c*=leitura;
  c=mix(c,antes,clamp(aceso,0.,1.)*(1.-nd));

  // Hachura: linhas que seguem a aguada e engrossam com o tom.
  // O próprio tom entra na fase, então o traço contorna o volume em vez de riscar por cima.
  float volume=f.r*uNuvens*(.055+.045*f.g)+f.b*.05+f.a*uViaF*.05;
  float hy=(s.y+.11*w+volume)*uTela.y/5., tomNoite=clamp(f.b*uPig*1.3+f.a*uViaF*.6+nd*(cl-.15)*.95-.10,0.,1.), tomDia=clamp(nd*(1.-cl)*1.3-.05,0.,1.);
  float tom=mix(tomNoite,tomDia,uPapel)*(.55+.9*r(px*vec2(.011,.045)));
#ifdef REGIDO
  tom*=1.-.6*uSombra;
#endif
  float hac=linha(hy,min(.72,tom*.8));
  float cruz=linha((s.x*.75+s.y*1.1+.09*w-volume)*uTela.y/5.6,max(0.,tom-.42)*.8);
  c=mix(c,mix(max(c,uTraco*.9),min(c,uTraco),uPapel),max(hac,cruz*.7)*uHachura*mix(mix(.42,1.,baixo),1.,uPapel));

  // Escuro do eclipse, com o crepúsculo que aparece em volta de todo o horizonte.
#ifdef ECLIPSE
  float esc=uEcl.x;
  c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.45,.62,1.),esc*uPapel*.8);
  c*=mix(1.,mix(.085,.022,uPapel),esc); c+=vec3(.004,.007,.02)*esc;
  float faixa=exp(-pow((s.y-uHoriz+.045)/.075,2.)); c+=vec3(1.,.40,.15)*faixa*esc*.30;
  if(uEclipse>.001){
    float cobre; vec3 k=coroa(dir,ds,cobre); float rr=ds/uSol.z;
    float ua=1.4/(uTela.y*uDpr*uSol.z), dm=length(dir*rr-uEcl.zw), fora=1.-smoothstep(1.02,1.,rr);
    // A luz não escurece com o céu: arde até sumir, com os anéis do buril.
    float dentro=smoothstep(1.+ua,1.-ua,rr)*uEclipse; vec3 ls=mix(vec3(1.,.93,.74),uSolCor*vec3(1.,.86,.62),smoothstep(.1,1.,rr));
    ls=mix(ls,ls*vec3(.93,.70,.42),linha(rr*max(8.,uSol.z*uTela.y/9.5),.10+.30*rr*rr)*smoothstep(.1,.5,rr)*.8); c=mix(c,ls,dentro);
    float nua=1.-smoothstep(.72,.98,uEclipse*(1.-length(uEcl.zw)/2.2)); // quanto do disco ainda brilha
    c+=vec3(1.,.62,.26)*exp(-max(0.,rr-1.)*3.2)*.42*uEclipse*fora*nua*(1.-uEcl.y);
    // O círculo da lua se aproximando, só no contorno, como num diagrama.
    c+=mix(uTraco,uMetal,.5)*smoothstep(1.6,.4,abs(dm-1.025)*uTela.y*uSol.z)*fora*uEclipse*(1.-smoothstep(0.,.35,uEcl.y))*.32;
    c+=k*fora;
    vec3 disco=min(uZenite*.25,vec3(.004,.006,.014))+.003;
    vec2 dl=dir*rr-uEcl.zw; float zl=sqrt(max(0.,1.-dot(dl,dl)));
    disco+=uTraco*linha(asin(clamp(dl.x/max(.05,sqrt(max(0.,1.-dl.y*dl.y))),-1.,1.))*9.5,.2)*.035*(1.-zl*.6);
    c=mix(c,disco,cobre*smoothstep(1.03,.99,rr)*uEclipse); 
    c=mix(c,disco,cobre*uEcl.y);
    // Anel de diamante no último ponto de luz.
    if(uAnel>.004){ vec2 pd=dir*rr-normalize(-uEcl.zw+1e-4)*1.0; float dd=length(pd);
      float br=.05/(dd*dd+.012)*.35+exp(-abs(pd.y)*26.-abs(pd.x)*1.7)+exp(-abs(pd.x)*26.-abs(pd.y)*1.7)*.7; c+=mix(uSolCor,vec3(1.),.6)*br*uAnel; }
  }
#else
  const float esc=0.;
#endif

#ifdef REGIDO
  vec4 feixe=vec4(0.);
  if(uFeixes>.003){ feixe=raios(s); c=raiar(c,feixe,uFeixes*(1.-.55*nd)); }
#endif

  // Serras.
  // Contada do meio da tela: o vão entre os montes, onde o sol nasce e se põe, fica sempre no centro.
  float x=s.x-uTela.x/uTela.y*.5+.8, aa=1./(uTela.y*uDpr);
  if(s.y>uHoriz-.16){
    float claroH=dot(c,vec3(.3));
    float yl=uHoriz-serraLonge(x), yp=uHoriz-serraPerto(x);
    float ml=smoothstep(yl-aa,yl+aa,s.y), mp=smoothstep(yp-aa,yp+aa,s.y);
    float prof=clamp((s.y-yl)/.09,0.,1.);
    vec3 cl=mix(uSerraLonge,mix(uSerraLonge,uNeblina,.4),prof*.8*(1.-esc));
    float hl=linha((x*.55+s.y*1.5+.02*r(s*vec2(30.,14.)))*uTela.y/5.,.18+.35*(1.-prof));
    cl=mix(cl,mix(cl*1.45,cl*.72,uPapel),hl*.4*(1.-prof*.6));
    float ye=uHoriz-encosta(x), pe=clamp((s.y-ye+.03)/.12,0.,1.); vec3 cp=mix(uSerraPerto*1.35,uSerraPerto*.75,pe);
    float hp=linha((-x*.45+s.y*1.7+.06*r(vec2(x*7.,4.))+.02*r(s*vec2(22.,10.)))*uTela.y/5.5,.42*(1.-pe));
    cp=mix(cp,mix(cp*1.7,cp*.8,uPapel),hp*.45);
    float apaga=mix(1.,mix(.14,.03,uPapel),esc), breu=mix(1.,mix(.25,.02,uPapel),esc);
#ifdef REGIDO
    apaga*=1.-uSombra*mix(.93,.99,uPapel); breu*=1.-uSombra*mix(.90,.99,uPapel);
#endif
    c=mix(c,cl*apaga,ml);
    // Bruma no vale, entre as duas.
    float vale=smoothstep(yl,uHoriz+.03,s.y)*ml; c=mix(c,uNeblina*apaga,vale*(.18+.4*uNevoeiro)*(.6+.6*r(vec2(x*3.+uTempo*.03,s.y*14.))));
    c=mix(c,cp*breu,mp);
#ifdef REGIDO
    // Com a fonte no céu, os raios também passam pela frente da serra.
    if(uFeixes>.003) c=mix(c,raiar(c,feixe,uFeixes*.30*(1.-fonteAtras())),ml);
#endif
  }
#ifdef NEVOEIRO
  if(uNevoeiro>.3){
    float alt=smoothstep(uHoriz-.42,uHoriz+.02,s.y); vec2 pf=vec2(s.x*1.5+uCam.x*.2+uTempo*.035,s.y*5.5);
    float nv=fbm(pf+vec2(0.,r(vec2(s.x*2.-uTempo*.02,3.))),4), nv2=r(vec2(s.x*1.1-uTempo*.05,s.y*9.+20.));
    alt*=smoothstep(uHoriz+.105,uHoriz+.0,s.y);
    float fb=nv*.74+nv2*.26+alt*.08, fg=alt*smoothstep(.43,.66,fb)*smoothstep(.3,1.,uNevoeiro)*mix(1.,.2,esc);
    vec3 cf=uNeblina*mix(.16,.52,smoothstep(.4,.72,fb)); 
    cf=mix(cf,cf*1.45,linha((s.y+.10*fb+.03*r(vec2(s.x*3.,2.)))*uTela.y/5.,.45*smoothstep(.45,.7,fb)));
#ifdef REGIDO
    fg*=1.-uSombra;
#endif
    c=mix(c,cf,fg*.66);
  }
#endif

  float cobertura=uVeu*.92;
#ifdef ECLIPSE
  cobertura*=mix(1.,.25,smoothstep(0.,1.,uEcl.y)*exp(-max(0.,ds/uSol.z-1.)*.6));
#endif
  c=mix(c,uVeuCor*mix(1.,.3,esc),cobertura);

  c=max(c,0.); c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.92)*.6);
  o=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),1.);
}`;

/**
 * Do fundo guardado para a tela: mistura dois instantes dele e põe o que tem de ser do tamanho da tela,
 * o grão de papel e o pontilhado contra faixas.
 */
export const FS_COPIA = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uDe,uPara,uRuido;
uniform vec4 uParteDe,uPartePara; // quanto de cada textura está em uso, e até onde se pode ler
uniform vec2 uRes; uniform float uMistura,uDpr,uSemente,uPapel;
out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; vec3 c=textureLod(uDe,min(uv*uParteDe.xy,uParteDe.zw),0.).rgb;
  if(uMistura>0.) c=mix(c,textureLod(uPara,min(uv*uPartePara.xy,uPartePara.zw),0.).rgb,uMistura);
  float gr=textureLod(uRuido,gl_FragCoord.xy/uDpr/256.,0.).g-.5; c+=gr*mix(.012,.022,uPapel);
  float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSemente,vec2(.06711056,.00583715)))); c+=(ig-.5)/255.;
  o=vec4(c,1.);
}`;

/** Uma instância por estrela, quatro vértices. */
const SEMEADA = /* glsl */ `
layout(location=0) in vec4 aPos;   // x,y no ladrilho, profundidade cíclica, camada (0 longe, 1 perto)
layout(location=1) in vec4 aJeito; // tamanho px, temperatura, fase, tipo (0 ponto, 1 cruz, 2 oito raios)
uniform sampler2D uCampo;
uniform float uDpr,uLadrilho,uViagem,uSalto,uBrilho,uEnergia,uGiroEstrelas,uNuvens,uUltimaLuz,uRelogio;
uniform vec2 uCamPx,uDeriva; uniform vec4 uParte; uniform vec3 uTom; uniform vec3 uLua; uniform float uLuaF; uniform vec3 uSol; uniform float uCoroa;
#ifdef REGIDO
uniform vec2 uVolta,uPoloCeu;
#endif
vec3 corDaEstrela(){ float T=aJeito.y;
  vec3 cor=T<.45?mix(vec3(.66,.78,1.),vec3(.95,.97,1.),T/.45):T<.8?mix(vec3(1.,.96,.86),vec3(1.,.83,.55),(T-.45)/.35):mix(vec3(1.,.72,.45),vec3(1.,.5,.42),(T-.8)/.2);
  return mix(cor,uTom,.3); }
/** Onde a estrela está agora, em px a partir do centro. */
vec2 lugar(float z,float esc){
  float k=mix(.10,.55,aPos.w);
  float cg=cos(uGiroEstrelas), sg=sin(uGiroEstrelas); mat2 R=mat2(cg,sg,-sg,cg);
  vec2 des=(uCamPx*k+uDeriva*(.15+aPos.w))*R; // transposta: desfaz o giro
#ifdef REGIDO
  // Girar em torno do polo é girar em torno do centro e deslocar: o deslocamento entra no ladrilho, que assim nunca acaba.
  mat2 V=mat2(uVolta.x,uVolta.y,-uVolta.y,uVolta.x); vec2 pc=uPoloCeu*uTela.y-uTela*.5;
  des-=((pc-V*pc)*V)*R/esc; R=V*R;
#endif
  vec2 p=R*((fract(aPos.xy-des/uLadrilho)-.5)*uLadrilho*esc);
  return p+uEnergia*uEnergia*5.*vec2(sin(uRelogio*1.3+aJeito.z*40.),cos(uRelogio*1.1+aJeito.z*57.));
}
/** O que as nuvens, a lua e o sol deixam passar. */
float passa(vec2 p,vec2 s){
  float luz=1.; vec2 uv=vec2(p.x/uTela.x+.5,.5-p.y/uTela.y);
  if(abs(uv.x-.5)<.5&&abs(uv.y-.5)<.5){ vec4 f=textureLod(uCampo,min(uv*uParte.xy,uParte.zw),0.); luz*=1.-.92*f.r*uNuvens; }
  luz*=mix(1.,smoothstep(1.,1.12,length(s-uLua.xy)/uLua.z),step(.02,uLuaF));
  return luz*mix(1.,smoothstep(1.,1.9,length(s-uSol.xy)/uSol.z),uCoroa);
}`;

/** Uma instância por estrela, quatro vértices. */
export const VS_ESTRELA = BASE + SEMEADA + /* glsl */ `
out vec2 vUv; flat out vec3 vCor; flat out vec3 vJeito; flat out float vPx;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float z=fract(aPos.z+uViagem*mix(.35,1.,aPos.w)), esc=exp2(z*1.2);
  vec2 p=lugar(z,esc);
  vec2 s=(p+uTela*.5)/uTela.y;
  float some=smoothstep(0.,.14,z)*smoothstep(1.,.86,z);
  // Cintilação: três ondas sem período comum, mais nervosa perto do horizonte.
  float v=uRelogio*(1.+2.2*uEnergia), fa=aJeito.z*6.2831853;
  float cin=sin(v*(1.1+fa*.31)+fa)*.5+sin(v*(2.7+fa*.23)+fa*3.)*.3+sin(v*6.1+fa*7.)*.2;
  float amp=mix(.24,.5,clamp(s.y/uHoriz,0.,1.))*(.7+uEnergia);
  float luz=(1.+cin*amp)*some*uBrilho*1.35;
  luz*=smoothstep(uHoriz-.09,uHoriz-.34,s.y);
  luz*=passa(p,s);
  float tam=aJeito.x*mix(.85,1.25,z)*(1.+.25*cin*amp);
  tam=max(tam,1.8/uDpr);
  vec2 dir=p/max(length(p),1.);
  vec2 of=q*tam; of+=dir*dot(q,dir)*uSalto*(length(p)*.42+18.)*mix(.35,1.1,aPos.w)*(.6+z);
  vec2 pos=(p+of)/uTela*2.; gl_Position=luz<.012?vec4(2.,2.,2.,1.):vec4(pos.x,-pos.y,0.,1.);
  vUv=q; vCor=corDaEstrela()*luz; vJeito=vec3(aJeito.w,uSalto,cin); vPx=1./(tam*uDpr);
}`;

export const FS_ESTRELA = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; flat in vec3 vCor; flat in vec3 vJeito; flat in float vPx; out vec4 o;
float ponta(vec2 p,float L,float w){ p=abs(p); float t=1.-p.x/L; return t<=0.?0.:smoothstep(w*t*t+vPx,w*t*t-vPx*.4,p.y)*(.35+.65*t); }
void main(){
  float d=length(vUv), a;
  if(vJeito.x<.5) a=exp(-d*d*5.5)*smoothstep(1.,.7,d);
  else {
    float cr=max(ponta(vUv,1.,.075),ponta(vUv.yx,1.,.075));
    a=cr+exp(-d*d*60.)+exp(-d*9.)*.5*smoothstep(1.,.5,d);
    if(vJeito.x>1.5){ vec2 g=mat2(.7071,.7071,-.7071,.7071)*vUv; a=max(a,.8*max(ponta(g,.5,.05),ponta(g.yx,.5,.05)));
      a+=.45*smoothstep(vPx*1.6,0.,abs(d-.27)); }
  }
  float traco=exp(-d*d*4.)*smoothstep(1.,.5,d);
  a=mix(a,traco,clamp(vJeito.y*3.,0.,1.)*step(.5,vJeito.x));
  o=vec4(vCor*a,0.);
}`;

/** Estrela cadente: um risco com cabeça. */
export const VS_CADENTE = /* glsl */ `#version 300 es
uniform vec2 uTela; uniform vec4 uRisco; uniform float uLargura; out vec2 vUv;
void main(){ vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1); vec2 d=uRisco.zw-uRisco.xy, n=normalize(vec2(-d.y,d.x)+1e-5);
  vec2 p=uRisco.xy+d*(q.x*1.03)+n*q.y*uLargura; vUv=vec2(q.x*1.03,q.y); vec2 c=p/uTela*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); }`;
export const FS_CADENTE = /* glsl */ `#version 300 es
precision highp float; in vec2 vUv; uniform vec3 uCor; uniform float uAlfa,uProporcao; out vec4 o;
void main(){ float t=clamp(vUv.x,0.,1.); float w=mix(.02,.16,t*t); float y=abs(vUv.y);
  float a=smoothstep(w+.08,w*.3,y)*pow(t,2.2)*step(vUv.x,1.); a+=exp(-y*7.)*pow(t,5.)*.35*step(vUv.x,1.);
  vec2 h=vec2((vUv.x-1.)*uProporcao,vUv.y); a+=exp(-dot(h,h)*22.)*1.3; o=vec4(uCor*a*uAlfa,0.); }`;

/** O mesmo programa com o que só a virada usa. */
export const regido = (fonte: string) => fonte.replace('#version 300 es', '#version 300 es\n#define REGIDO');

/** O rastro de cada estrela: uma fita em arco em torno do polo, da cauda à cabeça. */
export const VS_RASTRO = BASE + SEMEADA + /* glsl */ `
uniform float uRastro,uPassos;
out vec3 vFita; flat out vec4 vTinta; // atravessa (px), ao longo (0 cauda, 1 cabeça), arco até a cabeça (px); cor e meia largura
void main(){
  float u=float(gl_VertexID>>1)/uPassos, lado=float(gl_VertexID&1)*2.-1.;
  float z=fract(aPos.z+uViagem*mix(.35,1.,aPos.w)), esc=exp2(z*1.2);
  vec2 polo=uPoloCeu*uTela.y-uTela*.5, v=lugar(z,esc)-polo; float raio=length(v);
  float arco=uRastro*${ARCO}*(.78+.22*aJeito.z), an=atan(v.y,v.x)-arco*(1.-u);
  vec2 dir=vec2(cos(an),sin(an)), p=polo+dir*raio, s=(p+uTela*.5)/uTela.y;
  float forte=clamp((aJeito.x-1.05)/3.,0.,1.), meia=mix(.42,.95,forte);
  float luz=smoothstep(0.,.14,z)*smoothstep(1.,.86,z)*uBrilho*passa(p,s)*mix(.75,2.1,forte)*(.55+.9*aJeito.z*aJeito.z);
  luz*=smoothstep(uHoriz-.02,uHoriz-.26,s.y)*smoothstep(.004,.030,uHoriz-serraLonge(s.x-uTela.x/uTela.y*.5+.8)-s.y)*smoothstep(0.,.12,uRastro)*smoothstep(4.,16.,raio);
  p+=dir*lado*(meia+1.);
  vec2 pos=p/uTela*2.; gl_Position=vec4(pos.x,-pos.y,0.,1.);
  vFita=vec3(lado*(meia+1.),u,raio*arco*(1.-u)); vTinta=vec4(corDaEstrela()*luz,meia);
}`;
export const FS_RASTRO = /* glsl */ `#version 300 es
precision highp float;
uniform float uDpr; in vec3 vFita; flat in vec4 vTinta; out vec4 o;
void main(){
  float px=.6/uDpr, a=smoothstep(vTinta.w+px,vTinta.w-px,abs(vFita.x));
  // A cauda se desfaz em pontos de buril; a cabeça arde.
  float ponto=smoothstep(.5,.2,abs(fract(vFita.z/5.)-.5));
  a*=mix(ponto,1.,smoothstep(.05,.45,vFita.y))*(pow(vFita.y,1.5)*.62+.5*exp((vFita.y-1.)*22.));
  o=vec4(vTinta.rgb*a,0.);
}`;
