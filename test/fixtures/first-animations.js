/* Animation poses are pure functions of time. Values are consumed by CorcRenderer. */
(() => {
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 const pulse=(t,a,b,c)=>t<a||t>c?0:t<b?ease((t-a)/(b-a)):1-ease((t-b)/(c-b));
 const wave=(t,period)=>Math.sin(2*Math.PI*t/period);
 const blinkShape=(t,double=false)=>double?Math.max(pulse(t,.08,.18,.33),pulse(t,.42,.50,.64)):pulse(t,.08,.18,.33);
 const talkShape=ms=>{const beats=[[300,.78],[230,.36],[360,.95],[270,.55],[180,0],[320,.83],[260,.42],[370,.9],[560,0]];let pos=ms%beats.reduce((sum,b)=>sum+b[0],0);for(const [duration,peak] of beats){if(pos<duration)return peak*Math.pow(Math.sin(Math.PI*pos/duration),2);pos-=duration}return 0};
 const animations={
  talking:{kind:'continuous',duration:2850,render:t=>{const a=talkShape(t);return {mouth:a,throat:a*.44}}},
  listening:{kind:'continuous',duration:3400,render:t=>({headTilt:-2.2+.35*wave(t,3400),eyeX:11,eyeY:2,lensX:-9,focus:.34,throat:.025})},
  thinking:{kind:'continuous',duration:3000,render:t=>({headTilt:1.2,eyeY:-14,eyeX:3,lensX:3*wave(t,1900),focus:.3+.2*wave(t,2600),antennaPulse:.3+.16*wave(t,2400),arm:2*wave(t,3000)})},
  'reading-lens':{kind:'continuous',duration:2600,render:t=>{
   const envelope=ease(t/300)*(1-ease((t-2250)/350));
   const scan=t<1150?ease(t/1150):t<1450?1:1-ease((t-1450)/900);
   return {lensX:(-24+48*scan)*envelope,lensY:7*wave(t,2600)*envelope,focus:(.25+.6*ease((t-1050)/250)*(1-ease((t-1650)/350)))*envelope,scan:envelope,scanX:-65+130*scan};
  }},
  processing:{kind:'continuous',duration:4200,render:t=>({lensX:18*wave(t,1250),lensY:9*wave(t,870),focus:.45+.38*wave(t,980),scan:.52,scanX:-55+110*((t%1050)/1050),antennaPulse:.27+.18*wave(t,1700),eyeX:3})},
  blink:{kind:'one-shot',duration:780,render:t=>({eyeClose:t<80?0:t<180?ease((t-80)/100):t<220?1:t<370?1-ease((t-220)/150):0})},
  happy:{kind:'one-shot',duration:1650,render:t=>{const a=pulse(t,100,540,1380);return {mouth:.38*a,smile:a,eyeClose:.25*a,bodyY:-16*a,throat:.28*a,scaleY:1+.018*a}}},
  surprised:{kind:'one-shot',duration:1850,render:t=>{const a=pulse(t,70,250,1550);return {roundMouth:a,eyeWide:a,throat:.3*a,antenna:8*a,bodyY:-7*a}}},
  confused:{kind:'continuous',duration:2800,render:t=>({headTilt:3.5+.4*wave(t,2800),eyeX:-12,lensX:12,focus:.48,antenna:-4,mouth:.08})},
  yawn:{kind:'one-shot',duration:2600,render:t=>{const a=pulse(t,170,1150,2280);return {roundMouth:.86*a,eyeClose:.62*a,throat:.4*a,bodyY:-11*a,scaleY:1+.024*a}}},
  idle:{kind:'continuous',duration:8300,render:t=>({scaleY:1+.004*wave(t,3800),throat:.025+.018*wave(t,3800),eyeClose:blinkShape((t%8300)/1000)*.9,antenna:1.2*wave(t,7100)})},
  settle:{kind:'one-shot',duration:2050,render:t=>{const a=pulse(t,70,600,1850);return {bodyX:-16*a,bodyY:12*a,headTilt:-1.7*a,scaleY:1-.035*a,scaleX:1+.024*a,naturalArm:-6*a,throat:.07*a}}},
  'arm-stretch':{kind:'one-shot',duration:2250,render:t=>{const a=pulse(t,100,800,2050);return {arm:-22*a,armExtend:16*a,wrist:27*a,fingers:a}}},
  wave:{kind:'one-shot',duration:2450,render:t=>{
   const lift=t<650?ease(t/650):t<1750?1:1-ease((t-1750)/700);
   const greeting=ease((t-750)/100)*(1-ease((t-1550)/100));
   // Keep the established lift and joint anchors. Present the original hand
   // more upright, then give two complete wrist cycles while the arm holds.
   const present=ease((lift-.35)/.65);
   return {shoulderLift:-15*lift,shoulderYaw:40*lift,shoulderPitch:35*lift,
    shoulderTurn:100*lift,elbowFlex:10*lift+12*Math.sin(Math.PI*lift),
    handTwist:-155*lift,handFlex:-65*Math.sin(Math.PI*lift)-15*present,
    wrist:-24*present+18*wave(t-750,450)*greeting*lift,
    fingerCurl:2*lift,fingerSpread:0};
  }},
  'tiny-hop':{kind:'one-shot',duration:1400,render:t=>{const crouch=pulse(t,50,190,390),hop=pulse(t,300,700,1060),land=pulse(t,1010,1120,1330);return {bodyY:10*crouch-43*hop+8*land,scaleY:1-.035*crouch+.012*hop-.026*land,scaleX:1+.025*crouch+.018*land}}},
  notification:{kind:'one-shot',duration:2600,render:t=>{const a=pulse(t,350,750,2280),flashes=[pulse(t,70,180,330),pulse(t,430,540,690),pulse(t,790,900,1050)];return {antennaPulse:Math.max(...flashes)*.9,arm:34*a,wrist:-10*a+12*wave(t,470)*a,fingers:.45*a}}},
  sleep:{kind:'continuous',duration:5100,render:t=>({eyeClose:1,lensDim:.88,scaleY:1+.005*wave(t,5100),throat:.075+.04*wave(t,5100)})},
  'inflate-throat':{kind:'one-shot',duration:1500,render:t=>({throat:t<500?ease(t/500):t<900?1:1-ease((t-900)/600)})}
 };
 const integrated=new Set(['inflate-throat','blink','reading-lens','talking','wave']);
 for(const [name,definition] of Object.entries(animations)) definition.enabled=integrated.has(name);
 window.CorcAnimationDefinitions=animations;
})();
