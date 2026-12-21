export function criarLuz(cv) {
  const gl = cv.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return () => {};
  const frag = `precision highp float;uniform vec2 r,m,l;uniform float k;uniform float t,f,x,w;uniform vec3 c;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+1.),u.x),u.y);}
  float b(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
  void main(){vec2 u=gl_FragCoord.xy/r;float as=r.x/r.y;vec2 p=vec2((u.x-.5)*as,u.y);
  float s1=b(p*1.7+vec2(t*.03,-t*.05)),s=b(p*2.2+s1*1.8+vec2(-t*.02,t*.03)+m*.15);
  float fum=pow(smoothstep(.32,.95,s),1.6);
  float d=1.12-u.y;float larg=(.05+d*.42)*w;float cx=abs(p.x-x*as);
  float fx=exp(-pow(cx/larg,2.)*2.2)*(.35+.65*smoothstep(-.1,1.,u.y));
  float raio=.72+.5*n(vec2((p.x-x*as)/(d+.12)*9.,t*.22));
  float chao=exp(-pow((u.y-.03)*7.,2.))*exp(-pow(cx/(.75*w),2.));
  vec3 o=c*fum*.55+mix(c,vec3(1.),.72)*f*(fx*raio*(.42+.7*s)+chao*.22);
  vec2 q=vec2((u.x-l.x)*as,u.y-l.y);float q2=dot(q,q);o+=k*(vec3(.80,.90,1.)*exp(-q2*9.)*(.07+.36*fum+.08*s)+vec3(1.)*exp(-q2*420.)*.14);
  o*=1.-.35*pow(length(u-.5)*1.25,2.);
  o+=(h(gl_FragCoord.xy+fract(t))-.5)*.022;gl_FragColor=vec4(o,1.);}`;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['r', 'm', 'l', 'k', 't', 'f', 'x', 'w', 'c'].map((k) => [k, gl.getUniformLocation(pr, k)]));
  const medir = () => { cv.width = innerWidth * 0.5; cv.height = innerHeight * 0.5; gl.viewport(0, 0, cv.width, cv.height); };
  medir(); addEventListener('resize', medir);
  return (t, e, mx, my, lx, ly, k) => {
    gl.uniform2f(u.r, cv.width, cv.height); gl.uniform2f(u.m, mx, my); gl.uniform1f(u.t, t); gl.uniform2f(u.l, lx, ly); gl.uniform1f(u.k, k);
    gl.uniform1f(u.f, e.feixe); gl.uniform1f(u.x, e.x); gl.uniform1f(u.w, e.larg); gl.uniform3f(u.c, e.r, e.g, e.b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
