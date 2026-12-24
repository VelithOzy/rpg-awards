/** GLSL do que só a virada acende: o astrolábio inteiro, os feixes, e a passada final (ondas, brasa e clarão). */

/** O rastro cheio, em radianos (uns 70 graus). */
export const ARCO = '1.22';

/** Traço a buril: linhas em cada inteiro de `h`, com largura em fração do vão. */
export const LINHA = /* glsl */ `float linha(float h,float larg){ float aa=max(fwidth(h),1e-4); float d=abs(fract(h)-.5); return smoothstep(larg*.5+aa*.5,larg*.5-aa*.5,abs(d-.5))*smoothstep(.0,.06,larg); }`;

/** Desfaz a volta do céu: onde estava, antes de girar em torno do polo, o que agora está em `s`. */
export const GIRO = /* glsl */ `
#ifdef REGIDO
uniform vec2 uVolta,uPoloCeu; // cosseno e seno da volta; o polo
vec2 desvirar(vec2 s){ vec2 p=s-uPoloCeu; return uPoloCeu+vec2(dot(p,uVolta),dot(p,vec2(-uVolta.y,uVolta.x))); }
#endif
`;

/** Lado de cada signo no atlas do astrolábio, em pontos: ali eles chegam perto do dobro do repouso. */
export const SIGNO = 128;

/** Raios do anel do zodíaco com o astrolábio inteiro, na unidade da carta. `anelDoZodiaco`, no contrato, conta com a razão entre eles. */
export const ANEL = { dentro: 0.65, fora: 0.765 };

export const CARTA_REGIDA = /* glsl */ `
#ifdef REGIDO
${GIRO.replace(/#ifdef REGIDO|#endif/g, '')}
uniform float uRastro,uAstro,uSombra,uCartaM;
uniform vec2 uCartaC;
uniform vec4 uCartaG;    // voltas (1 = 360 graus): graus, zodíaco, limbo de fora, eclíptica
uniform float uSigno;    // signo da casa que fica no alto
uniform vec4 uCasas[3];
uniform vec3 uLuz;

/** A via láctea borrada pela mesma exposição que risca as estrelas. */
float arrastar(float via,vec2 s){
  vec2 p=s-uPoloCeu; float soma=via, ruido=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int i=0;i<5;i++){ float an=-uRastro*.62*(float(i)+ruido)/5.; vec2 g=vec2(cos(an),sin(an));
    vec2 q=uPoloCeu+vec2(p.x*g.x-p.y*g.y,p.x*g.y+p.y*g.x); soma+=texture(uCampo,min(vec2(q.x*uTela.y/uTela.x,1.-q.y)*uParte.xy,uParte.zw)).a; }
  return mix(via,soma/6.,min(1.,uRastro*3.));
}
// Máscara em vez de índice: componente com índice variável custa segundos ao compilador do Windows.
float casa(float i){ float k=mod(floor(i+.5),12.); vec4 m=step(abs(vec4(0.,1.,2.,3.)-mod(k,4.)),vec4(.5)); return dot(k<4.?uCasas[0]:k<8.?uCasas[1]:uCasas[2],m); }
/** Curva de nível de v inteiro, com largura em pontos da tela. */
float nivel(float v,float larg){ return smoothstep(larg+.7,larg-.4,abs(fract(v+.5)-.5)/max(fwidth(v),1e-5)); }

/**
 * A mesma carta do repouso com uAstro em 0; em 1, um astrolábio inteiro: a placa com os círculos de altura e
 * azimute da latitude de São Paulo, os trópicos, a aranha com a eclíptica e o zodíaco. Devolve tinta e luz.
 */
vec2 cartaRegida(vec2 s){
  if(uCarta+uAstro<.004) return vec2(0.);
  vec2 p=s-uCartaC; float M=uCartaM, d=length(p)/M, px=1./(uTela.y*M), aa=1./(uTela.y*uDpr), A=uAstro;
  float tela=atan(p.y,p.x)/6.2831853, an=tela-uCartaG.x, az=tela-uCartaG.y, fino=.55*px*(1.+.5*A);
  aa/=mix(1.,M,A);
  #define risco(rr,e) smoothstep((e)+aa,(e),abs(d-(rr)))
  float r0=mix(.640,${ANEL.dentro},A), r1=mix(.712,${ANEL.fora},A), v=0., luz=0.;
  // Quem chega se grava do alto, em sentido horário, um círculo depois do outro.
  float topo=fract(tela+.25), gravar=A*1.6; 
  #define surge(i) smoothstep(0.,.05,gravar-topo-(i))
  v+=risco(.62,fino)+risco(r0,fino)*.8+risco(r1,fino)+risco(r1+.008,fino)*.7;
  // Casas do zodíaco.
  float cz=az*12., f=fract(cz), k=floor(cz)+3., arcoPx=6.2831853*d/px, borda=min(f,1.-f)*arcoPx/12.;
  float viva=casa(k), vizinha=casa(k+(f<.5?-1.:1.));
  if(d>r0&&d<r1){
    v+=smoothstep(1.4,0.,borda)*.8;
    float lado=mix(.062,.094,A); vec2 u=vec2((f-.5)*6.2831853*d/12.,(r0+r1)*.5-d)/lado+.5;
    float sig=0.; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float i=mod(k-3.+uSigno,12.); sig=textureLod(uSignos,(u+vec2(mod(i,4.),floor(i/4.)))/vec2(4.,3.),max(0.,log2(${SIGNO}./(lado/px*uDpr)))).a; v+=sig*1.25; }
    if(viva>.002){
      float meio=1.-abs(2.*(d-r0)/(r1-r0)-1.);
      // Luz macia no fundo, riscada a buril, mais forte no meio da casa.
      float fundo=.13+.34*smoothstep(0.,1.,meio)*(1.-.55*abs(2.*f-1.)), buril=nivel(d/(r1-r0)*9.,.35)*.10;
      luz+=viva*(fundo+buril+sig*1.5);
    }
  }
  float par=max(viva,vizinha), macia=mix((viva+vizinha)*.5,viva,smoothstep(0.,.5,min(f,1.-f)));
  if(par>.002){
    float dentroDoAnel=smoothstep(r0-.030,r0-.004,d)*smoothstep(r1+.034,r1+.004,d);
    luz+=par*smoothstep(1.9,.5,borda)*dentroDoAnel*.95;
    luz+=viva*(risco(r0,fino*1.5)+risco(r1,fino*1.5))*.8;
    luz+=macia*(d>r1?exp(-(d-r1)/.045):exp(-max(0.,r0-d)/.060))*step(.0001,max(d-r1,r0-d))*.30;
  }
  // Graus.
  float g=an*360., m=an*72., gr=360./arcoPx, mr=72./arcoPx, b=step(.62,d)*step(d,r0);
  v+=b*smoothstep(1.2*gr,.2*gr,abs(fract(g)-.5))*step(.631,d)*.55+b*smoothstep(1.4*mr,.4*mr,abs(fract(m)-.5));
  v+=(risco(.98,fino)*.8+step(.98,d)*step(d,1.)*smoothstep(1.4*mr,.4*mr,abs(fract((tela-uCartaG.z)*72.)-.5))*.7)*mix(1.,.55,A);
  float ec=uCartaG.w*6.2831853; vec2 e=p/M-mix(.20,.177,A)*vec2(cos(ec),sin(ec)); float de=length(e), ae=atan(e.y,e.x)/6.2831853;
  float anelE=smoothstep(fino+aa,fino,abs(de-mix(.40,.443,A)));
  v+=anelE*mix(.55*step(.35,fract(ae*90.)),1.,A);
  v+=smoothstep(12./arcoPx,.2*12./arcoPx,abs(fract(an*12.)-.5))*smoothstep(r1+.008,r1+.028,d)*mix(.4,.22,A);
  if(A>.004){
    // Eclíptica graduada: a aranha que gira por cima da placa.
    v+=surge(.30)*(smoothstep(fino+aa,fino,abs(de-.425))*.8+step(.425,de)*step(de,.443)*nivel(ae*72.,.4)*.6);
    if(d<.62){
      float some=mix(.30,1.,smoothstep(.10,.52,d)), rho=d/.4065, q=1.+rho*rho, sd=(1.-rho*rho)/q, cd=2.*rho/q;
      vec2 dir=p/max(d*M,1e-5); const float sf=.3995, cf=.9167; // seno e cosseno de 23.5 graus
      float sh=sf*sd+cf*cd*-dir.y, h=asin(clamp(sh,-1.,1.))*5.7295779, zz=atan(cd*dir.x,sd*cf+cd*dir.y*sf)*3.8197186;
      float acima=smoothstep(-.03,.03,h);
      v+=surge(.10)*some*acima*(nivel(h,.35)*.42+nivel(zz,.25)*.20*smoothstep(8.4,7.,h));
      v+=surge(.05)*(risco(.4065,fino)*.75+risco(.2664,fino)*.75)*some;
      v+=surge(.0)*some*(smoothstep(1.,.2,abs(p.x)*uTela.y)+smoothstep(1.,.2,abs(p.y)*uTela.y))*.30;
      v+=surge(.2)*some*smoothstep(1.6,.6,abs(h)/max(fwidth(h),1e-5))*.55;
      // Ponteiros da aranha: uma estrelinha de quatro pontas para cada astro de navegar.
      float ae2=(ae-uCartaG.w)*9., fe=(fract(ae2)-.5)*6.2831853*de/9., ne=floor(ae2), ro=.33+.075*r(vec2(ne*3.7+.5,91.5));
      vec2 w=abs(vec2(fe,de-ro))/.017; float ponta=smoothstep(1.,.75,sqrt(w.x)+sqrt(w.y)); 
      v+=surge(.35)*(ponta+smoothstep(1.1,.2,abs(fe)*M*uTela.y)*step(ro+.017,de)*step(de,.425)*.5)*mix(.5,1.,some);
    }
  }
  return vec2(v,luz);
}
#endif
`;

export const FEIXES = /* glsl */ `
#ifdef REGIDO
uniform float uFeixes; uniform vec2 uLuzEm;
/** 1 quando a serra esconde a fonte dos raios. */
float fonteAtras(){ return smoothstep(uHoriz-.13,uHoriz-.06,uLuzEm.y); }
/** Pó iluminado em leque: a luz solta, o arranhão do buril, o brilho em volta da fonte, e a distância até ela. */
vec4 raios(vec2 s){
  vec2 v=s-uLuzEm; float d=length(v); vec2 dir=v/max(d,1e-4); float t=uTempo;
  float atras=fonteAtras(); 
  // Ruído lido em círculo: o leque não tem emenda. Três larguras de fresta, cada uma no seu passo.
  float largo=r(dir*1.9+vec2(t*.018,-t*.014)+11.), medio=r(dir*5.3+vec2(-t*.028,t*.022)+41.), fino=r(dir*15.+vec2(t*.05,t*.04)+83.), fio=r(dir*41.+vec2(-t*.07,t*.06)+129.);
  float a=largo*.44+medio*.30+fino*.17+fio*.09;
  float vao=1.;
  if(atras>0.){
    // Onde o raio cruza a crista: serra alta segura a luz, vale deixa passar.
    float xc=uLuzEm.x+dir.x/max(-dir.y,.06)*max(0.,uLuzEm.y-uHoriz+.05);
    vao=mix(1.,.45+.75*smoothstep(.105,.03,serraLonge(xc-uTela.x/uTela.y*.5+.8)),atras);
  }
  // Fachos largos e moles, com lâminas mais finas por dentro que se perdem com a distância.
  float mole=smoothstep(.34,.86,a), lamina=smoothstep(.47,.72,a)*mix(1.,.45+.9*smoothstep(.25,.8,fino*.6+fio*.4),exp(-d*.9));
  float po=.45+1.1*fbm(s*vec2(3.2,4.4)-dir*t*.012+vec2(t*.010,60.),4);
  float longe=exp(-d*1.2)*smoothstep(.0,.20,d);
  float corpo=(mole*.42+lamina*.58)*vao*longe*po, base=exp(-d*3.2)*.30+exp(-d*1.6)*.02;
  // O buril só arranha o miolo dos fachos, com vão irregular e o traço interrompido pela poeira.
  float bur=linha(atan(dir.y,dir.x)*41.0563+2.6*medio+.8*r(vec2(d*7.,3.)),.40*sqrt(lamina))*smoothstep(.10,.32,d)*smoothstep(.55,1.,po);
  return vec4(corpo,bur*corpo,base,d);
}
/** Os raios por cima de c, com força k. */
vec3 raiar(vec3 c,vec4 q,float k){
  // Longe da fonte a luz atravessa mais ar e pega o tom do pigmento da hora.
  vec3 cor=mix(mix(uLuz,uPigB,.6*smoothstep(.25,1.1,q.w)),uSolCor,.35*smoothstep(.9,.0,q.w));
  vec3 noite=c+cor*(q.x*.62+q.z+q.y*.22)*k, dia=mix(c,vec3(1.,.94,.78),min(.85,(q.x*1.25+q.z)*k));
  return mix(noite,mix(dia,uMetal*1.2,q.y*.25*k),uPapel);
}
#endif
`;

/**
 * A passada final: a cena pronta numa textura, entortada pelas ondas, com a foto do céu antigo queimando por
 * cima e o clarão lavando tudo. Só roda quando um desses está em cena.
 */
export const FS_FINAL = /* glsl */ `
uniform sampler2D uCena,uFoto;
uniform vec2 uRes; uniform float uDpr,uSemente,uPapel;
uniform vec3 uLuz,uMetal;
uniform vec4 uOndas[3];  // x, y, raio, força
uniform vec4 uVira;      // x, y, quanto, modo
uniform float uAlcance;  // quanto a queima anda, em alturas de janela
uniform float uClarao; uniform vec2 uLuzEm;
out vec4 o;
${LINHA}
vec3 linear(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 tela(vec3 c){ c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }

/** Em que ponto do caminho (0 a 1) este lugar pega fogo. */
float vez(vec2 s,float a){
  vec2 c=uVira.xy; float m=uVira.w;
  if(m<.5) return length(s-c)/uAlcance;
  if(m<1.5) return s.y<uHoriz?(uHoriz-s.y)/uAlcance:(s.y-uHoriz)*.9/uAlcance;
  if(m<2.5) return s.y/uAlcance;
  // Das bordas para o centro: uma moldura que arredonda conforme fecha.
  vec2 v=abs(s-c)/max(vec2(c.x,c.y),vec2(a,1.)-c), w=v*v; return 1.-min(1.,sqrt(mix(max(w.x,w.y),dot(w,vec2(.5)),.55)));
}

void main(){
  vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr/uTela.y, uv=gl_FragCoord.xy/uRes; float a=uTela.x/uTela.y;
  // Em pé, a lua é pequena perto da onda: com a força da tela deitada, ela viraria um ovo.
  vec2 torto=vec2(0.); float crista=0., rasto=0., dobra=1.05*min(1.,.15+.7*a);
  for(int i=0;i<3;i++){
    vec4 w=uOndas[i]; if(w.w<.002) continue;
    vec2 v=s-w.xy; float d=length(v); vec2 dir=v/max(d,1e-4);
    float larg=.026+.050*min(w.z,1.2), bamba=(fbm(dir*1.7+w.z*.5+float(i)*9.,2)-.5)*.030*min(1.,w.z*2.), x=(d-w.z-bamba)/larg;
    rasto+=x<0.?w.w*exp(x*.55)*.045:0.;
    if(abs(x)>4.) continue;
    torto-=dir*x*exp(-x*x)*larg*dobra*min(1.,w.w);
    // Na crista, um fio só; atrás dele a água ainda treme em três fios que somem, como na gravura.
    float ph=larg*uTela.y, brilha=.45+.75*smoothstep(.3,.75,r(dir*3.1+uTempo*.06+30.)), fio=smoothstep(1.5,.2,abs(x)*ph);
    for(int k=1;k<4;k++){ float n=float(k); fio+=smoothstep(1.,.1,abs(x+n*n*.13+n*.16)*ph)*(.52-.13*n); }
    crista+=w.w*(fio*brilha+.15*exp(-x*x*(x>0.?7.:1.6)));
  }
  vec3 c; vec2 du=torto*vec2(1./a,-1.);
  // A luz se parte um pouco ao dobrar.
  if(dot(torto,torto)>1e-9) c=vec3(texture(uCena,uv+du*.88).r,texture(uCena,uv+du).g,texture(uCena,uv+du*1.12).b);
  else c=texture(uCena,uv).rgb;
  float mexe=0.; vec3 l=linear(c);

  if(uVira.z<1.){
    // Papel queimando: lóbulos largos, mordidas médias e a fibra.
    vec2 q=s+torto; float t=vez(q,a);
    vec2 qt=G*(q+.16*vec2(r(q*3.3+5.),r(q*3.3+25.))+.035*vec2(r(q*11.+45.),r(q*11.+65.))); // torcido, para o ruído não mostrar a grade
    float n=(fbm(qt*2.6+13.,3)-.5)*.62+(fbm(qt*9.+31.,3)-.5)*.27+(r(qt*46.+7.)-.5)*.07+(r(q*vec2(150.,110.)+3.)-.5)*.025;
    // Fechando, quem queima é brasa de lacre, seja qual for a luz da hora; e a moldura quase não se desmancha.
    bool fecha=uVira.w>2.5; vec3 fogo=fecha?vec3(1.,.30,.07):uLuz;
    float folga=fecha?.2:.26/max(uAlcance,.6);
    // Distância até a borda, em alturas de janela: positiva onde a foto ainda está.
    float e=(t+n*folga*2.2-uVira.z*(1.+folga*2.)+folga)*uAlcance;
    float aa=1./(uTela.y*uDpr);
    if(e>0.){
      vec2 gr=vec2(r(q*9.+vec2(4.,60.))-.5,r(q*9.+vec2(64.,9.))-.5);
      vec2 enrola=gr*.030*exp(-e/.030)+torto; vec3 f=linear(texture(uFoto,uv+enrola*vec2(1./a,-1.)).rgb);
      // Tostado, depois carvão; antes do tostado o papel já recebe o calor.
      float tosta=exp(-e/.040), carvao=smoothstep(.013,.002,e+n*.010);
      f=mix(f,f*mix(vec3(.50,.30,.18),vec3(.62,.42,.24),uPapel),tosta*.85); f*=1.-.94*carvao;
      f+=fogo*exp(-e/.11)*.045*(1.-carvao);
      l=mix(l,f,smoothstep(0.,aa*1.5,e));
    } else l+=fogo*exp(e/.022)*.16+fogo*exp(e/.10)*.05;
    // O fio de brasa respira ao longo da borda, e nunca é inteiro.
    float vivo=smoothstep(.22,.72,r(q*13.+vec2(uTempo*.35,-uTempo*.22))*.65+r(q*37.-uTempo*.5)*.35);
    float fio=exp(-abs(e)/.0016), halo=exp(-abs(e)/.0085), fagulha=0.;
    if(e>0.&&e<.09){ // Pontos em brasa que furam a foto antes da borda chegar.
      vec2 gc=qt*uTela.y/7., gi=floor(gc); vec4 h=textureLod(uRuido,(gi+.5)/256.,0.); vec2 gp=fract(gc)-.5-(h.gb-.5)*.6;
      fagulha=step(1.-.42*exp(-e/.022),h.r)*exp(-dot(gp,gp)*mix(60.,18.,h.a))*(.4+.6*sin(uTempo*(3.+5.*h.b)+h.g*40.)*.5+.3);
    }
    vec3 quente=mix(fogo*vec3(1.,.62,.38),vec3(1.,.97,.90),.35+.5*vivo);
    l+=quente*fio*(.35+1.9*vivo)+fogo*vec3(1.,.58,.34)*(halo*(.12+.42*vivo)+fagulha*1.5);
    mexe=1.;
  }
  if(crista+rasto>.001){ l=mix(l+uLuz*(crista*.85+rasto),mix(l*(1.+rasto),uMetal,min(.85,crista*.75)),uPapel); mexe=1.; }
  if(uClarao>.002){
    // Nasce de um ponto e toma a tela: a borda da luz corre mais longe quanto mais forte.
    float d=length((s-uLuzEm)*vec2(.82,1.)), k=uClarao;
    float luz=k*(2.1*exp(-d*d/(.012+.10*k*k))+1.6*exp(-d/(.10+.62*k*k)))+smoothstep(.55,1.5,k)*1.8;
    // Rala, ela tinge; cheia, embranquece.
    vec3 alvo=mix(uLuz*uLuz,mix(uLuz,vec3(1.,.985,.95),clamp(luz*.38-.12,0.,.82)),smoothstep(0.,.9,luz));
    l=mix(l+alvo*luz*.16,alvo,1.-exp(-luz*(luz*.55+.16))); mexe=1.;
  }
  if(mexe>0.){
    l=l/(1.+max(0.,max(l.r,max(l.g,l.b))-1.)*.6); c=tela(l);
    float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSemente,vec2(.06711056,.00583715)))); c+=(ig-.5)/255.;
  }
  o=vec4(c,1.);
}`;
