// Water for the home pond: the koi layer seen through a moving surface. Wave method after koipond (MIT).
(function () {
  var VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';
  var SIM = '#version 300 es\nprecision highp float;uniform sampler2D s;uniform vec2 r,a;uniform vec4 d[16];uniform int n;out vec4 o;' +
    'void main(){vec2 q=gl_FragCoord.xy/r,e=1./r,c=texture(s,q).rg;' +
    'float m=(4.*(texture(s,q+vec2(e.x,0)).r+texture(s,q-vec2(e.x,0)).r+texture(s,q+vec2(0,e.y)).r+texture(s,q-vec2(0,e.y)).r)+texture(s,q+e).r+texture(s,q-e).r+texture(s,q+vec2(e.x,-e.y)).r+texture(s,q-vec2(e.x,-e.y)).r)/20.;' +
    'c.g+=(m-c.r)*.9;c.g*=.993;c.r+=c.g;c.r=mix(c.r,m,.03)*.998;' +
    'for(int i=0;i<16;i++){if(i>=n)break;vec2 k=(q-d[i].xy)*a;c.r-=d[i].w*exp(-dot(k,k)/(d[i].z*d[i].z));}' +
    'vec2 b=min(q,1.-q)*r;c*=mix(.9,1.,smoothstep(0.,8.,min(b.x,b.y)));o=vec4(c,0,1);}';
  var MIX = 'precision highp float;uniform sampler2D u,h;uniform vec2 r,R,e;uniform vec4 g[16];uniform int n;uniform vec3 hi,lo;uniform float ha,la;out vec4 o;' +
    'float H(vec2 q){\n#ifdef SIM\nreturn texture(h,q).r;\n#else\nfloat s=0.;for(int i=0;i<16;i++){if(i>=n)break;float d=length((q-g[i].xy)*R)-g[i].z;s+=g[i].w*sin(d*.7)*exp(-d*d*.03);}return s;\n#endif\n}' +
    'void main(){vec2 q=gl_FragCoord.xy/r,G=vec2(H(q+vec2(e.x,0))-H(q-vec2(e.x,0)),H(q+vec2(0,e.y))-H(q-vec2(0,e.y)));' +
    'vec2 w=q+G*18./R;vec4 c=texture(u,vec2(w.x,1.-w.y));' +
    'float l=-dot(G,vec2(-.51,.86))*8.,t=clamp(-l,0.,1.)*la;' +
    'vec3 N=normalize(vec3(-G*2.5,1));float k=clamp(clamp(l,0.,1.)*ha+pow(max(dot(N,vec3(-.29,.46,.84)),0.),240.)*.9,0.,1.);' +
    'c=c*(1.-t)+vec4(lo,1)*t;o=c*(1.-k)+vec4(hi,1)*k;}';

  window.koiWater = function (cv) {
    var gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return null;
    var sim = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    var S = sim && prog(SIM), M = prog('#version 300 es\n' + (sim ? '#define SIM\n' : '') + MIX);
    if (!M || (sim && !S)) return null;
    var api = { sim: sim, lost: false }, ut = tex(), T = [], F = [], gw = 0, gh = 0, W = 1, H = 1, q = [], col = null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); api.lost = true; });

    function prog(fs) {
      var p = gl.createProgram(), u = {}, i;
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); });
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      for (i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { var k = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, k); }
      return { p: p, u: u };
    }
    function tex() {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    api.size = function (w, h, dpr) {
      W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (!sim) return;
      gw = Math.max(64, Math.min(480, Math.round(w / 3))); gh = Math.max(32, Math.round(gw * h / w));
      for (var i = 0; i < 2; i++) {
        if (T[i]) { gl.deleteTexture(T[i]); gl.deleteFramebuffer(F[i]); }
        T[i] = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, gw, gh, 0, gl.RGBA, gl.HALF_FLOAT, null);
        F[i] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F[i]);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T[i], 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) api.lost = true;
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    // A ring in the pond's own units: where, how wide, how hard.
    api.drop = function (x, y, r, k) { if (!sim) return; q.push([x / W, 1 - y / H, 3.5 + r * .08, k * .9]); if (q.length > 16) q.shift(); };
    api.wake = function (x, y, k) { if (sim && q.length < 16) q.push([x / W, 1 - y / H, 3, k * .1]); };
    api.colours = function (hi, ha, lo, la) { col = [hi.map(function (v) { return v / 255; }), ha, lo.map(function (v) { return v / 255; }), la]; };
    // Waves move by the clock, so a slow frame takes up to three steps.
    api.frame = function (under, rings, dt) {
      if (api.lost || !col) return;
      var u = new Float32Array(64), i, o, n = sim ? Math.max(1, Math.min(3, Math.round((dt || 1 / 60) * 60))) : 0;
      if (n) {
        q.forEach(function (d, j) { u.set(d, j * 4); });
        gl.useProgram(S.p); gl.viewport(0, 0, gw, gh);
        gl.uniform2f(S.u.r, gw, gh); gl.uniform2f(S.u.a, W, H); gl.uniform4fv(S.u.d, u); gl.activeTexture(gl.TEXTURE1); gl.uniform1i(S.u.s, 1);
        for (i = 0; i < n; i++) {
          gl.uniform1i(S.u.n, i ? 0 : q.length);
          gl.bindFramebuffer(gl.FRAMEBUFFER, F[1]); gl.bindTexture(gl.TEXTURE_2D, T[0]);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          T.reverse(); F.reverse();
        }
        q = [];
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.useProgram(M.p); gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ut);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, under);
      gl.uniform1i(M.u.u, 0);
      if (sim) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T[0]); gl.uniform1i(M.u.h, 1); gl.uniform2f(M.u.e, 1 / gw, 1 / gh); }
      else {
        u = new Float32Array(64);
        for (i = 0; i < Math.min(16, rings.length); i++) { o = rings[rings.length - 1 - i]; u.set([o[0] / W, 1 - o[1] / H, o[2], o[3]], i * 4); }
        gl.uniform4fv(M.u.g, u); gl.uniform1i(M.u.n, i); gl.uniform2f(M.u.e, 1.5 / W, 1.5 / H);
      }
      gl.uniform2f(M.u.r, cv.width, cv.height); gl.uniform2f(M.u.R, W, H);
      gl.uniform3fv(M.u.hi, col[0]); gl.uniform1f(M.u.ha, col[1]); gl.uniform3fv(M.u.lo, col[2]); gl.uniform1f(M.u.la, col[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return api;
  };
})();
