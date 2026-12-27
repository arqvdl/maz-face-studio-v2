import { RigParams } from '../types/rig';
import { createKimiaMeshGrid, deformKimiaMesh, KIMIA_UV, MeshGridData } from './kimiaMesh';

const VERTEX_SHADER = `#version 300 es
precision highp float;

in vec2 a_pos;
in vec2 a_uv;

out vec2 v_uv;
out vec2 v_deformedPos;

void main() {
  v_uv = a_uv;
  v_deformedPos = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform float u_yaw;
uniform float u_pitch;
uniform float u_gazeX;
uniform float u_gazeY;
uniform float u_eyeOpenL;
uniform float u_eyeOpenR;
uniform float u_jawOpen;
uniform float u_smileL;
uniform float u_smileR;
uniform float u_browFurrow;

in vec2 v_uv;
in vec2 v_deformedPos;

out vec4 outColor;

float ellipseDist(vec2 p, vec2 center, vec2 radii) {
  vec2 d = (p - center) / radii;
  return length(d);
}

void main() {
  vec2 uv = v_uv;

  // --- 1. Iris / Pupil Gaze Shift inside Eye Apertures ---
  // Left eye (screen-left)
  vec2 eyeCenterL = vec2(${KIMIA_UV.eyeL.u.toFixed(4)}, ${KIMIA_UV.eyeL.v.toFixed(4)});
  vec2 eyeRadL = vec2(0.036, 0.015 * max(0.28, min(1.25, u_eyeOpenL)));
  float dEyeL = ellipseDist(uv, eyeCenterL, eyeRadL);
  float irisMaskL = 1.0 - smoothstep(0.45, 0.92, dEyeL);

  // Right eye (screen-right)
  vec2 eyeCenterR = vec2(${KIMIA_UV.eyeR.u.toFixed(4)}, ${KIMIA_UV.eyeR.v.toFixed(4)});
  vec2 eyeRadR = vec2(0.036, 0.015 * max(0.28, min(1.25, u_eyeOpenR)));
  float dEyeR = ellipseDist(uv, eyeCenterR, eyeRadR);
  float irisMaskR = 1.0 - smoothstep(0.45, 0.92, dEyeR);

  vec2 gazeShift = vec2(-u_gazeX * 0.013, u_gazeY * 0.006);
  uv += gazeShift * (irisMaskL + irisMaskR);

  vec4 texColor = texture(u_tex, uv);
  vec3 color = texColor.rgb;

  // --- 2. Realistic Eyelid Closure & Lash Crease Shading during Blink / Wink ---
  float closeL = clamp(1.0 - u_eyeOpenL, 0.0, 1.0);
  if (closeL > 0.06) {
    float lidBandL = 1.0 - smoothstep(0.35, 1.05, ellipseDist(v_uv, vec2(${KIMIA_UV.eyeL.u.toFixed(4)}, ${(KIMIA_UV.eyeL.v - 0.002).toFixed(4)}), vec2(0.062, 0.017)));
    // Soft warm skin tone matching Kimia's eyelid + subtle crease shadow
    vec3 lidSkin = texture(u_tex, vec2(${KIMIA_UV.eyeL.u.toFixed(4)}, ${(KIMIA_UV.eyeL.v - 0.032).toFixed(4)})).rgb;
    float lashLineL = exp(-pow((v_uv.y - ${(KIMIA_UV.eyeL.v + 0.004).toFixed(4)}) / 0.0032, 2.0)) *
                      (1.0 - smoothstep(0.5, 1.0, abs(v_uv.x - ${KIMIA_UV.eyeL.u.toFixed(4)}) / 0.056));
    color = mix(color, lidSkin * 0.94, lidBandL * smoothstep(0.08, 0.85, closeL));
    color = mix(color, vec3(0.06, 0.05, 0.05), lashLineL * smoothstep(0.2, 0.85, closeL) * 0.72);
  }

  float closeR = clamp(1.0 - u_eyeOpenR, 0.0, 1.0);
  if (closeR > 0.06) {
    float lidBandR = 1.0 - smoothstep(0.35, 1.05, ellipseDist(v_uv, vec2(${KIMIA_UV.eyeR.u.toFixed(4)}, ${(KIMIA_UV.eyeR.v - 0.002).toFixed(4)}), vec2(0.062, 0.017)));
    vec3 lidSkinR = texture(u_tex, vec2(${KIMIA_UV.eyeR.u.toFixed(4)}, ${(KIMIA_UV.eyeR.v - 0.032).toFixed(4)})).rgb;
    float lashLineR = exp(-pow((v_uv.y - ${(KIMIA_UV.eyeR.v + 0.004).toFixed(4)}) / 0.0032, 2.0)) *
                      (1.0 - smoothstep(0.5, 1.0, abs(v_uv.x - ${KIMIA_UV.eyeR.u.toFixed(4)}) / 0.056));
    color = mix(color, lidSkinR * 0.94, lidBandR * smoothstep(0.08, 0.85, closeR));
    color = mix(color, vec3(0.06, 0.05, 0.05), lashLineR * smoothstep(0.2, 0.85, closeR) * 0.72);
  }

  // --- 3. Realistic Oral Cavity + Teeth Hint when Mouth Opens ---
  if (u_jawOpen > 0.04) {
    float mouthW = 0.082 + max(0.0, (u_smileL + u_smileR) * 0.5) * 0.018;
    float mouthH = 0.005 + u_jawOpen * 0.014;
    vec2 mCenter = vec2(${KIMIA_UV.mouthCenter.u.toFixed(4)}, ${(KIMIA_UV.mouthCenter.v + 0.001).toFixed(4)});
    float dMouth = ellipseDist(v_uv, mCenter, vec2(mouthW, mouthH));
    float cavityMask = (1.0 - smoothstep(0.42, 0.96, dMouth)) * smoothstep(0.04, 0.28, u_jawOpen);

    // Dark warm oral cavity interior
    vec3 cavityColor = vec3(0.11, 0.04, 0.045);
    // Subtle natural upper teeth highlight inside top of opening
    float teethBand = exp(-pow((v_uv.y - (mCenter.y - mouthH * 0.25)) / max(0.0025, mouthH * 0.45), 2.0)) *
                      (1.0 - smoothstep(0.45, 0.82, abs(v_uv.x - mCenter.x) / (mouthW * 0.78)));
    vec3 teethTone = vec3(0.86, 0.82, 0.78);
    vec3 insideMouth = mix(cavityColor, teethTone, teethBand * smoothstep(0.12, 0.45, u_jawOpen) * 0.72);
    color = mix(color, insideMouth, cavityMask * 0.9);
  }

  // --- 4. Subtle Brow Furrow Shadow ---
  if (u_browFurrow > 0.05) {
    float furrowMask = 1.0 - smoothstep(0.2, 1.0, ellipseDist(v_uv, vec2(0.5, 0.365), vec2(0.065, 0.025)));
    color *= 1.0 - furrowMask * u_browFurrow * 0.14;
  }

  // --- 5. Subtle Directional Rim / Depth Shading on Head Turn ---
  float faceMask = 1.0 - smoothstep(0.2, 0.65, length((v_uv - vec2(0.5, 0.52)) * vec2(1.4, 0.9)));
  float shade = 1.0 + (v_uv.x - 0.5) * u_yaw * 0.18 - (v_uv.y - 0.5) * u_pitch * 0.1;
  color *= mix(1.0, shade, faceMask);

  // --- 6. Soft Studio Frame Vignette ---
  vec2 edge = abs(v_deformedPos);
  float vig = 1.0 - smoothstep(0.86, 1.02, max(edge.x, edge.y));
  color = mix(vec3(0.055, 0.06, 0.075), color, 0.35 + 0.65 * vig);

  outColor = vec4(color, 1.0);
}
`;

export class KimiaWebGLRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private posBuffer: WebGLBuffer | null = null;
  private uvBuffer: WebGLBuffer | null = null;
  private idxBuffer: WebGLBuffer | null = null;
  private mesh: MeshGridData;
  private imageLoaded = false;
  private textureAspect = 684 / (1340 * (KIMIA_UV.cropBottom - KIMIA_UV.cropTop));

  private uniforms: Record<string, WebGLUniformLocation | null> = {};

  constructor(canvas: HTMLCanvasElement, imageUrl: string, onReady?: () => void, onError?: () => void) {
    this.canvas = canvas;
    this.mesh = createKimiaMeshGrid();
    this.initGL();
    this.loadImage(imageUrl, onReady, onError);
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private initGL(): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    this.gl = gl;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      return;
    }
    this.program = program;
    gl.useProgram(program);

    // Uniform locations
    const uniformNames = [
      'u_tex',
      'u_yaw',
      'u_pitch',
      'u_gazeX',
      'u_gazeY',
      'u_eyeOpenL',
      'u_eyeOpenR',
      'u_jawOpen',
      'u_smileL',
      'u_smileR',
      'u_browFurrow',
    ];
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    // Geometry buffers
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this.posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.mesh.positions, gl.DYNAMIC_DRAW);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    this.uvBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.mesh.baseUvs, gl.STATIC_DRAW);
    const uvLoc = gl.getAttribLocation(program, 'a_uv');
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

    this.idxBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.mesh.indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);
  }

  private loadImage(url: string, onReady?: () => void, onError?: () => void): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!this.gl) {
        onError?.();
        return;
      }
      const gl = this.gl;
      this.textureAspect = img.width / (img.height * (KIMIA_UV.cropBottom - KIMIA_UV.cropTop));
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.imageLoaded = true;
      onReady?.();
    };
    img.onerror = () => {
      onError?.();
    };
    img.src = url;
  }

  public isReady(): boolean {
    return Boolean(this.gl && this.program && this.texture && this.imageLoaded);
  }

  public render(rig: RigParams, breathPhase: number): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.texture || !this.imageLoaded || !this.vao) return;

    deformKimiaMesh(this.mesh, rig, breathPhase, this.textureAspect);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.043, 0.047, 0.059, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.mesh.positions);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(this.uniforms.u_tex, 0);

    const k = rig.intensity;
    gl.uniform1f(this.uniforms.u_yaw, rig.headYaw);
    gl.uniform1f(this.uniforms.u_pitch, rig.headPitch);
    gl.uniform1f(this.uniforms.u_gazeX, rig.gazeX);
    gl.uniform1f(this.uniforms.u_gazeY, rig.gazeY);
    gl.uniform1f(this.uniforms.u_eyeOpenL, 1 + (rig.eyeOpenL - 1) * k);
    gl.uniform1f(this.uniforms.u_eyeOpenR, 1 + (rig.eyeOpenR - 1) * k);
    gl.uniform1f(this.uniforms.u_jawOpen, Math.max(0, rig.jawOpen * k));
    gl.uniform1f(this.uniforms.u_smileL, rig.smileL * k);
    gl.uniform1f(this.uniforms.u_smileR, rig.smileR * k);
    gl.uniform1f(this.uniforms.u_browFurrow, rig.browFurrow * k);

    gl.drawElements(gl.TRIANGLES, this.mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  public dispose(): void {
    const gl = this.gl;
    if (!gl) return;
    if (this.texture) gl.deleteTexture(this.texture);
    if (this.posBuffer) gl.deleteBuffer(this.posBuffer);
    if (this.uvBuffer) gl.deleteBuffer(this.uvBuffer);
    if (this.idxBuffer) gl.deleteBuffer(this.idxBuffer);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.program) gl.deleteProgram(this.program);
    this.gl = null;
  }
}
