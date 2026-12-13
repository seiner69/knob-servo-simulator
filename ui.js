const el = id => document.getElementById(id);
const device = new KnobMachine();
const knob = el('knob');
const presets = [...document.querySelectorAll('[data-code]')];
let tour = null;
let tourStart = 0;
let applied = -1;

function selectInput(value) {
  applied = value;
  knob.value = value;
  device.setInput(value);
  const voltage = (value * 5 / 1023).toFixed(2);
  el('inputVolt').textContent = voltage;
  knob.setAttribute('aria-valuetext', voltage + ' 伏，输入码 ' + value);
  presets.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.code) === value));
}
function stopTour() {
  tour = null;
  el('sweep').textContent = '运行一次往返';
}
knob.addEventListener('input', () => { stopTour(); selectInput(Number(knob.value)); });
presets.forEach(b => b.addEventListener('click', () => { stopTour(); selectInput(Number(b.dataset.code)); }));
el('sweep').addEventListener('click', () => {
  if (tour) { stopTour(); return; }
  tour = [[0,applied],[550,0],[950,0],[2050,1023],[2450,1023],[3000,512]];
  tourStart = device.nowUs / 1000;
  el('sweep').textContent = '停止往返';
});
function updateTour() {
  if (!tour) return;
  const t = device.nowUs / 1000 - tourStart;
  const i = tour.findIndex(k => k[0] > t);
  if (i < 0) { selectInput(512); stopTour(); return; }
  if (i === 0) return;
  const [t0,v0] = tour[i-1], [t1,v1] = tour[i];
  const value = Math.round(v0 + (v1 - v0) * (t-t0)/(t1-t0));
  if (value !== applied) selectInput(value);
}

function canvasContext(canvas, w, h) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const pixels = Math.max(1, Math.round(canvas.clientWidth * ratio));
  if (canvas.width !== pixels || canvas.height !== Math.round(pixels*h/w)) {
    canvas.width = pixels;
    canvas.height = Math.round(pixels*h/w);
  }
  const c = canvas.getContext('2d');
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  c.clearRect(0,0,w,h);
  return c;
}
function rounded(c,x,y,w,h,r,fill) {
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
}
function circle(c,x,y,r,fill,stroke=null,width=1) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=fill; c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,x1,y1,x2,y2,color,width=1) {
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function screw(c,x,y,r) {
  circle(c,x,y+1.2,r+1,'#20343e70');
  const metal=c.createLinearGradient(x-r,y-r,x+r,y+r);
  metal.addColorStop(0,'#f1f5f1');metal.addColorStop(.4,'#a5b5bb');metal.addColorStop(1,'#586f7b');
  circle(c,x,y,r,metal,'#657b83');
  c.save();c.translate(x,y);c.rotate(-.35);line(c,-r*.6,0,r*.6,0,'#52616a',2);line(c,0,-r*.6,0,r*.6,'#52616a',2);c.restore();
}
function gauge() {
  const c=canvasContext(el('gauge'),640,395);
  const background=c.createLinearGradient(0,0,640,395);
  background.addColorStop(0,'#385d6b');background.addColorStop(1,'#284957');
  c.fillStyle=background;c.fillRect(0,0,640,395);
  c.shadowColor='#112e3a70';c.shadowBlur=13;c.shadowOffsetY=6;
  const face=c.createLinearGradient(30,20,570,350);face.addColorStop(0,'#fcfbf3');face.addColorStop(1,'#e6e9df');
  rounded(c,28,21,584,354,13,face);c.shadowBlur=0;c.shadowOffsetY=0;
  [[44,38],[596,38],[44,357],[596,357]].forEach(([x,y])=>screw(c,x,y,4.6));
  const x=320,y=281, rad=Math.PI/180;
  const point=(a,r)=>[x-Math.sin(a*rad)*r,y-Math.cos(a*rad)*r];
  c.lineCap='butt';
  c.beginPath();c.arc(x,y,202,-150*rad,-30*rad);c.strokeStyle='#8da3a3';c.lineWidth=1;c.stroke();
  for(let a=-60;a<=60;a+=2){
    const major=a%10===0, mid=a%5===0, length=major?15:mid?10:5;
    line(c,...point(a,201-length),...point(a,201),'#2e4954',major?2.3:1.2);
    if(a%15===0&&major){
      const [lx,ly]=point(a,223);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 17px Consolas, monospace';c.fillStyle='#263d47';
      c.fillText((a>0?'+':'')+a+'°',lx,ly);
    }
  }
  // Shaft-side view of the servo case with its output spline nearest the dial.
  rounded(c,x-30,y-32,60,94,8,'#172e3d');
  rounded(c,x-25,y-38,50,9,3,'#263f4e');rounded(c,x-25,y+61,50,9,3,'#263f4e');
  const body=c.createLinearGradient(x-30,y,x+30,y);body.addColorStop(0,'#314e5e');body.addColorStop(.4,'#436679');body.addColorStop(1,'#233d4a');
  rounded(c,x-27,y-28,54,88,7,body);
  for(let i=0;i<3;i++)line(c,x-21,y+30+i*5,x+21,y+30+i*5,'#243f4f',1.5);
  screw(c,x,y+65,3.1);circle(c,x,y,21,'#bac8c2','#637a7d',2);
  c.save();c.translate(x,y);c.rotate(-device.angle*rad);
  c.shadowBlur=4;c.shadowOffsetX=1.5;c.shadowOffsetY=3;c.shadowColor='#1d354a50';
  c.beginPath();c.moveTo(0,-188);c.lineTo(4,-141);c.lineTo(7,-10);c.lineTo(6,13);c.quadraticCurveTo(0,21,-6,13);c.lineTo(-7,-10);c.lineTo(-4,-141);c.closePath();c.fillStyle='#d85834';c.fill();
  c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0;line(c,-1,-161,-2,-21,'#f48a65',1.1);
  circle(c,0,0,10,'#e4e8dc','#768b8d',1.4);screw(c,0,0,5.6);c.restore();
  c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#556e75';c.font='13px Consolas, monospace';c.fillText('50 Hz',65,341);
  c.textAlign='right';c.fillText('±60°',575,341);
}
function scope() {
  const c=canvasContext(el('trace'),570,94), left=31,right=556,top=18,base=58;
  const x=t=>left+(right-left)*t/60000;
  c.font='11px Consolas, monospace';c.textBaseline='middle';
  for(let ms=0;ms<=60;ms+=5){
    const xx=x(ms*1000);
    line(c,xx,8,xx,base+4,ms%20===0?'#b3c5cc':'#e6ecee');
    if(ms%20===0){c.fillStyle='#526775';c.textAlign=ms===60?'right':'center';c.fillText(ms+(ms===60?' ms':''),xx,79);}
  }
  for(const [yy,label] of [[top,'高'],[base,'低']]) {
    line(c,left,yy,right,yy,'#d1dde1');c.fillStyle='#526775';c.textAlign='left';c.fillText(label,0,yy);
  }
  const frames=device.pulses.slice(-3);
  if(!frames.length)return;
  const start=frames[0].start;
  c.beginPath();c.moveTo(left,base);
  for(const f of frames){const t=f.start-start;c.lineTo(x(t),base);c.lineTo(x(t),top);c.lineTo(x(t+f.width),top);c.lineTo(x(t+f.width),base);}
  const knownThrough=Math.min(60000, device.nowUs-start);
  // After the last completed pulse, draw only low time already observed.
  const pending=device.activePulse?.start ?? -1;
  const last=frames[frames.length-1];
  if(pending>last.start && pending-start<knownThrough){
    c.lineTo(x(pending-start),base);c.lineTo(x(pending-start),top);c.lineTo(x(knownThrough),top);
  } else c.lineTo(x(knownThrough),base);
  c.strokeStyle='#2258af';c.lineWidth=2.4;c.stroke();
}
function render() {
  gauge();scope();
  el('adc').textContent=device.adcCode;
  el('command').textContent=device.command === null ? '—' : device.command+'°';
  el('width').textContent=device.widthUs===null?'—':device.widthUs.toFixed(1)+' µs';
  el('period').textContent=device.periodUs===null?'—':(device.periodUs/1000).toFixed(3)+' ms';
  const deg=Number(device.angle.toFixed(1));
  el('shaft').textContent=(deg>0?'+':'')+deg.toFixed(1)+'°';
}
selectInput(512);
device.advance(145);
let previous=performance.now();
function frame(now) {
  if(!document.hidden) {
    updateTour();
    device.advance(Math.max(0,Math.min(24,now-previous)));
    render();
  }
  previous=now;
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
