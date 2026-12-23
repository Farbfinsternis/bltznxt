#ifndef BB_SHADER_H
#define BB_SHADER_H

// Shader Infrastructure (3D-07).
//
// Three built-in GLSL 3.30 Core shaders compiled once on the first RenderWorld call:
//
//   UNLIT    — solid u_color, no lighting
//   TEXTURED — u_color durch bis zu vier Texturlagen (3D-11), kein Licht;
//              bei u_tex_count == 0 bleibt genau u_color uebrig, das Bild ist
//              dann dasselbe wie mit UNLIT
//   LIT      — Blinn-Phong, up to 8 lights, dieselben Texturlagen;
//              degrades to ambient-only when u_light_count == 0
//
// TEXTURED und LIT teilen sich den Texturteil: BB_GLSL_TEX_VERT und
// BB_GLSL_TEX_FRAG werden in bb_shaders_init_ zwischen Kopf und main() gesetzt,
// damit es die Texturbehandlung nur einmal gibt.
//
// Shared vertex attribute layout (matches 3D-08 interleaved mesh format):
//   location 0 — vec3  a_pos    (x, y, z)
//   location 1 — vec3  a_normal (nx, ny, nz)
//   location 2 — vec2  a_uv    (u, v)
//   location 3 — vec4  a_color (r, g, b, a) — EntityFX Bit 2 und 32 (3D-15)

#include "bb_gl_ctx.h"
#include <iostream>
#include <string>
#include <unordered_map>

// ============================================================
// bb_Shader_ — compiled GL program + cached uniform locations
// ============================================================

struct bb_Shader_ {
  GLuint program = 0;
  std::unordered_map<std::string, GLint> loc_cache;

  // Returns the uniform location (cached after first query).  -1 = not found.
  GLint loc(const char* name) {
    auto it = loc_cache.find(name);
    if (it != loc_cache.end()) return it->second;
    GLint l = glGetUniformLocation(program, name);
    loc_cache[name] = l;
    return l;
  }
};

// ============================================================
// Compile helper
// ============================================================

static inline bool bb_shader_check_(GLuint obj, bool is_prog) {
  GLint ok = GL_FALSE;
  if (is_prog) glGetProgramiv(obj, GL_LINK_STATUS,    &ok);
  else         glGetShaderiv (obj, GL_COMPILE_STATUS, &ok);
  if (!ok) {
    GLint len = 0;
    if (is_prog) glGetProgramiv(obj, GL_INFO_LOG_LENGTH, &len);
    else         glGetShaderiv (obj, GL_INFO_LOG_LENGTH, &len);
    if (len > 1) {
      std::string log(static_cast<size_t>(len), '\0');
      if (is_prog) glGetProgramInfoLog(obj, len, nullptr, &log[0]);
      else         glGetShaderInfoLog (obj, len, nullptr, &log[0]);
      std::cerr << "[shader] " << (is_prog ? "link" : "compile") << " error:\n" << log << "\n";
    }
    return false;
  }
  return true;
}

// Compile vertex + fragment GLSL source into a heap-allocated bb_Shader_.
// Returns nullptr on failure (errors printed to stderr).
inline bb_Shader_* bb_shader_compile_(const char* vert_src, const char* frag_src) {
  GLuint vs = glCreateShader(GL_VERTEX_SHADER);
  glShaderSource(vs, 1, &vert_src, nullptr);
  glCompileShader(vs);
  if (!bb_shader_check_(vs, false)) { glDeleteShader(vs); return nullptr; }

  GLuint fs = glCreateShader(GL_FRAGMENT_SHADER);
  glShaderSource(fs, 1, &frag_src, nullptr);
  glCompileShader(fs);
  if (!bb_shader_check_(fs, false)) { glDeleteShader(vs); glDeleteShader(fs); return nullptr; }

  GLuint prog = glCreateProgram();
  glAttachShader(prog, vs);
  glAttachShader(prog, fs);
  glLinkProgram(prog);
  glDetachShader(prog, vs); glDetachShader(prog, fs);
  glDeleteShader(vs);       glDeleteShader(fs);
  if (!bb_shader_check_(prog, true)) { glDeleteProgram(prog); return nullptr; }

  auto* s = new bb_Shader_();
  s->program = prog;
  return s;
}

// ============================================================
// Embedded GLSL 3.30 Core sources
// ============================================================

// ---- UNLIT ----

static constexpr const char* BB_GLSL_UNLIT_VERT = R"glsl(
#version 330 core
layout(location = 0) in vec3 a_pos;
uniform mat4 u_mvp;
void main() {
    gl_Position = u_mvp * vec4(a_pos, 1.0);
}
)glsl";

static constexpr const char* BB_GLSL_UNLIT_FRAG = R"glsl(
#version 330 core
uniform vec4 u_color;
out vec4 frag_color;
void main() {
    frag_color = u_color;
}
)glsl";

// ---- Gemeinsamer Texturteil (3D-11) ----
//
// Bis zu acht Lagen (BUG-265), wie EntityTexture sie ueber die Indizes 0-7 belegt und
// bb_texture_bind_ zusammenschiebt. Jede Lage bringt ihre eigene
// UV-Matrix (ScaleTexture/PositionTexture/RotateTexture), ihren Blendmodus
// (TextureBlend) und ihre Ladeflags mit.
//
// Beide Bausteine werden in bb_shaders_init_ vor das jeweilige main() gesetzt,
// damit TEXTURED und LIT nachweislich dieselbe Texturbehandlung haben statt
// zwei Kopien, die auseinanderlaufen koennen.

// TextureCoords waehlt je Lage den Koordinatensatz: 0 = erster, 1 = zweiter
// (a_uv1, Lightmaps; 3D-24).
static constexpr const char* BB_GLSL_TEX_VERT = R"glsl(
uniform mat3 u_tex_mat[8];
uniform int  u_tex_coords[8];
uniform int  u_tex_flags[8];
uniform mat3 u_view_rot;
// Zwei Lagen je vec4: so bleibt die Zahl der Varyings dieselbe wie mit vier
// Lagen. GL 3.3 sichert nur 64 Komponenten zu.
out vec4 v_uv0;
out vec4 v_uv1;
out vec4 v_uv2;
out vec4 v_uv3;
// Flag 64 (Sphere-Map, BUG-130): wie D3DTSS_TCI_CAMERASPACENORMAL mit der
// sphere_mat des Originals (gxscene.cpp) - u = n.x/2 + 1/2, v = -n.y/2 + 1/2
// aus der Normalen im Kameraraum; die UV-Matrix der Textur gilt dann nicht.
vec2 bb_tex_uv(int i, vec3 h0, vec3 h1, vec2 sph) {
    if ((u_tex_flags[i] & 64) != 0) return sph;
    return (u_tex_mat[i] * (u_tex_coords[i] == 1 ? h1 : h0)).xy;
}
void bb_tex_vert(vec2 uv0, vec2 uv1, vec3 world_normal) {
    vec3 h0 = vec3(uv0, 1.0);
    vec3 h1 = vec3(uv1, 1.0);
    vec3 n = u_view_rot * world_normal;
    float l = length(n);
    n = l > 0.0 ? n / l : vec3(0.0);
    vec2 sph = vec2(0.5 * n.x + 0.5, -0.5 * n.y + 0.5);
    v_uv0 = vec4(bb_tex_uv(0, h0, h1, sph), bb_tex_uv(1, h0, h1, sph));
    v_uv1 = vec4(bb_tex_uv(2, h0, h1, sph), bb_tex_uv(3, h0, h1, sph));
    v_uv2 = vec4(bb_tex_uv(4, h0, h1, sph), bb_tex_uv(5, h0, h1, sph));
    v_uv3 = vec4(bb_tex_uv(6, h0, h1, sph), bb_tex_uv(7, h0, h1, sph));
}
)glsl";

static constexpr const char* BB_GLSL_TEX_FRAG = R"glsl(
in vec4 v_uv0;
in vec4 v_uv1;
in vec4 v_uv2;
in vec4 v_uv3;
uniform sampler2D u_tex0;
uniform sampler2D u_tex1;
uniform sampler2D u_tex2;
uniform sampler2D u_tex3;
uniform sampler2D u_tex4;
uniform sampler2D u_tex5;
uniform sampler2D u_tex6;
uniform sampler2D u_tex7;
uniform samplerCube u_cube0;
uniform samplerCube u_cube1;
uniform samplerCube u_cube2;
uniform samplerCube u_cube3;
uniform samplerCube u_cube4;
uniform samplerCube u_cube5;
uniform samplerCube u_cube6;
uniform samplerCube u_cube7;
uniform int  u_tex_count;
uniform int  u_tex_blend[8];
uniform int  u_tex_flags[8];
uniform int  u_cube_mode[8];
uniform mat3 u_view_rot;
uniform vec3 u_view_pos;

// Blendmodi laut TextureBlend.htm: 1 = kein Blend bzw. Alpha, 2 = Multiply
// (Vorgabe), 3 = Add, 4 = Dot3, 5 = Multiply 2. Dot3 ist D3DTOP_DOTPRODUCT3:
// das Skalarprodukt der Textur mit dem Ergebnis der Lagen davor, beide aus
// 0..1 nach -1..1 gerechnet. Die Lichtrichtung bringt das Programm selbst mit,
// als Vertexfarbe oder als Lage darunter (BUG-263).
vec4 bb_tex_layer(vec4 c, vec4 t, int blend, int flags) {
    if ((flags & 2) == 0) t.a = 1.0;
    if (blend == 1) return vec4(mix(c.rgb, t.rgb, t.a), c.a * t.a);
    // Jede Texturstufe der festen Pipeline begrenzt ihr Ergebnis auf 0..1,
    // die naechste Stufe rechnet mit dem begrenzten Wert weiter: Lichtkarte
    // plus Umgebungslicht einer BSP-Karte, danach mal Textur (BUG-195).
    if (blend == 3) return vec4(min(c.rgb + t.rgb, vec3(1.0)), c.a);
    if (blend == 4) {
        float d = clamp(4.0 * dot(c.rgb - 0.5, t.rgb - 0.5), 0.0, 1.0);
        return vec4(vec3(d), c.a * t.a);
    }
    if (blend == 5) return vec4(min(c.rgb * t.rgb * 2.0, vec3(1.0)), c.a * t.a);
    return c * t;
}

// Flag 4 (Masked): "all areas of a texture coloured 0,0,0 will not be drawn".
// Das Original prueft dafuer den Alphakanal, nicht die Farbe: beim Laden wird
// Schwarz zu Alpha 0 (bb_tex_fix_alpha_), und eine mit WritePixelFast gemalte
// Textur ist genau dort durchsichtig, wo ihr Alpha 0 ist - auch bei Rot,
// waehrend deckendes Schwarz stehen bleibt (gemessen 2026-10-03). Bis dahin
// stand hier ein Farbtest auf Schwarz; zur Laufzeit gemalte Texturen bekamen
// so keine Loecher.
// Bit 0x10000 ist kein Blitz-Flag: der Alphatest einer glTF-Textur mit
// alphaMode MASK (3D-24). Ihr Alphakanal steht beim Laden schon auf 0 oder 1.
// Ausgeschnitten wird nur nach der ersten Textur: Brush::getBlend schaltet den
// Alphatest im Original allein dann ein, wenn texs[0] maskiert ist. Eine
// maskierte Lightmap auf Ebene 3 (samples/birdie/Brush Tiles) liess bei uns
// jedes schwarze Texel der Lightmap das ganze Fragment verwerfen - der Boden
// blieb schwarz (BUG-217).
bool bb_tex_cut(vec4 t, int flags) {
    return (flags & (4 | 65536)) != 0 && t.a < 0.5;
}

// Cube-Map (Flag 128, BUG-263): die Richtung, mit der Lage i gelesen wird.
// SetCubeMode & 3 waehlt sie wie gxScene: 2 Normale, 3 Kamera -> Punkt, sonst
// die Spiegelung. +4 laesst sie im Kameraraum; dort zeigt z bei Blitz nach
// vorn, in unserer Sichtmatrix nach hinten. Je Bildpunkt gerechnet statt je
// Vertex, damit Spiegelungen auf grossen Dreiecken nicht verzerren.
vec3 bb_cube_dir(int i) {
    int  m = u_cube_mode[i];
    vec3 n = normalize(v_normal);
    vec3 e = v_pos - u_view_pos;
    vec3 d = (m & 3) == 2 ? n : (m & 3) == 3 ? e : reflect(e, n);
    if ((m & 4) != 0) { d = u_view_rot * d; d.z = -d.z; }
    return d;
}

vec4 bb_tex_apply(vec4 c) {
    if (u_tex_count > 0) {
        vec4 t = (u_tex_flags[0] & 128) != 0 ? texture(u_cube0, bb_cube_dir(0))
                                           : texture(u_tex0, v_uv0.xy);
        if (bb_tex_cut(t, u_tex_flags[0])) discard;
        c = bb_tex_layer(c, t, u_tex_blend[0], u_tex_flags[0]);
    }
    if (u_tex_count > 1) {
        vec4 t = (u_tex_flags[1] & 128) != 0 ? texture(u_cube1, bb_cube_dir(1))
                                           : texture(u_tex1, v_uv0.zw);
        c = bb_tex_layer(c, t, u_tex_blend[1], u_tex_flags[1]);
    }
    if (u_tex_count > 2) {
        vec4 t = (u_tex_flags[2] & 128) != 0 ? texture(u_cube2, bb_cube_dir(2))
                                           : texture(u_tex2, v_uv1.xy);
        c = bb_tex_layer(c, t, u_tex_blend[2], u_tex_flags[2]);
    }
    if (u_tex_count > 3) {
        vec4 t = (u_tex_flags[3] & 128) != 0 ? texture(u_cube3, bb_cube_dir(3))
                                           : texture(u_tex3, v_uv1.zw);
        c = bb_tex_layer(c, t, u_tex_blend[3], u_tex_flags[3]);
    }
    if (u_tex_count > 4) {
        vec4 t = (u_tex_flags[4] & 128) != 0 ? texture(u_cube4, bb_cube_dir(4))
                                           : texture(u_tex4, v_uv2.xy);
        c = bb_tex_layer(c, t, u_tex_blend[4], u_tex_flags[4]);
    }
    if (u_tex_count > 5) {
        vec4 t = (u_tex_flags[5] & 128) != 0 ? texture(u_cube5, bb_cube_dir(5))
                                           : texture(u_tex5, v_uv2.zw);
        c = bb_tex_layer(c, t, u_tex_blend[5], u_tex_flags[5]);
    }
    if (u_tex_count > 6) {
        vec4 t = (u_tex_flags[6] & 128) != 0 ? texture(u_cube6, bb_cube_dir(6))
                                           : texture(u_tex6, v_uv3.xy);
        c = bb_tex_layer(c, t, u_tex_blend[6], u_tex_flags[6]);
    }
    if (u_tex_count > 7) {
        vec4 t = (u_tex_flags[7] & 128) != 0 ? texture(u_cube7, bb_cube_dir(7))
                                           : texture(u_tex7, v_uv3.zw);
        c = bb_tex_layer(c, t, u_tex_blend[7], u_tex_flags[7]);
    }
    return c;
}
)glsl";

// ---- Gemeinsamer Nebelteil (BUG-191) ----
//
// Wie der Texturteil zwischen Kopf und main() von TEXTURED und LIT gesetzt;
// beide Koepfe deklarieren u_fx vorher.
//
// Am Original gemessen (2026-10-03): linear, Anteil (far - d) / (far - near),
// d ist der Abstand eben entlang der Blickachse, nicht der Abstand zur
// Kamera. Bei near == far kein Nebel bis near. EntityFX 8 schaltet ihn ab.
//
// Bewusst anders als das Original:
// - je Bildpunkt statt je Vertex (Rendering-Leitlinie);
// - in der Parallelprojektion die echte Tiefe. Direct3D nimmt dort die
//   Z-Puffer-Tiefe 0..1, der Nebel faellt praktisch weg;
// - u_fog_color setzt RenderWorld je Flaeche: additiv gemischte Flaechen
//   verblassen nach Schwarz, multiplizierte nach Weiss - sie verschwinden im
//   Nebel, statt in seiner Farbe zu leuchten (bb_mesh.h).
static constexpr const char* BB_GLSL_FOG_FRAG = R"glsl(
uniform int  u_fog_mode;    // 1 = linear, sonst aus
uniform vec2 u_fog_range;   // near, far
uniform vec3 u_fog_color;
uniform int  u_proj_ortho;
uniform vec2 u_clip;        // CameraRange, fuer die Tiefe der Parallelprojektion

vec3 bb_fog(vec3 c) {
    if (u_fog_mode != 1 || (u_fx & 8) != 0) return c;
    float d = (u_proj_ortho != 0) ? mix(u_clip.x, u_clip.y, gl_FragCoord.z)
                                  : 1.0 / gl_FragCoord.w;
    float n = u_fog_range.x;
    float f = u_fog_range.y;
    float k = (f != n) ? clamp((f - d) / (f - n), 0.0, 1.0)
                       : (d > n ? 0.0 : 1.0);
    return mix(u_fog_color, c, k);
}
)glsl";

// ---- TEXTURED ----
//
// Ohne Licht zeichnet RenderWorld mit diesem Shader. Bei u_tex_count == 0
// bleibt genau u_color uebrig, das Bild ist also dasselbe wie mit UNLIT.

static constexpr const char* BB_GLSL_TEXTURED_VERT = R"glsl(
#version 330 core
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_normal;   // nur fuer die Sphere-Map (BUG-130)
layout(location = 2) in vec2 a_uv;
layout(location = 3) in vec4 a_color;
layout(location = 4) in vec2 a_uv1;
uniform mat4 u_mvp;
uniform mat4 u_model;
out vec3 v_pos;      // fuer die Cube-Map (BUG-263)
out vec3 v_normal;
out vec4 v_color;
)glsl";

static constexpr const char* BB_GLSL_TEXTURED_VERT_MAIN = R"glsl(
void main() {
    v_color = a_color;
    v_pos    = (u_model * vec4(a_pos, 1.0)).xyz;
    v_normal = mat3(u_model) * a_normal;
    bb_tex_vert(a_uv, a_uv1, v_normal);
    gl_Position = u_mvp * vec4(a_pos, 1.0);
}
)glsl";

static constexpr const char* BB_GLSL_TEXTURED_FRAG = R"glsl(
#version 330 core
uniform vec4 u_color;
uniform int  u_fx;
in vec3 v_pos;
in vec3 v_normal;
in vec4 v_color;
)glsl";

static constexpr const char* BB_GLSL_TEXTURED_FRAG_MAIN = R"glsl(
out vec4 frag_color;
void main() {
    // FX 2: Vertexfarbe statt Entityfarbe, FX 32: Vertexalpha dazu.
    vec4 base = u_color;
    if ((u_fx & 2)  != 0) base.rgb = v_color.rgb;
    if ((u_fx & 32) != 0) base.a  *= v_color.a;
    frag_color = clamp(bb_tex_apply(base), 0.0, 1.0);
    frag_color.rgb = bb_fog(frag_color.rgb);
}
)glsl";

// ---- LIT (Blinn-Phong, up to 8 lights) ----
//
// Light types: 0 = directional (u_light_pos is direction, pointing away from surface),
//              1 = point       (u_light_pos is world position, u_light_range = LightRange;
//                               attenuation range/distance like Direct3D, BUG-91)
//              2 = spot        (like point, plus the cone)
//
// Directional diffuse is computed per fragment; point/spot diffuse and all
// specular per vertex, as the original's fixed pipeline does (BUG-66, BUG-91).
//
// All colour uniforms (u_ambient, u_light_color) are pre-normalised to [0, 1] by the caller.
// Normal transform uses mat3(u_model): correct for rotation and uniform-scale transforms.
// When u_light_count == 0 the loop is skipped and the result is ambient-only (= effective unlit).

static constexpr const char* BB_GLSL_LIT_VERT = R"glsl(
#version 330 core
layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec2 a_uv;
layout(location = 3) in vec4 a_color;
layout(location = 4) in vec2 a_uv1;
uniform mat4 u_mvp;
uniform mat4 u_model;
out vec3 v_pos;
out vec3 v_normal;
// EntityFX 4 (flatshaded) braucht dieselbe Normale ohne Interpolation.
flat out vec3 v_normal_flat;
out vec4 v_color;

// Je Vertex (BUG-66, BUG-91): das Glanzlicht aller Lichter und das diffuse
// Licht von Punkt- und Spotlichtern.
uniform float u_shininess;
uniform vec3  u_view_pos;
uniform int   u_light_count;
uniform vec3  u_light_pos[8];
uniform vec3  u_light_color[8];
uniform float u_light_range[8];
uniform int   u_light_type[8];
// Spot (Typ 2): Kegelachse und die beiden Winkel als Kosinus des HALBwinkels.
uniform vec3  u_light_dir[8];
uniform float u_light_cos_inner[8];
uniform float u_light_cos_outer[8];
out vec3 v_spec;
flat out vec3 v_spec_flat;
out vec3 v_diff;
flat out vec3 v_diff_flat;
// Zweiseitiges Licht (glTF doubleSided, BUG-229): dieselben Werte fuer die
// Rueckseite, mit umgedrehter Normale gerechnet.
uniform int u_twolight;
out vec3 v_spec_back;
flat out vec3 v_spec_back_flat;
out vec3 v_diff_back;
flat out vec3 v_diff_back_flat;
)glsl";

static constexpr const char* BB_GLSL_LIT_VERT_MAIN = R"glsl(
void main() {
    vec4 wp  = u_model * vec4(a_pos, 1.0);
    v_pos    = wp.xyz;
    v_normal = mat3(u_model) * a_normal;
    v_normal_flat = v_normal;
    v_color  = a_color;
    bb_tex_vert(a_uv, a_uv1, v_normal);
    gl_Position = u_mvp * vec4(a_pos, 1.0);

    // Das Original rechnet das Licht in der festen Direct3D-7-Pipeline je
    // Vertex und interpoliert es. Je Vertex stehen hier:
    //
    // - das Glanzlicht aller Lichter (BUG-66). Das Material setzt gxScene aus
    //   EntityShininess s: Staerke min(s,1), Exponent s*128; das Licht hat
    //   immer weisses Glanzlicht (gxLight: dcvSpecular = 1, LightColor schreibt
    //   nur dcvDiffuse). Der Exponent ist bei 128 gedeckelt - gemessen: s=2
    //   sieht aus wie s=1. Das Ergebnis wird nach Textur und Farbe ADDIERT.
    //
    // - das diffuse Licht von Punkt- und Spotlichtern (BUG-91). gxLight setzt
    //   dvAttenuation1 = 1/range und laesst die beiden anderen Faktoren auf 0,
    //   Direct3D teilt also durch d/range: Abschwaechung range/Abstand, nach
    //   oben offen. Bis dahin stand hier 1 - Abstand/range, je Bildpunkt -
    //   gemessen dunkler bis schwarz (Wuerfel bei range 2: 0 statt 55), und auf
    //   grossen Flaechen ein Lichtfleck, wo das Original die weit entfernten
    //   Ecken interpoliert und gleichmaessig dunkel bleibt (16 statt 255).
    //
    // Das diffuse Licht eines Richtungslichts bleibt im Fragment; auf ebenen
    // Flaechen ist das dasselbe.
    vec3 spec  = vec3(0.0);
    vec3 diffv = vec3(0.0);
    vec3 specb = vec3(0.0);
    vec3 diffb = vec3(0.0);
    vec3  N     = normalize(v_normal);
    vec3  V     = normalize(u_view_pos - wp.xyz);
    float power = min(u_shininess * 128.0, 128.0);
    float t     = min(u_shininess, 1.0);
    for (int i = 0; i < u_light_count; ++i) {
        vec3  L;
        float atten = 1.0;
        if (u_light_type[i] == 0) {
            L = normalize(u_light_pos[i]);
        } else {
            vec3  delta = u_light_pos[i] - wp.xyz;
            float dist  = length(delta);
            L = (dist > 0.0001) ? delta / dist : vec3(0.0, 1.0, 0.0);
            float r = u_light_range[i];
            atten = (r > 0.0) ? r / max(dist, 0.0001) : 1.0;
            if (u_light_type[i] == 2) {
                // Spot: Winkel zwischen Kegelachse und der Richtung zur
                // Oberflaeche. Innerhalb des inneren Winkels volle Helligkeit,
                // dazwischen weicher Uebergang, ausserhalb nichts.
                float cd = dot(normalize(u_light_dir[i]), -L);
                float ci = u_light_cos_inner[i];
                float co = u_light_cos_outer[i];
                atten *= (ci > co) ? clamp((cd - co) / (ci - co), 0.0, 1.0)
                                   : step(co, cd);
            }
            diffv += max(dot(N, L), 0.0) * u_light_color[i] * atten;
            if (u_twolight != 0) diffb += max(dot(-N, L), 0.0) * u_light_color[i] * atten;
        }
        if (u_shininess > 0.001) {
            vec3 H = normalize(L + V);
            spec += vec3(t * pow(max(dot(N, H), 0.0), power) * atten);
            if (u_twolight != 0) specb += vec3(t * pow(max(dot(-N, H), 0.0), power) * atten);
        }
    }
    v_spec      = spec;
    v_spec_flat = spec;
    v_diff      = diffv;
    v_diff_flat = diffv;
    v_spec_back      = specb;
    v_spec_back_flat = specb;
    v_diff_back      = diffb;
    v_diff_back_flat = diffb;
}
)glsl";

static constexpr const char* BB_GLSL_LIT_FRAG = R"glsl(
#version 330 core
in vec3 v_pos;
in vec3 v_normal;

uniform vec4  u_color;
uniform vec3  u_ambient;

// Hier nur noch fuer Richtungslichter gebraucht; Punkt und Spot rechnet der
// Vertex-Shader (BUG-91).
uniform int   u_light_count;
uniform vec3  u_light_pos[8];
uniform vec3  u_light_color[8];
uniform int   u_light_type[8];

uniform int   u_fx;          // EntityFX (3D-10)
flat in vec3  v_normal_flat;
in vec4       v_color;
in vec3       v_spec;        // Glanzlicht je Vertex (BUG-66)
flat in vec3  v_spec_flat;
in vec3       v_diff;        // Punkt- und Spotlicht je Vertex (BUG-91)
flat in vec3  v_diff_flat;
uniform int   u_twolight;    // zweiseitiges Licht (BUG-229)
in vec3       v_spec_back;
flat in vec3  v_spec_back_flat;
in vec3       v_diff_back;
flat in vec3  v_diff_back_flat;
)glsl";

static constexpr const char* BB_GLSL_LIT_FRAG_MAIN = R"glsl(
out vec4 frag_color;

void main() {
    // FX 2: Vertexfarbe statt Entityfarbe, FX 32: Vertexalpha dazu. Das
    // Original nennt Bit 32 FX_VERTEXALPHA (blitz3d/brush.cpp) - bis 3D-15
    // hat es bei uns nur das Blending eingeschaltet, weil es gar keine
    // Vertexalpha gab.
    vec4 base = u_color;
    if ((u_fx & 2)  != 0) base.rgb = v_color.rgb;
    if ((u_fx & 32) != 0) base.a  *= v_color.a;

    // EntityFX 1 (full-bright): weder Lichter noch Umgebungslicht. Gemessen:
    // die Flaeche zeigt genau die Entityfarbe, auch bei gesetztem
    // AmbientLight.
    if ((u_fx & 1) != 0) {
        frag_color = clamp(bb_tex_apply(base), 0.0, 1.0);
        frag_color.rgb = bb_fog(frag_color.rgb);
        return;
    }

    // EntityFX 4 (flatshaded): dieselbe Normale fuer das ganze Dreieck.
    vec3 N      = normalize(((u_fx & 4) != 0) ? v_normal_flat : v_normal);
    vec3 result = u_ambient + (((u_fx & 4) != 0) ? v_diff_flat : v_diff);
    // Zweiseitiges Licht (glTF doubleSided, BUG-229): die Rueckseite mit
    // umgedrehter Normale; Punkt-, Spot- und Glanzlicht hat der Vertex-Shader
    // fuer sie schon gerechnet. FX 16 allein dreht nichts um, wie im Original.
    bool back = (u_twolight != 0) && !gl_FrontFacing;
    if (back) {
        N      = -N;
        result = u_ambient + (((u_fx & 4) != 0) ? v_diff_back_flat : v_diff_back);
    }

    // Richtungslichter: u_light_pos ist die Richtung zum Licht.
    for (int i = 0; i < u_light_count; ++i) {
        if (u_light_type[i] != 0) continue; // Punkt/Spot: v_diff (BUG-91)
        vec3 L = normalize(u_light_pos[i]);
        result += max(dot(N, L), 0.0) * u_light_color[i];
    }

    // Geklemmt wird **nach** der Multiplikation mit der Entityfarbe, nicht
    // davor. Am Original gemessen: Farbe 255,128,0 mit einem vollen Licht und
    // Umgebungslicht 64,32,16 ergibt 255,144,0 - der Gruenanteil steigt also
    // ueber 128 hinaus. Mit der umgekehrten Reihenfolge waere es 128
    // geblieben.
    //
    // Die Texturen kommen erst **danach**, wie in der festen Pipeline: dort
    // ist das beleuchtete Ergebnis die Vertexfarbe, schon auf 1 begrenzt, und
    // die Texturstufen verrechnen sie mit der Textur. Am Original gemessen
    // (BUG-173): Textur 100,150,200 unter Umgebungslicht 128 plus vollem
    // Richtungslicht bleibt 100,150,200; bei uns wurde sie 150,225,255, weil
    // die Textur vor dem Begrenzen mit dem Licht multipliziert wurde. In der
    // BirdDemo waren besonnte Flaechen so 13 % zu hell.
    //
    // Das Glanzlicht kommt aus dem Vertex-Shader und wird danach addiert, wie
    // die feste Pipeline es nach den Texturstufen tut (BUG-66). Bis dahin
    // rechnete dieses Fragment es selbst, je Bildpunkt und mit der Entityfarbe
    // multipliziert: Wuerfel 64,64,64 bei Shininess 1 gab 128 statt 75.
    vec4 lit  = bb_tex_apply(vec4(clamp(result * base.rgb, 0.0, 1.0), base.a));
    vec3 spec = ((u_fx & 4) != 0) ? v_spec_flat : v_spec;
    if (back) spec = ((u_fx & 4) != 0) ? v_spec_back_flat : v_spec_back;
    frag_color = vec4(bb_fog(clamp(lit.rgb + spec, 0.0, 1.0)), lit.a);
}
)glsl";

// ============================================================
// Global shader instances
// ============================================================

inline bb_Shader_* bb_shader_unlit_    = nullptr;
inline bb_Shader_* bb_shader_textured_ = nullptr;
inline bb_Shader_* bb_shader_lit_      = nullptr;
inline bb_Shader_* bb_shader_active_   = nullptr;
inline bool        bb_shaders_ready_   = false;

// Nebel der Kamera, die gerade zeichnet (BUG-191). RenderWorld fuellt ihn je
// Kamera, bb_render_meshes_ setzt daraus u_fog_color je Flaeche.
struct bb_FogState_ {
  bool  on = false;
  float rgb[3] = { 0, 0, 0 };   // 0..1
};
inline bb_FogState_ bb_fog_;

// ============================================================
// Bind
// ============================================================

inline void bb_shader_bind_(bb_Shader_* s) {
  if (s == bb_shader_active_) return;
  bb_shader_active_ = s;
  glUseProgram(s ? s->program : 0);
}

// ============================================================
// Uniform setters
// ============================================================

inline void bb_shader_uniform_i(bb_Shader_* s, const char* n, int v) {
  GLint l = s->loc(n); if (l >= 0) glUniform1i(l, v);
}
inline void bb_shader_uniform_f(bb_Shader_* s, const char* n, float v) {
  GLint l = s->loc(n); if (l >= 0) glUniform1f(l, v);
}
inline void bb_shader_uniform_v2(bb_Shader_* s, const char* n, float x, float y) {
  GLint l = s->loc(n); if (l >= 0) glUniform2f(l, x, y);
}
inline void bb_shader_uniform_v3(bb_Shader_* s, const char* n,
                                  float x, float y, float z) {
  GLint l = s->loc(n); if (l >= 0) glUniform3f(l, x, y, z);
}
inline void bb_shader_uniform_v4(bb_Shader_* s, const char* n,
                                  float x, float y, float z, float w) {
  GLint l = s->loc(n); if (l >= 0) glUniform4f(l, x, y, z, w);
}
inline void bb_shader_uniform_mat4(bb_Shader_* s, const char* n, const float* m) {
  GLint l = s->loc(n); if (l >= 0) glUniformMatrix4fv(l, 1, GL_FALSE, m);
}
inline void bb_shader_uniform_mat3(bb_Shader_* s, const char* n, const float* m) {
  GLint l = s->loc(n); if (l >= 0) glUniformMatrix3fv(l, 1, GL_FALSE, m);
}

// Array variants — for uploading light arrays in RenderWorld (3D-12).
inline void bb_shader_uniform_v3v(bb_Shader_* s, const char* n,
                                   int count, const float* v) {
  GLint l = s->loc(n); if (l >= 0) glUniform3fv(l, count, v);
}
inline void bb_shader_uniform_fv(bb_Shader_* s, const char* n,
                                  int count, const float* v) {
  GLint l = s->loc(n); if (l >= 0) glUniform1fv(l, count, v);
}
inline void bb_shader_uniform_iv(bb_Shader_* s, const char* n,
                                  int count, const int* v) {
  GLint l = s->loc(n); if (l >= 0) glUniform1iv(l, count, v);
}
inline void bb_shader_uniform_m3v(bb_Shader_* s, const char* n,
                                   int count, const float* v) {
  GLint l = s->loc(n); if (l >= 0) glUniformMatrix3fv(l, count, GL_FALSE, v);
}

// ============================================================
// Init (lazy — called once from bb_RenderWorld on the first frame)
// ============================================================

inline void bb_shaders_init_() {
  // Der gemeinsame Texturteil (3D-11) und im Fragment der Nebelteil
  // (BUG-191) werden zwischen Kopf und main() gesetzt.
  auto join = [](const char* head, const char* common, const char* body) {
    return std::string(head) + common + body;
  };
  const std::string tex_vert = join(BB_GLSL_TEXTURED_VERT, BB_GLSL_TEX_VERT,
                                    BB_GLSL_TEXTURED_VERT_MAIN);
  const std::string tex_frag = join(BB_GLSL_TEXTURED_FRAG,
                                    (std::string(BB_GLSL_TEX_FRAG) + BB_GLSL_FOG_FRAG).c_str(),
                                    BB_GLSL_TEXTURED_FRAG_MAIN);
  const std::string lit_vert = join(BB_GLSL_LIT_VERT, BB_GLSL_TEX_VERT,
                                    BB_GLSL_LIT_VERT_MAIN);
  const std::string lit_frag = join(BB_GLSL_LIT_FRAG,
                                    (std::string(BB_GLSL_TEX_FRAG) + BB_GLSL_FOG_FRAG).c_str(),
                                    BB_GLSL_LIT_FRAG_MAIN);

  bb_shader_unlit_    = bb_shader_compile_(BB_GLSL_UNLIT_VERT, BB_GLSL_UNLIT_FRAG);
  bb_shader_textured_ = bb_shader_compile_(tex_vert.c_str(), tex_frag.c_str());
  bb_shader_lit_      = bb_shader_compile_(lit_vert.c_str(), lit_frag.c_str());
  bb_shaders_ready_   = true;
  // Die Sampler einmal festlegen: Lage n liest Einheit n, ihre Cube-Map
  // Einheit 8+n. Auch unbenutzte zaehlen - zeigten zwei Samplerarten auf
  // dieselbe Einheit, verweigerte GL das Zeichnen.
  for (bb_Shader_* s : { bb_shader_textured_, bb_shader_lit_ }) {
    if (!s) continue;
    bb_shader_bind_(s);
    for (int n = 0; n < 8; ++n) {
      bb_shader_uniform_i(s, ("u_tex"  + std::to_string(n)).c_str(), n);
      bb_shader_uniform_i(s, ("u_cube" + std::to_string(n)).c_str(), 8 + n);
    }
  }
  if (bb_shader_unlit_ && bb_shader_textured_ && bb_shader_lit_)
    std::cerr << "[shader] UNLIT, TEXTURED, LIT compiled OK.\n";
  else
    std::cerr << "[shader] WARNING: one or more shaders failed to compile.\n";
}

// ============================================================
// Quit — free all GL program objects
// ============================================================

inline void bb_shader_quit_() {
  bb_gl_use_(); // BUG-63
  auto del = [](bb_Shader_*& s) {
    if (!s) return;
    if (s->program) glDeleteProgram(s->program);
    delete s;
    s = nullptr;
  };
  del(bb_shader_unlit_);
  del(bb_shader_textured_);
  del(bb_shader_lit_);
  bb_shader_active_ = nullptr;
  bb_shaders_ready_ = false;
}

// Register into bb_shader_quit_hook_ (declared in bb_sdl.h).
// Cleanup must run while the GL context is still alive (before bb_gl_quit_hook_).
extern void (*bb_shader_quit_hook_)();
inline const bool bb_shader_hook_reg_ = (bb_shader_quit_hook_ = bb_shader_quit_, true);
// Bei einem Moduswechsel ebenso: RenderWorld uebersetzt sie danach im neuen
// Kontext (BUG-230).
extern void (*bb_gl_ctx_lost_hook_)();
inline const bool bb_shader_ctx_hook_reg_ = (bb_gl_ctx_lost_hook_ = bb_shader_quit_, true);

#endif // BB_SHADER_H
