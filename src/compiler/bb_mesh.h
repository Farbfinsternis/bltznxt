#ifndef BB_MESH_H
#define BB_MESH_H

// Primitive Mesh Entities (3D-09).
//
// Provides bb_MeshEntity_ (entity with one or more bb_MeshData_ surfaces),
// four generator functions (cube, sphere, cylinder, cone), and the matching
// Blitz3D commands: CreateCube, CreateSphere, CreateCylinder, CreateCone,
// MeshWidth/Height/Depth.
//
// RenderWorld integration: bb_render_meshes_() is called from bb_graphics3d.h
// inside the per-camera loop after view/proj matrices are built.

#include "bb_entity_core.h"
#include "bb_mesh_core.h"
#include "bb_texture.h"
#include "bb_sprite.h"
#include "bb_md2.h"
#include "bb_animation.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cfloat>
#include <map>

// ============================================================
// bb_MeshEntity_ — entity with surfaces (one MeshData per surface)
// ============================================================

// Die Flaechen liegen hinter einem geteilten Zeiger, weil CopyEntity im
// Original die Geometrie *teilt* statt sie zu vervielfaeltigen: dort haelt
// MeshModel einen refgezaehlten `rep`, und der Kopierkonstruktor uebernimmt
// ihn, statt ihn zu kopieren (`blitz3d/meshmodel.cpp:167`). Am Original
// gemessen (2026-09-11): nach `RotateMesh original` liegt der erste Vertex
// der **Kopie** bei +1 statt -1, und ein `ScaleMesh` auf die Kopie bewegt
// umgekehrt auch das Original. Deshalb trennt CopyMesh (tiefe Kopie) und
// CopyEntity (geteilte Flaechen) sich hier, nicht nur dem Namen nach.
struct bb_MeshRep_ {
  std::vector<bb_MeshData_> surfaces;  // each surface = one draw call

  // Der Dreiecksbaum fuer Kollisionen und Picking (bb_collision.h baut ihn,
  // hier liegt er nur). `stamp` haelt fest, zu welchem Stand der Geometrie
  // er gehoert.
  std::shared_ptr<void>  collider;
  unsigned long long     collider_stamp = 0;

  // Huellbox fuer den Sichtkegel-Test (MeshModel::getBox), nach demselben
  // Stand der Geometrie neu gerechnet wie der Dreiecksbaum. Der Startwert
  // passt zu keinem Stand: auch ein geladenes Netz, dessen Flaechen noch den
  // Stempel 0 tragen, bekommt beim ersten Zeichnen seine Box.
  float                  box[6] = { 0, 0, 0, 0, 0, 0 };  // min x,y,z, max x,y,z
  bool                   box_empty = true;
  unsigned long long     box_stamp = ~0ULL;

  // MeshCullBox (BUG-195): eine feste Box fuer den Sichtkegeltest statt der
  // gerechneten, wie MeshModel::Rep::cullBox. Leer heisst "nicht gesetzt" -
  // Box(a,b) des Originals ordnet nicht, eine negative Breite ergibt also
  // eine leere Box und damit wieder die gerechnete (getCullBox).
  float                  cull[6] = { 0, 0, 0, -1, -1, -1 };
  bool cull_set() const { return !(cull[3] < cull[0] || cull[4] < cull[1] || cull[5] < cull[2]); }

  // Juengster Stempel der Flaechen (bb_mesh_geom_version_): daran sehen Box
  // und Dreiecksbaum, ob *dieses* Netz sich geaendert hat.
  unsigned long long geom() const {
    unsigned long long g = 0;
    for (const auto& s : surfaces) if (s.geom > g) g = s.geom;
    return g;
  }

  // Ruhelagen der Knochen (3D-19, MeshModel::Rep::bone_tforms): je Knochen
  // der Kehrwert seiner Weltlage beim Laden. Teilen sich alle Kopien.
  std::vector<std::array<float, 16>> bone_inv;

  ~bb_MeshRep_() {
    for (auto& s : surfaces) bb_mesh_free_gpu_(&s);
  }
};

struct bb_MeshEntity_ : bb_Entity_ {
  std::shared_ptr<bb_MeshRep_> rep = std::make_shared<bb_MeshRep_>();

  std::vector<bb_MeshData_>&       surfaces()       { return rep->surfaces; }
  const std::vector<bb_MeshData_>& surfaces() const { return rep->surfaces; }

  // Mit Knochen (3D-19): die Vertices folgen beim Zeichnen den Entities im
  // Animator, gewichtet, und stehen danach im Weltraum. `skinned` sind die
  // so bewegten Flaechen dieser einen Entity - jede Kopie hat ihre eigene
  // Haltung, der `rep` bleibt die Ruhelage.
  bool                      boned = false;
  std::vector<bb_MeshData_> skinned;
  // Die Knochen in der Reihenfolge von bone_inv, wenn sie nicht die Liste
  // des eigenen Animators sind: bei glTF sitzt der Animator an der Wurzel,
  // und die Gelenke haengen irgendwo im Baum (3D-24). [0] ist das Netz.
  std::vector<int>          bones;

  ~bb_MeshEntity_() override {
    for (auto& s : skinned) bb_mesh_free_gpu_(&s);
  }

  bb_EntityKind_ kind() const override { return bb_EntityKind_::Mesh; }

  // Der Klon teilt den `rep`, kopiert aber den Entity-Teil (Lage, Name,
  // Aussehen) fuer sich - genau wie MeshModel::MeshModel(const MeshModel&).
  // Mit Knochen bleibt die Kopie beknocht; ihr Animator (von CopyEntity
  // nachgebaut) bewegt die kopierten Knochen.
  std::unique_ptr<bb_Entity_> clone() const override {
    auto c = std::make_unique<bb_MeshEntity_>();
    bb_entity_copy_fields_(*c, *this);
    c->rep = rep;
    c->boned = boned;
    c->bones = bones;
    return c;
  }

  // Knochen, die mitkopiert wurden, durch ihre Kopie ersetzen; [0] ist die
  // Kopie selbst. Knochen ausserhalb der Kopie bleiben die des Originals.
  void after_copy(unsigned long long stamp) override {
    if (bones.empty()) return;
    bones[0] = handle;
    for (size_t k = 1; k < bones.size(); ++k) {
      const bb_Entity_* b = bb_entity_get_(bones[k]);
      const bb_Entity_* c = b ? bb_entity_get_(b->lastCopy) : nullptr;
      if (c && c->seq > stamp) bones[k] = c->handle;
    }
  }
};

// Downcast helper
static inline bb_MeshEntity_* bb_mesh_ent_(int h) {
  bb_Entity_* e = bb_entity_get_(h);
  if (!e || e->kind() != bb_EntityKind_::Mesh) return nullptr;
  return static_cast<bb_MeshEntity_*>(e);
}

// debugMesh (BUG-170): Sprite und MD2 sind Models, aber keine Meshes.
static inline bb_MeshEntity_* bb_mesh_chk_(int h) {
  if (bb_ent_chk_(h)->kind() != bb_EntityKind_::Mesh)
    bb_RuntimeError("Entity is not a mesh");
  return bb_mesh_ent_(h);
}

// ============================================================
// Helper: push a single triangle's worth of vertex data.
// Appends 3 vertices (each BB_VF floats) and 3 indices.
// ============================================================

static inline void bb_mesh_push_tri_(bb_MeshData_& m,
    float x0,float y0,float z0, float nx0,float ny0,float nz0, float u0,float v0,
    float x1,float y1,float z1, float nx1,float ny1,float nz1, float u1,float v1,
    float x2,float y2,float z2, float nx2,float ny2,float nz2, float u2,float v2) {
  unsigned int base = static_cast<unsigned int>(m.vertices.size() / BB_VF);
  bb_vert_push_(m, x0,y0,z0, nx0,ny0,nz0, u0,v0);
  bb_vert_push_(m, x1,y1,z1, nx1,ny1,nz1, u1,v1);
  bb_vert_push_(m, x2,y2,z2, nx2,ny2,nz2, u2,v2);
  m.indices.push_back(base);
  m.indices.push_back(base+1);
  m.indices.push_back(base+2);
}

// Push a quad as two triangles (shared flat normal, simple UV)
static inline void bb_mesh_push_quad_(bb_MeshData_& m,
    float x0,float y0,float z0, float u0,float v0,
    float x1,float y1,float z1, float u1,float v1,
    float x2,float y2,float z2, float u2,float v2,
    float x3,float y3,float z3, float u3,float v3,
    float nx,float ny,float nz) {
  unsigned int base = static_cast<unsigned int>(m.vertices.size() / BB_VF);
  bb_vert_push_(m, x0,y0,z0, nx,ny,nz, u0,v0);
  bb_vert_push_(m, x1,y1,z1, nx,ny,nz, u1,v1);
  bb_vert_push_(m, x2,y2,z2, nx,ny,nz, u2,v2);
  bb_vert_push_(m, x3,y3,z3, nx,ny,nz, u3,v3);
  m.indices.push_back(base);   m.indices.push_back(base+1); m.indices.push_back(base+2);
  m.indices.push_back(base);   m.indices.push_back(base+2); m.indices.push_back(base+3);
}

// ============================================================
// bb_gen_cube_ — unit cube [-1,+1] on each axis, 6 quads
// ============================================================

// Die 24 Vertices stehen hier Zeile fuer Zeile so, wie das Original sie
// meldet - Reihenfolge der Flaechen, Reihenfolge der Ecken, Normalen und
// Texturkoordinaten (BUG-65, gemessen ueber GetSurface und die
// Vertex-Getter, siehe Buglist). Jede Flaeche laeuft von der oberen linken
// Ecke im Uhrzeigersinn: (0,0), (1,0), (1,1), (0,1).
//
// Die Dreiecke laufen wie im Original: TriangleVertex meldet (0,1,2) und
// (0,2,3). Bis 2026-09-17 liefen sie hier andersherum, um eine falsch
// gesetzte Vorderseite im Renderer auszugleichen (BUG-126, siehe
// bb_RenderWorld). Die Vertextabelle selbst stimmt Zahl fuer Zahl.
static inline bb_MeshData_ bb_gen_cube_() {
  bb_MeshData_ m;

  struct Ecke { float x, y, z, u, v; };
  struct Flaeche { float nx, ny, nz; Ecke e[4]; };
  static const Flaeche flaechen[6] = {
    { 0,0,-1, { {-1, 1,-1, 0,0}, { 1, 1,-1, 1,0}, { 1,-1,-1, 1,1}, {-1,-1,-1, 0,1} } },
    { 1,0, 0, { { 1, 1,-1, 0,0}, { 1, 1, 1, 1,0}, { 1,-1, 1, 1,1}, { 1,-1,-1, 0,1} } },
    { 0,0, 1, { { 1, 1, 1, 0,0}, {-1, 1, 1, 1,0}, {-1,-1, 1, 1,1}, { 1,-1, 1, 0,1} } },
    {-1,0, 0, { {-1, 1, 1, 0,0}, {-1, 1,-1, 1,0}, {-1,-1,-1, 1,1}, {-1,-1, 1, 0,1} } },
    { 0,1, 0, { {-1, 1, 1, 0,0}, { 1, 1, 1, 1,0}, { 1, 1,-1, 1,1}, {-1, 1,-1, 0,1} } },
    { 0,-1,0, { {-1,-1,-1, 0,0}, { 1,-1,-1, 1,0}, { 1,-1, 1, 1,1}, {-1,-1, 1, 0,1} } },
  };

  for (const Flaeche& f : flaechen) {
    const unsigned base = static_cast<unsigned>(m.vertices.size() / BB_VF);
    for (const Ecke& e : f.e)
      bb_vert_push_(m, e.x, e.y, e.z, f.nx, f.ny, f.nz, e.u, e.v);
    m.indices.push_back(base);     m.indices.push_back(base + 1);
    m.indices.push_back(base + 2);
    m.indices.push_back(base);     m.indices.push_back(base + 2);
    m.indices.push_back(base + 3);
  }

  m.dirty = true;
  return m;
}

// ============================================================
// Kugel, Zylinder, Kegel - nach MeshUtil::createSphere/createCylinder/
// createCone (blitz3d/meshutil.cpp) und am Original Vertex fuer Vertex
// gemessen (BUG-69, BUG-93, BUG-133, 2026-09-17).
//
// Die Winkel rechnen mit denselben float-Konstanten wie geom.h, und die
// Richtungen entstehen wie dort aus rotationMatrix(pitch,yaw,0).k bzw.
// yawMatrix(yaw).k. Beide zeigen bei yaw=0 nach +z und laufen mit wachsendem
// yaw nach -x.
//
// Die Segmentzahl pruefte das Original nur im Debug-Modus (Kugel 2..100,
// Zylinder und Kegel 3..100, sonst "Illegal number of segments"). Hier wird
// nach unten auf dieselbe Grenze angehoben, damit kein ungueltiger Index
// entsteht; nach oben gibt es keine Grenze.
// ============================================================

static const float bb_geom_pi_     = 3.14159265359f;
static const float bb_geom_twopi_  = bb_geom_pi_ * 2.0f;
static const float bb_geom_halfpi_ = bb_geom_pi_ * .5f;

// rotationMatrix(p,y,0).k = yawMatrix(y) * pitchMatrix(p).k, ausmultipliziert
// in der Reihenfolge von Matrix::operator*(Vector) - damit auch die
// Vorzeichen der Nullen dieselben sind.
static inline void bb_geom_rot_k_(float pitch, float yaw, float* o) {
  const float vx = 0.0f, vy = -sinf(pitch), vz = cosf(pitch);
  const float cy = cosf(yaw), sy = sinf(yaw);
  // yawMatrix: i=(cy,0,sy) j=(0,1,0) k=(-sy,0,cy)
  o[0] = cy * vx + 0.0f * vy + (-sy) * vz;
  o[1] = 0.0f * vx + 1.0f * vy + 0.0f * vz;
  o[2] = sy * vx + 0.0f * vy + cy * vz;
}

static inline void bb_geom_vert_(bb_MeshData_& m, float x, float y, float z,
                                 float nx, float ny, float nz, float u, float v) {
  bb_vert_push_(m, x, y, z, nx, ny, nz, u, v);
}

static inline void bb_geom_tri_(bb_MeshData_& m, int a, int b, int c) {
  m.indices.push_back(static_cast<unsigned>(a));
  m.indices.push_back(static_cast<unsigned>(b));
  m.indices.push_back(static_cast<unsigned>(c));
}

// Eine Flaeche: h_segs Vertices am Nordpol (je einer pro Segment, damit jedes
// Poldreieck sein eigenes u hat), v_segs-1 Ringe mit h_segs+1 Vertices (die
// Naht doppelt), h_segs Vertices am Suedpol. Normale = Position.
static inline bb_MeshData_ bb_gen_sphere_(int segs) {
  if (segs < 2) segs = 2;
  const int h_segs = segs * 2, v_segs = segs;
  bb_MeshData_ m;

  for (int k = 0; k < h_segs; ++k)
    bb_geom_vert_(m, 0, 1, 0, 0, 1, 0, (k + .5f) / h_segs, 0);
  for (int k = 1; k < v_segs; ++k) {
    const float pitch = k * bb_geom_pi_ / v_segs - bb_geom_halfpi_;
    for (int j = 0; j <= h_segs; ++j) {
      const float yaw = (j % h_segs) * bb_geom_twopi_ / h_segs;
      float p[3];
      bb_geom_rot_k_(pitch, yaw, p);
      bb_geom_vert_(m, p[0], p[1], p[2], p[0], p[1], p[2],
                    float(j) / float(h_segs), float(k) / float(v_segs));
    }
  }
  for (int k = 0; k < h_segs; ++k)
    bb_geom_vert_(m, 0, -1, 0, 0, -1, 0, (k + .5f) / h_segs, 1);

  for (int k = 0; k < h_segs; ++k)
    bb_geom_tri_(m, k, k + h_segs + 1, k + h_segs);
  for (int k = 1; k < v_segs - 1; ++k) {
    for (int j = 0; j < h_segs; ++j) {
      const int a = k * (h_segs + 1) + j - 1;
      bb_geom_tri_(m, a, a + 1, a + 1 + h_segs + 1);
      bb_geom_tri_(m, a, a + 1 + h_segs + 1, a + h_segs + 1);
    }
  }
  for (int k = 0; k < h_segs; ++k) {
    const int a = (h_segs + 1) * (v_segs - 1) + k - 1;
    bb_geom_tri_(m, a, a + 1, a + 1 + h_segs);
  }

  m.dirty = true;
  return m;
}

// Mantel: je Segmentkante ein Vertex oben und einer unten, die Naht doppelt.
// Deckel (solid): eigene Flaeche, je Segment ein Vertex oben und einer unten,
// beide Faecher ab Vertex 0 bzw. 1.
static inline std::vector<bb_MeshData_> bb_gen_cylinder_(int segs, bool solid) {
  if (segs < 3) segs = 3;
  std::vector<bb_MeshData_> out(solid ? 2 : 1);

  bb_MeshData_& s = out[0];
  for (int k = 0; k <= segs; ++k) {
    const float yaw = (k % segs) * bb_geom_twopi_ / segs;
    float p[3];
    bb_geom_rot_k_(0.0f, yaw, p);
    const float u = float(k) / segs;
    bb_geom_vert_(s, p[0], 1, p[2], p[0], 0, p[2], u, 0);
    bb_geom_vert_(s, p[0], -1, p[2], p[0], 0, p[2], u, 1);
  }
  for (int k = 0; k < segs; ++k) {
    const int a = k * 2;
    bb_geom_tri_(s, a, a + 2, a + 3);
    bb_geom_tri_(s, a, a + 3, a + 1);
  }
  s.dirty = true;
  if (!solid) return out;

  bb_MeshData_& c = out[1];
  for (int k = 0; k < segs; ++k) {
    const float yaw = k * bb_geom_twopi_ / segs;
    float p[3];
    bb_geom_rot_k_(0.0f, yaw, p);
    const float u = p[0] * .5f + .5f, v = p[2] * .5f + .5f;
    bb_geom_vert_(c, p[0], 1, p[2], 0, 1, 0, u, v);
    bb_geom_vert_(c, p[0], -1, p[2], 0, -1, 0, u, v);
  }
  for (int k = 2; k < segs; ++k) {
    bb_geom_tri_(c, 0, k * 2, (k - 1) * 2);
    bb_geom_tri_(c, 1, (k - 1) * 2 + 1, k * 2 + 1);
  }
  c.dirty = true;
  return out;
}

// Mantel: segs Spitzenvertices (je Segment eigenes u), segs+1 Randvertices mit
// waagerechter Normale. Boden (solid): eigene Flaeche, Normalen wie der Rand
// des Mantels - so steht es im Original, nicht (0,-1,0).
static inline std::vector<bb_MeshData_> bb_gen_cone_(int segs, bool solid) {
  if (segs < 3) segs = 3;
  std::vector<bb_MeshData_> out(solid ? 2 : 1);

  bb_MeshData_& s = out[0];
  for (int k = 0; k < segs; ++k)
    bb_geom_vert_(s, 0, 1, 0, 0, 1, 0, (k + .5f) / segs, 0);
  for (int k = 0; k <= segs; ++k) {
    const float yaw = (k % segs) * bb_geom_twopi_ / segs;
    const float x = -sinf(yaw), z = cosf(yaw);    // yawMatrix(yaw).k
    bb_geom_vert_(s, x, -1, z, x, 0, z, float(k) / segs, 1);
  }
  for (int k = 0; k < segs; ++k)
    bb_geom_tri_(s, k, k + segs + 1, k + segs);
  s.dirty = true;
  if (!solid) return out;

  bb_MeshData_& b = out[1];
  for (int k = 0; k < segs; ++k) {
    const float yaw = k * bb_geom_twopi_ / segs;
    const float x = -sinf(yaw), z = cosf(yaw);
    bb_geom_vert_(b, x, -1, z, x, 0, z, x * .5f + .5f, z * .5f + .5f);
  }
  for (int k = 2; k < segs; ++k)
    bb_geom_tri_(b, 0, k - 1, k);
  b.dirty = true;
  return out;
}

// ============================================================
// Create commands
// ============================================================

static inline int bb_mesh_create_(std::vector<bb_MeshData_> surfs, int parent) {
  auto ent = std::make_unique<bb_MeshEntity_>();
  for (auto& s : surfs) ent->surfaces().push_back(std::move(s));
  return bb_entity_register_(std::move(ent), parent);
}

static inline int bb_mesh_create_(bb_MeshData_ surf, int parent) {
  std::vector<bb_MeshData_> v;
  v.push_back(std::move(surf));
  return bb_mesh_create_(std::move(v), parent);
}

int bb_CreateCube(int parent) {
  return bb_mesh_create_(bb_gen_cube_(), parent);
}

int bb_CreateSphere(int segs, int parent) {
  return bb_mesh_create_(bb_gen_sphere_(segs), parent);
}

// Der zweite Parameter heisst im Original `solid` und steht auf 1: mit 0
// fehlen die Deckel. Bis 2026-09-17 hiess er hier `open` mit Vorgabe 0 und
// bedeutete das Gegenteil (BUG-133).
int bb_CreateCylinder(int segs, int solid, int parent) {
  return bb_mesh_create_(bb_gen_cylinder_(segs, solid != 0), parent);
}

int bb_CreateCone(int segs, int solid, int parent) {
  return bb_mesh_create_(bb_gen_cone_(segs, solid != 0), parent);
}

// ============================================================
// EntityTexture (3D-11)
// ============================================================

// EntityTexture entity,texture[,frame][,index] - der Index ist laut Doku
// 0-7 und dient dem Multitexturing (siehe TextureBlend). Ein Texturhandle
// von 0 raeumt die Lage wieder ab.
void bb_EntityTexture(int entity, int texture, int frame, int index) {
  bb_texture_chk_(texture);   // BUG-262
  // Im Original ein Model: Netze, Sprites (3D-16) und MD2 (3D-23), keine
  // Pivots.
  bb_Entity_* me = bb_model_chk_(entity);
  if (index < 0 || index >= BB_TEX_SLOTS) return;
  // Seit 3D-15 landet sie im Brush der **Entity** und nicht mehr in dem
  // jeder Flaeche. Im Bild ist das dasselbe - beim Verrechnen ueberschreibt
  // die Entity die Lage der Flaeche -, aber die Flaeche behaelt ihre eigene
  // Textur. Vorher hat EntityTexture sie ueberschrieben, und ein
  // GetSurfaceBrush danach haette die falsche gemeldet.
  me->brush.tex.tex[index]   = bb_texture_ref_(texture);
  me->brush.tex.frame[index] = frame;
}

// ============================================================
// PaintMesh (3D-15)
// ============================================================
//
// Legt den Brush in **jede** Flaeche des Netzes; im Original ist das
// Rep::paint, eine Schleife ueber alle Surfaces mit setBrush. Auch hier
// eine Kopie - spaetere Aenderungen am Brush erreichen das Netz nicht mehr.
//
// Der Unterschied zu PaintEntity ist genau der, den die Doku zu CreateBrush
// beschreibt: PaintEntity faerbt das Ganze auf einen Schlag, PaintMesh
// setzt das Aussehen jeder einzelnen Flaeche neu und macht damit
// unterschiedliche Flaechen gleich.
void bb_PaintMesh(int mesh, int brush) {
  bb_brush_chk_(brush);   // BUG-262
  auto*      me = bb_mesh_chk_(mesh);
  bb_Brush_* b  = bb_brush_get_(brush);
  if (!me || !b) return;
  for (auto& s : me->surfaces()) s.brush = *b;
}

// ============================================================
// AABB queries (MeshWidth/Height/Depth)
// ============================================================

static inline void bb_mesh_aabb_(const bb_MeshEntity_* me,
                                  float& minX, float& maxX,
                                  float& minY, float& maxY,
                                  float& minZ, float& maxZ) {
  minX = minY = minZ =  FLT_MAX;
  maxX = maxY = maxZ = -FLT_MAX;
  for (const auto& s : me->surfaces()) {
    const auto& v = s.vertices;
    for (size_t i = 0; i + BB_VF - 1 < v.size(); i += BB_VF) {
      if (v[i]   < minX) minX = v[i];
      if (v[i]   > maxX) maxX = v[i];
      if (v[i+1] < minY) minY = v[i+1];
      if (v[i+1] > maxY) maxY = v[i+1];
      if (v[i+2] < minZ) minZ = v[i+2];
      if (v[i+2] > maxZ) maxZ = v[i+2];
    }
  }
}

float bb_MeshWidth(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return 0.0f;
  float x0,x1,y0,y1,z0,z1;
  bb_mesh_aabb_(me, x0,x1,y0,y1,z0,z1);
  return (x1 > x0) ? (x1 - x0) : 0.0f;
}

float bb_MeshHeight(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return 0.0f;
  float x0,x1,y0,y1,z0,z1;
  bb_mesh_aabb_(me, x0,x1,y0,y1,z0,z1);
  return (y1 > y0) ? (y1 - y0) : 0.0f;
}

float bb_MeshDepth(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return 0.0f;
  float x0,x1,y0,y1,z0,z1;
  bb_mesh_aabb_(me, x0,x1,y0,y1,z0,z1);
  return (z1 > z0) ? (z1 - z0) : 0.0f;
}

// MeshCullBox wie bbMeshCullBox: Box(x,y,z)-(x+width,y+height,z+depth) im
// Raum des Netzes, nur fuer den Sichtkegeltest beim Zeichnen. Sie gehoert
// dem gemeinsamen Netz (Kopien aus CopyEntity sehen sie mit). EntityInView
// rechnet weiter mit der echten Box (getBox), wie im Original.
void bb_MeshCullBox(int mesh, float x, float y, float z,
                           float width, float height, float depth) {
  auto* me = bb_mesh_chk_(mesh);
  if (!me) return;
  float* c = me->rep->cull;
  c[0] = x; c[1] = y; c[2] = z;
  c[3] = x + width; c[4] = y + height; c[5] = z + depth;
}

// ============================================================
// Meshbefehle (3D-13)
//
// Alle diese Befehle arbeiten auf den **Vertices** und nicht auf der
// Transformation der Entity - "Scales all vertices of a mesh" - und rechnen
// laut Doku vom globalen Ursprung 0,0,0 aus. ScaleEntity und PositionEntity
// lassen die Geometrie dagegen unberuehrt.
//
// Was die Doku offenlaesst, ist am laufenden Original nachgemessen; die
// Ausmasse liefert MeshWidth/Height/Depth als Zahl, Lage und Beleuchtung
// kommen aus ReadPixel:
//
//   ScaleMesh  ist **kumulativ**: zweimal 2 ergibt den vierfachen Wuerfel
//              (2.0 -> 4.0 -> 8.0 gemessen).
//   FitMesh    setzt die **Mindestecke** der Box auf x,y,z - nicht die Mitte.
//              Mit uniform gilt der **kleinste** der drei Faktoren: ein
//              2x2x2-Wuerfel in eine Box 4x2x6 gepasst bleibt 2x2x2.
//   FlipMesh   kehrt Umlaufsinn **und Normalen** um (gemessen: die Flaeche
//              wird unbeleuchtet, wenn man die Rueckseitenentfernung
//              abschaltet).
//   LightMesh  addiert auf die Vertexfarben und klemmt:
//                 Farbe * (range / Abstand) * max(N.L, 0)
//              Ohne Reichweite oder mit Reichweite 0 wird gleichmaessig
//              addiert, ohne Abstand und ohne N.L. Fuenf Messpunkte
//              bestaetigen die Formel (siehe DEVLOG).
//   AddMesh    fasst die Geometrie in die **vorhandene** Flaeche zusammen;
//              die Zahl der Flaechen bleibt 1, die Quelle bleibt erhalten.
//
// Nicht angetastet werden die Normalen bei ScaleMesh: die Doku nennt
// UpdateNormals ausdruecklich als das Mittel, sie nach solchen Eingriffen
// wieder richtigzustellen ("This is necessary for correct lighting if you
// have not set surface normals").
// ============================================================

// Jede Aenderung an den Vertices muss neu auf die Grafikkarte.
static inline void bb_mesh_touch_(bb_MeshEntity_* me) {
  const unsigned long long stand = ++bb_mesh_geom_version_;
  for (auto& s : me->surfaces()) { s.dirty = true; s.geom = stand; }
}

// ---- CreateMesh: leeres Netz, Geometrie kommt mit AddMesh oder 3D-15 ----

int bb_CreateMesh(int parent) {
  auto ent = std::make_unique<bb_MeshEntity_>();
  return bb_entity_register_(std::move(ent), parent);
}

int bb_CountSurfaces(int h) {
  auto* me = bb_mesh_chk_(h);
  return me ? static_cast<int>(me->surfaces().size()) : 0;
}

// ---- ScaleMesh / PositionMesh / RotateMesh ----

void bb_ScaleMesh(int h, float x_scale, float y_scale, float z_scale) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  for (auto& s : me->surfaces())
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      s.vertices[i]     *= x_scale;
      s.vertices[i + 1] *= y_scale;
      s.vertices[i + 2] *= z_scale;
    }
  bb_mesh_touch_(me);
}

void bb_PositionMesh(int h, float x, float y, float z) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  for (auto& s : me->surfaces())
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      s.vertices[i]     += x;
      s.vertices[i + 1] += y;
      s.vertices[i + 2] += z;
    }
  bb_mesh_touch_(me);
}

// Dieselbe YXZ-Reihenfolge wie RotateEntity - die Drehung soll fuer Netz und
// Entity dieselbe Bedeutung haben. Die Normalen drehen mit; ohne das waere
// ein gedrehtes Netz von der falschen Seite beleuchtet, und davor warnt die
// Doku im Gegensatz zu ScaleMesh nicht.
void bb_RotateMesh(int h, float pitch, float yaw, float roll) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  float R[16];
  mat4_make_euler_YXZ_(R, pitch, yaw, roll);
  auto turn = [&R](float& a, float& b, float& c) {
    float x = a, y = b, z = c;
    a = R[0] * x + R[4] * y + R[8]  * z;
    b = R[1] * x + R[5] * y + R[9]  * z;
    c = R[2] * x + R[6] * y + R[10] * z;
  };
  for (auto& s : me->surfaces())
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      turn(s.vertices[i],     s.vertices[i + 1], s.vertices[i + 2]);
      turn(s.vertices[i + 3], s.vertices[i + 4], s.vertices[i + 5]);
    }
  bb_mesh_touch_(me);
}

// Wie bbFitMesh: die Zielbox reicht von x,y,z bis x+width,y+height,z+depth
// (negative Ausmasse drehen nur die Ecken), und das Netz wird mit seiner
// Mitte auf die Mitte der Box gesetzt. Ohne uniform fuellt es die Box damit
// genau aus. Mit uniform gilt ein Faktor fuer alle Achsen: x, wenn er echt
// kleiner als y und z ist, sonst y, wenn der echt kleiner als x und z ist,
// sonst z - bei Gleichstand der beiden kleinsten also z, auch wenn der
// groesser ist. Gemessen build/bug217_20261027/fit: FitMesh in eine
// 4x4x6-Box macht aus dem Wuerfel einen 6er-Wuerfel von -1 bis 5.
// samples/Richard_Betson/emerald_gate setzte das Tor bei uns an die
// Mindestecke statt in die Mitte, neben die Wasserflaeche (BUG-217).
void bb_FitMesh(int h, float x, float y, float z,
                       float width, float height, float depth,
                       int uniform) {
  auto* me = bb_mesh_chk_(h);
  if (!me || me->surfaces().empty()) return;

  float x0, x1, y0, y1, z0, z1;
  bb_mesh_aabb_(me, x0, x1, y0, y1, z0, z1);
  if (x1 < x0) return;                       // keine Vertices

  float ex = x1 - x0, ey = y1 - y0, ez = z1 - z0;
  float sx = (ex > 1e-9f) ? std::fabs(width)  / ex : 1.0f;
  float sy = (ey > 1e-9f) ? std::fabs(height) / ey : 1.0f;
  float sz = (ez > 1e-9f) ? std::fabs(depth)  / ez : 1.0f;
  if (uniform) {
    if (sx < sy && sx < sz)      sy = sz = sx;
    else if (sy < sx && sy < sz) sx = sz = sy;
    else                         sx = sy = sz;
  }
  const float cx = x + width * 0.5f,  mx = (x0 + x1) * 0.5f;
  const float cy = y + height * 0.5f, my = (y0 + y1) * 0.5f;
  const float cz = z + depth * 0.5f,  mz = (z0 + z1) * 0.5f;

  for (auto& s : me->surfaces())
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      s.vertices[i]     = (s.vertices[i]     - mx) * sx + cx;
      s.vertices[i + 1] = (s.vertices[i + 1] - my) * sy + cy;
      s.vertices[i + 2] = (s.vertices[i + 2] - mz) * sz + cz;
    }
  bb_mesh_touch_(me);
}

// ---- FlipMesh ----

// Gemessen: der Umlaufsinn **und** die Normalen kehren sich um. Mit
// abgeschalteter Rueckseitenentfernung wird die vorher beleuchtete Flaeche
// danach schwarz - das geht nur, wenn auch die Normale kippt.
void bb_FlipMesh(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  for (auto& s : me->surfaces()) {
    for (size_t i = 0; i + 2 < s.indices.size(); i += 3)
      std::swap(s.indices[i + 1], s.indices[i + 2]);
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      s.vertices[i + 3] = -s.vertices[i + 3];
      s.vertices[i + 4] = -s.vertices[i + 4];
      s.vertices[i + 5] = -s.vertices[i + 5];
    }
  }
  bb_mesh_touch_(me);
}

// ---- UpdateNormals ----

// Wie Surface::updateNormals im Original (blitz3d/surface.cpp): je Surface
// werden die **normierten** Dreiecksnormalen nach der Position der Ecken
// gesammelt - eine map<Vector,Vector>, deren Vergleich Koordinaten bis
// EPSILON 1e-6 gleich nennt -, entartete Dreiecke zaehlen nicht. Jeder
// Vertex bekommt die normierte Summe an seiner Position, auch wenn er zu
// einer anderen Flaeche gehoert: ein Wuerfel bekommt so gerundete Ecken
// (Vertex 0: -0.408/0.408/-0.816, BUG-134). Wir mittelten je Vertex-Index;
// Sphere-Maps auf einem Wuerfel (samples/mak/multi_tex) und die Schattierung
// sahen dadurch anders aus (BUG-220).
struct bb_NormKey_ {
  float x, y, z;
  bool operator<(const bb_NormKey_& q) const {
    const float e = 0.000001f;
    if (std::fabs(x - q.x) > e) return x < q.x;
    if (std::fabs(y - q.y) > e) return y < q.y;
    return std::fabs(z - q.z) > e && z < q.z;
  }
};

void bb_UpdateNormals(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  for (auto& s : me->surfaces()) {
    const size_t n = s.vertices.size() / BB_VF;
    if (!n) continue;
    std::map<bb_NormKey_, std::array<float, 3>> acc;
    auto key = [&](unsigned i) {
      const float* p = &s.vertices[i * BB_VF];
      return bb_NormKey_{ p[0], p[1], p[2] };
    };
    for (size_t t = 0; t + 2 < s.indices.size(); t += 3) {
      unsigned a = s.indices[t], b = s.indices[t + 1], c = s.indices[t + 2];
      if (a >= n || b >= n || c >= n) continue;
      const float* pa = &s.vertices[a * BB_VF];
      const float* pb = &s.vertices[b * BB_VF];
      const float* pc = &s.vertices[c * BB_VF];
      float ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
      float vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
      // (b-a)x(c-a): zeigt zur Vorderseite (BUG-126)
      float nx = uy * vz - uz * vy;
      float ny = uz * vx - ux * vz;
      float nz = ux * vy - uy * vx;
      const float len = std::sqrt(nx * nx + ny * ny + nz * nz);
      if (len <= 0.000001f) continue;
      nx /= len; ny /= len; nz /= len;
      for (unsigned idx : { a, b, c }) {
        auto& v = acc[key(idx)];
        v[0] += nx; v[1] += ny; v[2] += nz;
      }
    }
    for (size_t v = 0; v < n; ++v) {
      auto it = acc.find(key(static_cast<unsigned>(v)));
      if (it == acc.end()) continue;
      float nx = it->second[0], ny = it->second[1], nz = it->second[2];
      float len = std::sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 1e-9f) { nx /= len; ny /= len; nz /= len; }
      s.vertices[v * BB_VF + 3] = nx;
      s.vertices[v * BB_VF + 4] = ny;
      s.vertices[v * BB_VF + 5] = nz;
    }
  }
  bb_mesh_touch_(me);
}

// Normalen je Vertex-Index (nach Flaeche gewichtete Summe der Dreiecke an
// genau diesem Vertex), die Rechnung vor BUG-134. Nur fuer glTF: das Original
// kennt das Format nicht, und die Spezifikation verlangt ohne Normalen eine
// flache Schattierung - Ecken an derselben Position duerfen dort nicht
// verschmelzen.
inline void bb_update_normals_flat_(int h) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  for (auto& s : me->surfaces()) {
    const size_t n = s.vertices.size() / BB_VF;
    if (!n) continue;
    std::vector<float> acc(n * 3, 0.0f);

    for (size_t t = 0; t + 2 < s.indices.size(); t += 3) {
      unsigned a = s.indices[t], b = s.indices[t + 1], c = s.indices[t + 2];
      if (a >= n || b >= n || c >= n) continue;
      const float* pa = &s.vertices[a * BB_VF];
      const float* pb = &s.vertices[b * BB_VF];
      const float* pc = &s.vertices[c * BB_VF];
      float ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2];
      float vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
      // (b-a)x(c-a): zeigt zur Vorderseite, wie im Original (BUG-126,
      // gemessen an einem Dreieck aus einer .x-Datei ohne MeshNormals).
      float nx = uy * vz - uz * vy;
      float ny = uz * vx - ux * vz;
      float nz = ux * vy - uy * vx;
      for (unsigned idx : { a, b, c }) {
        acc[idx * 3]     += nx;
        acc[idx * 3 + 1] += ny;
        acc[idx * 3 + 2] += nz;
      }
    }

    for (size_t v = 0; v < n; ++v) {
      float nx = acc[v * 3], ny = acc[v * 3 + 1], nz = acc[v * 3 + 2];
      float len = std::sqrt(nx * nx + ny * ny + nz * nz);
      if (len > 1e-9f) { nx /= len; ny /= len; nz /= len; }
      s.vertices[v * BB_VF + 3] = nx;
      s.vertices[v * BB_VF + 4] = ny;
      s.vertices[v * BB_VF + 5] = nz;
    }
  }
  bb_mesh_touch_(me);
}

// Vertexfarben liegen im Original als Byte vor. Gemessen: bei Reichweite 1
// steht dort 69 und nicht 70 - der Wert wird also **abgeschnitten**, nicht
// gerundet, und wiederholte LightMesh-Aufrufe rechnen mit dem
// abgeschnittenen Wert weiter. Ohne diese Quantisierung wichen fuenf der
// Messpunkte um eins ab.
static inline float bb_vcol_(float v) {
  if (v <= 0.0f) return 0.0f;
  if (v >= 1.0f) return 1.0f;
  return std::floor(v * 255.0f) / 255.0f;
}

// ---- LightMesh ----

// Am Original ausgemessen (fuenf Messpunkte, siehe DEVLOG):
//
//     Vertexfarbe += Farbe * (range / Abstand) * max(N.L, 0)
//
// mit dem Abstand vom Licht zum jeweiligen Vertex. Ohne Reichweite - oder mit
// Reichweite 0 - wird die Farbe **gleichmaessig** addiert, ohne Abstand und
// ohne N.L; so setzt "LightMesh mesh,-255,-255,-255" die Vertexfarben auf 0
// zurueck, wie es die Doku beschreibt.
//
// Sichtbar wird das Ergebnis erst mit EntityFX 2 (Vertexfarben).
void bb_LightMesh(int h, float red, float green, float blue,
                         float range,
                         float light_x, float light_y,
                         float light_z) {
  auto* me = bb_mesh_chk_(h);
  if (!me) return;
  const float r = red / 255.0f, g = green / 255.0f, b = blue / 255.0f;

  for (auto& s : me->surfaces())
    for (size_t i = 0; i + BB_VF - 1 < s.vertices.size(); i += BB_VF) {
      float f = 1.0f;
      if (range > 0.0f) {
        float dx = light_x - s.vertices[i];
        float dy = light_y - s.vertices[i + 1];
        float dz = light_z - s.vertices[i + 2];
        float d  = std::sqrt(dx * dx + dy * dy + dz * dz);
        if (d < 1e-6f) {
          f = 1.0f;
        } else {
          float nl = (dx * s.vertices[i + 3] + dy * s.vertices[i + 4] +
                      dz * s.vertices[i + 5]) / d;
          if (nl < 0.0f) nl = 0.0f;
          f = (range / d) * nl;
        }
      }
      float* c = &s.vertices[i + 10];   // r,g,b der Vertexfarbe
      c[0] = bb_vcol_(c[0] + r * f);
      c[1] = bb_vcol_(c[1] + g * f);
      c[2] = bb_vcol_(c[2] + b * f);
    }
  bb_mesh_touch_(me);
}

// ---- AddMesh / CopyMesh ----

// Gemessen: bei gleichem Brush kommt die Geometrie in die **vorhandene**
// Flaeche, und die Quelle bleibt danach bestehen.
// Wie im Original (MeshModel::Rep::add): jede Flaeche der Quelle kommt in
// die Flaeche des Ziels mit gleichem Brush, sonst in eine neue mit diesem
// Brush. Frueher landete alles in Flaeche 0 des Ziels, und die Brushes der
// Quelle - Texturen, Farbe, FX - gingen verloren (Issue #1, SCP - Containment
// Breach: Raeume ohne Texturen). Knochen und Morph Targets uebernimmt
// AddMesh nicht.
void bb_AddMesh(int source_mesh, int dest_mesh) {
  auto* src = bb_mesh_chk_(source_mesh);
  auto* dst = bb_mesh_chk_(dest_mesh);
  if (src == dst) bb_RuntimeError("A mesh cannot be added to itself");   // BUG-262
  if (!src || !dst || src == dst) return;
  // Teilen sich Quelle und Ziel die Flaechen (CopyEntity), waechst die Liste
  // waehrend des Lesens: dann von einer Kopie lesen
  std::vector<bb_MeshData_> copy;
  if (&src->surfaces() == &dst->surfaces()) copy = src->surfaces();
  const std::vector<bb_MeshData_>& from = copy.empty() ? src->surfaces() : copy;
  for (const auto& s : from) {
    bb_MeshData_* into = nullptr;
    for (auto& d : dst->surfaces()) if (bb_brush_same_(d.brush, s.brush)) { into = &d; break; }
    if (!into) {
      dst->surfaces().emplace_back();
      into = &dst->surfaces().back();
      into->brush = s.brush;
    }
    const unsigned base = static_cast<unsigned>(into->vertices.size() / BB_VF);
    into->vertices.insert(into->vertices.end(), s.vertices.begin(), s.vertices.end());
    for (unsigned idx : s.indices) into->indices.push_back(base + idx);
    into->dirty = true;
    into->geom  = ++bb_mesh_geom_version_;
  }
}

// Laut Doku "identical to performing new_mesh=CreateMesh() : AddMesh mesh,new_mesh".
int bb_CopyMesh(int mesh, int parent) {
  if (!bb_mesh_chk_(mesh)) return 0;
  int h = bb_CreateMesh(parent);
  bb_AddMesh(mesh, h);
  return h;
}

// ---- MeshesIntersect ----

// Erst die Huellkoerper, dann Dreieck gegen Dreieck - die Doku nennt den
// Befehl selbst "a fairly slow routine".
static inline bool bb_tri_tri_hit_(const float* a0, const float* a1, const float* a2,
                                    const float* b0, const float* b1, const float* b2);

int bb_MeshesIntersect(int mesh_a, int mesh_b) {
  auto* A = bb_mesh_chk_(mesh_a);
  auto* B = bb_mesh_chk_(mesh_b);
  if (!A || !B) return 0;

  float ax0, ax1, ay0, ay1, az0, az1, bx0, bx1, by0, by1, bz0, bz1;
  bb_mesh_aabb_(A, ax0, ax1, ay0, ay1, az0, az1);
  bb_mesh_aabb_(B, bx0, bx1, by0, by1, bz0, bz1);
  // Beide Weltmatrizen auffrischen, bevor sie gelesen werden - sonst rechnet
  // der Schnitttest mit der Lage vor dem letzten PositionEntity (BUG-71).
  bb_entity_refresh_world_(A);
  bb_entity_refresh_world_(B);
  // Die Huellkoerper stehen in Modellkoordinaten; die Weltmatrix der Entity
  // kommt dazu.
  auto to_world = [](const bb_MeshEntity_* e, const float* p, float* o) {
    const float* m = e->world;
    o[0] = m[0] * p[0] + m[4] * p[1] + m[8]  * p[2] + m[12];
    o[1] = m[1] * p[0] + m[5] * p[1] + m[9]  * p[2] + m[13];
    o[2] = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
  };

  // Weltraum-AABB als Vortest: die acht Ecken beider Huellkoerper umrechnen.
  float wa0[3] = { 1e30f, 1e30f, 1e30f }, wa1[3] = { -1e30f, -1e30f, -1e30f };
  float wb0[3] = { 1e30f, 1e30f, 1e30f }, wb1[3] = { -1e30f, -1e30f, -1e30f };
  auto grow = [](float* lo, float* hi, const float* p) {
    for (int i = 0; i < 3; ++i) {
      if (p[i] < lo[i]) lo[i] = p[i];
      if (p[i] > hi[i]) hi[i] = p[i];
    }
  };
  for (int c = 0; c < 8; ++c) {
    float pa[3] = { (c & 1) ? ax1 : ax0, (c & 2) ? ay1 : ay0, (c & 4) ? az1 : az0 };
    float pb[3] = { (c & 1) ? bx1 : bx0, (c & 2) ? by1 : by0, (c & 4) ? bz1 : bz0 };
    float o[3];
    to_world(A, pa, o); grow(wa0, wa1, o);
    to_world(B, pb, o); grow(wb0, wb1, o);
  }
  for (int i = 0; i < 3; ++i)
    if (wa1[i] < wb0[i] || wb1[i] < wa0[i]) return 0;

  // Dreieck gegen Dreieck in Weltkoordinaten.
  std::vector<float> TA, TB;
  auto collect = [&to_world](const bb_MeshEntity_* e, std::vector<float>& out) {
    for (const auto& s : e->surfaces())
      for (size_t t = 0; t + 2 < s.indices.size(); t += 3)
        for (int k = 0; k < 3; ++k) {
          const float* p = &s.vertices[s.indices[t + k] * BB_VF];
          float o[3]; to_world(e, p, o);
          out.insert(out.end(), o, o + 3);
        }
  };
  collect(A, TA);
  collect(B, TB);

  for (size_t i = 0; i + 8 < TA.size(); i += 9)
    for (size_t j = 0; j + 8 < TB.size(); j += 9)
      if (bb_tri_tri_hit_(&TA[i], &TA[i + 3], &TA[i + 6],
                          &TB[j], &TB[j + 3], &TB[j + 6]))
        return 1;
  return 0;
}

// Trennachsentest fuer zwei Dreiecke: die beiden Flaechennormalen und die
// neun Kreuzprodukte der Kanten. Findet sich eine Achse, auf der sich die
// Projektionen nicht ueberlappen, beruehren sich die Dreiecke nicht.
static inline bool bb_tri_tri_hit_(const float* a0, const float* a1, const float* a2,
                                    const float* b0, const float* b1, const float* b2) {
  const float* A[3] = { a0, a1, a2 };
  const float* B[3] = { b0, b1, b2 };
  float ea[3][3], eb[3][3];
  for (int i = 0; i < 3; ++i)
    for (int k = 0; k < 3; ++k) {
      ea[i][k] = A[(i + 1) % 3][k] - A[i][k];
      eb[i][k] = B[(i + 1) % 3][k] - B[i][k];
    }

  auto separated = [&](const float* ax) {
    float len2 = ax[0] * ax[0] + ax[1] * ax[1] + ax[2] * ax[2];
    if (len2 < 1e-12f) return false;          // entartete Achse sagt nichts
    float amin = 1e30f, amax = -1e30f, bmin = 1e30f, bmax = -1e30f;
    for (int i = 0; i < 3; ++i) {
      float pa = A[i][0] * ax[0] + A[i][1] * ax[1] + A[i][2] * ax[2];
      float pb = B[i][0] * ax[0] + B[i][1] * ax[1] + B[i][2] * ax[2];
      if (pa < amin) amin = pa;
      if (pa > amax) amax = pa;
      if (pb < bmin) bmin = pb;
      if (pb > bmax) bmax = pb;
    }
    return amax < bmin || bmax < amin;
  };

  auto cross = [](const float* u, const float* v, float* o) {
    o[0] = u[1] * v[2] - u[2] * v[1];
    o[1] = u[2] * v[0] - u[0] * v[2];
    o[2] = u[0] * v[1] - u[1] * v[0];
  };

  float n[3];
  cross(ea[0], ea[1], n); if (separated(n)) return false;
  cross(eb[0], eb[1], n); if (separated(n)) return false;
  for (int i = 0; i < 3; ++i)
    for (int j = 0; j < 3; ++j) {
      cross(ea[i], eb[j], n);
      if (separated(n)) return false;
    }
  return true;
}

// ============================================================
// Render helper — called from bb_graphics3d.h per camera pass
//
// Zeichenreihenfolge (3D-10), am Original nachgemessen:
//   1. EntityOrder absteigend - ein Wert > 0 wird zuerst und damit hinter
//      allem gezeichnet, ein Wert < 0 zuletzt und damit vor allem. Bei einem
//      Wert ungleich 0 ist ausserdem der Z-Puffer abgeschaltet.
//   2. Innerhalb derselben Ordnung erst die deckenden, dann die
//      durchscheinenden Flaechen von hinten nach vorn. Ohne das zeigt eine
//      Glasscheibe, was zufaellig vor ihr gezeichnet wurde.
// ============================================================

// Braucht dieses Entity Blending? Alles, was nicht deckend Alpha 1 im
// Vorgabemodus ist: ein Alphawert unter 1, ein anderer Blendmodus,
// EntityFX 32 oder eine Texturlage mit Alphaflag.
// Das Alphaflag einer Textur macht die Flaeche nur dann durchscheinend, wenn
// sie genau eine Texturlage hat. Ab zwei Lagen zeichnet das Original deckend,
// solange Alpha 1 und der Blendmodus die Vorgabe ist; erst EntityAlpha < 1
// blendet, dann mit dem vollen Alpha aller Lagen. Gemessen mit
// build/bug217_20261026/bumpy3: samples/RobCummings/Bumpy legt vier Lagen
// mit Flag 3 uebereinander und war bei uns fast schwarz (BUG-217).
static inline bool bb_brush_tex_alpha_(const bb_Brush_& br) {
  int n = 0;
  bool alpha = false;
  for (int i = 0; i < BB_TEX_SLOTS; ++i)
    if (br.tex.tex[i]) {
      ++n;
      if (br.tex.tex[i]->surf->flags & BB_TEX_ALPHA) alpha = true;
    }
  return n == 1 && alpha;
}

static inline bool bb_brush_translucent_(const bb_Brush_& br) {
  if (br.alpha < 1.0f) return true;
  if (br.blend >= 2)   return true;
  if (br.fx & 32)      return true;
  return bb_brush_tex_alpha_(br);
}

static inline bool bb_ent_translucent_(const bb_MeshEntity_* me) {
  if (me->brush.alpha < 1.0f) return true;
  if (me->brush.blend >= 2)   return true;
  if (me->brush.fx & 32)      return true;
  for (const auto& s : me->surfaces()) {
    const bb_Brush_ br = bb_brush_combine_(s.brush, me->brush);
    if (br.alpha < 1.0f) return true;
    if (br.blend >= 2)   return true;
    if (br.fx & 32)      return true;
    if (bb_brush_tex_alpha_(br)) return true;
  }
  return false;
}

// ---- Sichtkegel (BUG-174) ----
// Das Original zeichnet ein Modell nur, wenn seine Huelle im Sichtkegel der
// Kamera liegt: MeshModel::render prueft die Huellbox, Sprite::render die
// vier Ecken, MD2Model::render die Box des Modells. Frustum::cull verwirft
// genau dann, wenn alle Punkte auf der Aussenseite **derselben** Ebene
// liegen; ein Punkt auf einer Ebene zaehlt als innen. Verworfenes wird
// weder gezeichnet noch von TrisRendered gezaehlt.
//
// Der Kegel ist Camera::getFrustum: Spitze im Auge, nahe Ebene bei near,
// ferne bei far, halbe Breite near/zoom, halbe Hoehe near/zoom * vpH/vpW.
// Er haengt nicht von CameraProjMode ab - auch die orthografische Kamera
// verwirft mit dem perspektivischen Kegel.
struct bb_CullFrustum_ {
  float nr, fr;   // CameraRange
  float sx, sy;   // halbe Breite/Hoehe je Einheit Tiefe: 1/zoom, (vpH/vpW)/zoom
};

// `pts` sind n Punkte im Raum von `model`; `view` ist die GL-Sichtmatrix
// (Kamera schaut nach -z).
static inline bool bb_frustum_visible_(const bb_CullFrustum_& f,
                                       const float* view, const float* model,
                                       const float (*pts)[3], int n) {
  float vm[16];
  mat4_mul_(vm, view, model);
  int out[6] = { 0, 0, 0, 0, 0, 0 };
  for (int k = 0; k < n; ++k) {
    const float* p = pts[k];
    const float x =   vm[0] * p[0] + vm[4] * p[1] + vm[8]  * p[2] + vm[12];
    const float y =   vm[1] * p[0] + vm[5] * p[1] + vm[9]  * p[2] + vm[13];
    const float z = -(vm[2] * p[0] + vm[6] * p[1] + vm[10] * p[2] + vm[14]);
    if (z < f.nr)         ++out[0];
    if (z > f.fr)         ++out[1];
    if (x < -z * f.sx)    ++out[2];
    if (x >  z * f.sx)    ++out[3];
    if (y < -z * f.sy)    ++out[4];
    if (y >  z * f.sy)    ++out[5];
  }
  for (int i = 0; i < 6; ++i)
    if (out[i] == n) return false;
  return true;
}

static inline bool bb_frustum_box_visible_(const bb_CullFrustum_& f,
                                           const float* view, const float* model,
                                           const float* a, const float* b) {
  float c[8][3];
  for (int k = 0; k < 8; ++k) {
    c[k][0] = (k & 1) ? b[0] : a[0];
    c[k][1] = (k & 2) ? b[1] : a[1];
    c[k][2] = (k & 4) ? b[2] : a[2];
  }
  return bb_frustum_visible_(f, view, model, c, 8);
}

// Ebenen (CreatePlane) bauen ihr Netz je Kamera aus diesem Kegel.
#include "bb_plane.h"
// Terrains (BUG-195) ebenso, als ROAM-Baum.
#include "bb_terrain.h"

// ---- Knochen (3D-19) ----
// MeshModel::render mit Knochen und Surface::getMesh(bones): je Knochen
// (Weltlage jetzt) * (Ruhelage)^-1, fuer die Normalen die Kofaktormatrix
// davon. Ein Vertex mit einem Knochen wird einfach bewegt (die Normale
// bleibt ungenormt), einer mit mehreren gewichtet gemischt und die Normale
// normiert. Knochen 0 ist das Netz selbst; ein Knochen, den es nicht mehr
// gibt (FreeEntity), wird wie Knochen 0 behandelt - das Original stuerzt
// dort ab.
//
// Morph Targets (glTF, 3D-24) kommen davor, wie glTF es verlangt: erst
// Ruhelage + Summe (Gewicht * Versatz), dann die Knochen. Ohne Knochen
// bleiben die Vertices im Raum des Netzes.
static inline bool bb_morph_active_(const bb_MeshEntity_* me) {
  bool any = false;
  for (float w : me->morph_w) if (w != 0) { any = true; break; }
  if (!any) return false;
  for (const auto& s : me->rep->surfaces) if (!s.morph.empty()) return true;
  return false;
}

static inline void bb_skin_build_(bb_MeshEntity_* me) {
  const bb_MeshRep_& rep = *me->rep;
  const bool morph = bb_morph_active_(me);
  const bb_Animator_* an = me->animator.get();
  const size_t nb = rep.bone_inv.size();
  std::vector<std::array<float, 16>> T(nb);
  std::vector<std::array<float, 9>>  N(nb);
  for (size_t k = 0; k < nb; ++k) {
    const int h = !me->bones.empty() ? (k < me->bones.size() ? me->bones[k] : 0)
                : (an && k < an->objs.size()) ? an->objs[k] : 0;
    const bb_Entity_* be = h ? bb_entity_get_(h) : nullptr;
    if (!be) be = me;
    mat4_mul_(T[k].data(), be->world, rep.bone_inv[k].data());
    mat4_cofactor3_(N[k].data(), T[k].data());
  }

  me->skinned.resize(rep.surfaces.size());
  for (size_t si = 0; si < rep.surfaces.size(); ++si) {
    const bb_MeshData_& src = rep.surfaces[si];
    bb_MeshData_& dst = me->skinned[si];
    dst.brush = src.brush;
    if (dst.indices != src.indices) dst.indices = src.indices;
    dst.vertices = src.vertices;
    const size_t nv = src.vertices.size() / BB_VF;
    if (morph && !src.morph.empty()) {
      for (size_t t = 0; t < src.morph.size() && t < me->morph_w.size(); ++t) {
        const float w = me->morph_w[t];
        const std::vector<float>& d = src.morph[t];
        if (w == 0) continue;
        for (size_t i = 0; i < nv && i * 6 + 5 < d.size(); ++i) {
          float* v = &dst.vertices[i * BB_VF];
          for (int j = 0; j < 6; ++j) v[j] += w * d[i * 6 + j];
        }
      }
      for (size_t i = 0; i < nv; ++i) {
        float* v = &dst.vertices[i * BB_VF];
        const float l = sqrtf(v[3] * v[3] + v[4] * v[4] + v[5] * v[5]);
        if (l > 0) { v[3] /= l; v[4] /= l; v[5] /= l; }
      }
    }
    if (!nb) { dst.dirty = true; continue; }
    for (size_t i = 0; i < nv; ++i) {
      float* v = &dst.vertices[i * BB_VF];
      const float p[3] = { v[0], v[1], v[2] };
      const float n[3] = { v[3], v[4], v[5] };
      const uint8_t* ids = (i * 4 + 3 < src.bone_ids.size()) ? &src.bone_ids[i * 4] : nullptr;
      if (!ids || ids[0] == 255 || ids[1] == 255) {
        size_t b = (ids && ids[0] != 255) ? ids[0] : 0;
        if (b >= nb) b = 0;
        mat4_xform_pt_(v, T[b].data(), p[0], p[1], p[2]);
        mat3_xform_vec_(v + 3, N[b].data(), n[0], n[1], n[2]);
        continue;
      }
      float tv[3] = { 0, 0, 0 }, tn[3] = { 0, 0, 0 };
      for (int k = 0; k < 4 && ids[k] != 255; ++k) {
        size_t b = ids[k];
        if (b >= nb) b = 0;
        const float w = src.bone_w[i * 4 + k];
        float a[3], c[3];
        mat4_xform_pt_(a, T[b].data(), p[0], p[1], p[2]);
        mat3_xform_vec_(c, N[b].data(), n[0], n[1], n[2]);
        for (int j = 0; j < 3; ++j) { tv[j] += a[j] * w; tn[j] += c[j] * w; }
      }
      const float l = sqrtf(tn[0] * tn[0] + tn[1] * tn[1] + tn[2] * tn[2]);
      if (l > 0) { tn[0] /= l; tn[1] /= l; tn[2] /= l; }
      v[0] = tv[0]; v[1] = tv[1]; v[2] = tv[2];
      v[3] = tn[0]; v[4] = tn[1]; v[5] = tn[2];
    }
    dst.dirty = true;
  }
}

static inline void bb_render_meshes_(bb_Shader_* shader,
                                      const float* view,
                                      const float* proj,
                                      const float* cam_world,
                                      const bb_CullFrustum_& frustum,
                                      bool reflected = false) {
  const float cam_pos[3] = { cam_world[12], cam_world[13], cam_world[14] };
  // "fade" ist nur der Faktor aus EntityAutoFade; die Deckkraft entsteht
  // erst je Flaeche aus dem verrechneten Brush. Ein Sprite (3D-16) hat
  // keine Flaechen, nur seinen Brush und das je Kamera gebaute Quadrat.
  struct Item { bb_Entity_* e; bb_MeshEntity_* me; bb_SpriteEntity_* sp;
                float fade; float dist; bool translucent;
                bb_Md2Entity_* md = nullptr;      // MD2 (3D-23): ein Netz, Brush der Entity
                bb_PlaneEntity_* pl = nullptr;     // Ebene: ein Netz je Kamera, Brush der Entity
                bb_TerrainEntity_* tr = nullptr; };  // Terrain: ebenso
  std::vector<Item> items;
  items.reserve(bb_entities_.size());

  for (auto& [h, ent] : bb_entities_) {
    const bool is_mesh   = ent->kind() == bb_EntityKind_::Mesh;
    const bool is_sprite = ent->kind() == bb_EntityKind_::Sprite;
    const bool is_md2    = ent->kind() == bb_EntityKind_::Md2;
    const bool is_plane  = ent->kind() == bb_EntityKind_::Plane;
    const bool is_terr   = ent->kind() == bb_EntityKind_::Terrain;
    if (!is_mesh && !is_sprite && !is_md2 && !is_plane && !is_terr) continue;
    if (!bb_entity_shown_(ent.get())) continue;
    bb_Entity_* me = ent.get();

    float dx = me->world[12] - cam_pos[0];
    float dy = me->world[13] - cam_pos[1];
    float dz = me->world[14] - cam_pos[2];
    float dist = sqrtf(dx*dx + dy*dy + dz*dz);

    // EntityAutoFade: gemessen alpha = (far - Abstand) / (far - near),
    // geklemmt, mit dem Abstand zum Ursprung des Entity.
    float fade = 1.0f;
    // Reihenfolge wie Model::doAutoFade: erst "fern" (weg), dann "nah" - so
    // ist die Entity auch bei 0,0 und bei far <= near unsichtbar (BUG-268).
    if (me->autoFade) {
      if (dist >= me->fadeFar) continue;
      if (dist >= me->fadeNear)
        fade = 1.0f - (dist - me->fadeNear) / (me->fadeFar - me->fadeNear);
    }
    // Alpha 0 wird laut Doku gar nicht gezeichnet - und bleibt trotzdem fuer
    // Kollisionen vorhanden, anders als HideEntity.
    const float ent_alpha = me->brush.alpha * fade;
    if (ent_alpha <= 0.0f) continue;

    if (is_mesh) {
      auto* mm = static_cast<bb_MeshEntity_*>(me);
      items.push_back({ me, mm, nullptr, fade, dist,
                        bb_ent_translucent_(mm) || ent_alpha < 1.0f });
    } else if (is_md2) {
      auto* md = static_cast<bb_Md2Entity_*>(me);
      items.push_back({ me, nullptr, nullptr, fade, dist,
                        bb_brush_translucent_(md->brush) || ent_alpha < 1.0f, md });
    } else if (is_plane) {
      auto* pl = static_cast<bb_PlaneEntity_*>(me);
      items.push_back({ me, nullptr, nullptr, fade, dist,
                        bb_brush_translucent_(pl->brush) || ent_alpha < 1.0f, nullptr, pl });
    } else if (is_terr) {
      auto* tr = static_cast<bb_TerrainEntity_*>(me);
      items.push_back({ me, nullptr, nullptr, fade, dist,
                        bb_brush_translucent_(tr->brush) || ent_alpha < 1.0f, nullptr, nullptr, tr });
    } else {
      auto* sp = static_cast<bb_SpriteEntity_*>(me);
      items.push_back({ me, nullptr, sp, fade, dist,
                        bb_brush_translucent_(sp->brush) || ent_alpha < 1.0f });
    }
  }

  std::sort(items.begin(), items.end(), [](const Item& a, const Item& b) {
    if (a.e->order != b.e->order) return a.e->order > b.e->order;
    if (a.translucent != b.translucent) return !a.translucent;
    if (a.translucent) return a.dist > b.dist;   // hinten zuerst
    return false;
  });

  // Durchscheinende Flaechen der Ordnung 0 wie World::flushTransparent: die
  // Modelle kommen in Aufzaehlungsreihenfolge (Wurzeln nach Erzeugung, je
  // Entity erst es selbst, dann die Kinder) in eine priority_queue nach
  // Abstand, der weiteste zuerst. Bei gleichem Abstand entscheidet die
  // Heap-Mechanik der STL des Originals - dieselbe wie bei den Kameras
  // (bb_collect_cameras_, BUG-129). Am Original gemessen: Funke vor grossem
  // Sprite in gleicher Tiefe, der zuerst erzeugte wird zuerst gezeichnet
  // (BUG-169).
  {
    auto lo = std::find_if(items.begin(), items.end(), [](const Item& it) {
      return it.e->order == 0 && it.translucent; });
    auto hi = std::find_if(lo, items.end(), [](const Item& it) {
      return !(it.e->order == 0 && it.translucent); });
    if (hi - lo > 1) {
      std::unordered_map<const bb_Entity_*, int> rank;
      std::vector<bb_Entity_*> roots;
      for (auto& [h, e] : bb_entities_)
        if (e->parent == 0) roots.push_back(e.get());
      std::sort(roots.begin(), roots.end(),
                [](bb_Entity_* a, bb_Entity_* b) { return a->seq < b->seq; });
      std::vector<bb_Entity_*> stack(roots.rbegin(), roots.rend());
      while (!stack.empty()) {
        bb_Entity_* e = stack.back();
        stack.pop_back();
        rank.emplace(e, (int)rank.size());
        for (auto k = e->children.rbegin(); k != e->children.rend(); ++k)
          if (bb_Entity_* c = bb_entity_get_(*k)) stack.push_back(c);
      }
      std::vector<Item> found(lo, hi);
      std::sort(found.begin(), found.end(), [&rank](const Item& a, const Item& b) {
        return rank[a.e] < rank[b.e]; });
      std::vector<Item> heap;
      for (const Item& it : found) {
        heap.push_back(it);
        for (size_t i = heap.size() - 1; i > 0;) {
          size_t j = (i - 1) / 2;
          if (!(heap[j].dist < heap[i].dist)) break;
          std::swap(heap[i], heap[j]);
          i = j;
        }
      }
      auto out = lo;
      while (!heap.empty()) {
        *out++ = heap[0];
        heap[0] = heap.back();
        heap.pop_back();
        const size_t z = heap.size();
        for (size_t i = 0; 2 * i + 1 < z;) {
          size_t j = 2 * i + 1;
          if (j + 1 < z && !(heap[j + 1].dist < heap[j].dist)) ++j;
          if (heap[j].dist < heap[i].dist) break;
          std::swap(heap[i], heap[j]);
          i = j;
        }
      }
    }
  }

  bool  blend_on   = false;
  int   blend_mode = 0;
  int   fog_kind   = 0;   // welche Nebelfarbe gesetzt ist: 0 Kamera, 2 Weiss, 3 Schwarz
  bool  cull_on    = true;
  bool  depth_on   = true;
  bool  zwrite_on  = true;
  float vm[16];
  mat4_mul_(vm, proj, view);
  // fuer die Sphere-Map (BUG-130): die Drehung der Kamera
  for (int c = 0; c < 3; ++c)
    for (int r = 0; r < 3; ++r) bb_view_rot_[c * 3 + r] = view[c * 4 + r];
  // Augpunkt fuer Cube-Map (BUG-263) und Glanzlicht; im Spiegeldurchgang der
  // gespiegelte.
  bb_shader_uniform_v3(shader, "u_view_pos", cam_world[12], cam_world[13], cam_world[14]);

  static const float identity[16] = { 1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1 };

  for (const Item& it : items) {
    bb_Entity_* me = it.e;

    // Ein Sprite liegt schon in Weltkoordinaten.
    if (it.sp) bb_sprite_build_(it.sp, cam_world, reflected);
    const float* model = it.sp ? identity : me->world;

    // Ausserhalb des Sichtkegels weder gezeichnet noch gezaehlt (BUG-174).
    if (it.sp) {
      const std::vector<float>& v = it.sp->quad.vertices;
      float c[4][3];
      for (int k = 0; k < 4; ++k)
        for (int n = 0; n < 3; ++n) c[k][n] = v[k * BB_VF + n];
      if (!bb_frustum_visible_(frustum, view, model, c, 4)) continue;
    } else if (it.md) {
      // MD2Model::render: sonst das Netz fuer den aktuellen Stand fuellen.
      if (!bb_frustum_box_visible_(frustum, view, model,
                                   it.md->rep->boxA, it.md->rep->boxB)) continue;
      bb_md2_build_(it.md);
    } else if (it.pl) {
      // PlaneModel::render prueft keinen Kegel - das Netz liegt schon darin.
      if (!bb_plane_build_(it.pl, view, frustum)) continue;
    } else if (it.tr) {
      // TerrainRep::render verwirft selbst, Dreieck fuer Dreieck.
      if (!bb_terrain_build_(it.tr, view, frustum)) continue;
    } else {
      bb_MeshRep_& rep = *it.me->rep;
      if (rep.cull_set()) {
        // MeshCullBox: die feste Box ersetzt die gerechnete (getCullBox)
        if (!bb_frustum_box_visible_(frustum, view, model, rep.cull, rep.cull + 3)) continue;
      } else {
        const unsigned long long stand = rep.geom();
        if (rep.box_stamp != stand) {
          float* b = rep.box;
          bb_mesh_aabb_(it.me, b[0], b[3], b[1], b[4], b[2], b[5]);
          rep.box_empty = b[0] > b[3];
          rep.box_stamp = stand;
        }
        if (rep.box_empty) continue;
        if (!bb_frustum_box_visible_(frustum, view, model, rep.box, rep.box + 3)) continue;
      }
    }

    // Mit Knochen (3D-19): geprueft wird wie im Original die Ruhelage an der
    // Lage des Netzes, gezeichnet die bewegten Vertices, die schon im
    // Weltraum stehen.
    const bool skin = it.me && it.me->boned && !it.me->rep->bone_inv.empty();
    // Morph Targets (3D-24): verformt wie beim Skinning, aber ohne Knochen
    // im Raum des Netzes - die Lage der Entity gilt weiter.
    const bool deform = skin || (it.me && bb_morph_active_(it.me));
    if (deform) bb_skin_build_(it.me);
    if (skin) model = identity;

    float mvp[16];
    mat4_mul_(mvp, vm, model);

    // ---- Blending ----
    // Am Original gemessen: 1 = Alpha (Vorgabe), 2 = Multiply, 3 = Add. Der
    // eigene Roadmap-Entwurf hatte 2 und 3 vertauscht. Der Modus selbst
    // kommt seit 3D-15 je Flaeche aus dem verrechneten Brush.
    const bool want_blend = it.translucent;
    if (want_blend != blend_on) {
      blend_on = want_blend;
      if (want_blend) glEnable(GL_BLEND); else glDisable(GL_BLEND);
      // Unbekannt, damit die Mischfunktion sicher gesetzt wird. Bis
      // 2026-09-17 stand hier 0 - der Wert des Vorgabe-Brush -, und fuer ihn
      // wurde glBlendFunc nie gerufen: EntityAlpha mischte gar nicht oder mit
      // der Funktion des vorigen Objekts (BUG-142).
      blend_mode = -1;
    }

    // ---- Z-Puffer ----
    // Laut Doku schaltet eine Ordnung ungleich 0 das Z-Buffering ab.
    const bool want_depth = (me->order == 0);
    if (want_depth != depth_on) {
      depth_on = want_depth;
      if (want_depth) glEnable(GL_DEPTH_TEST); else glDisable(GL_DEPTH_TEST);
    }

    // Jede Flaeche bringt ihren eigenen Brush mit; der wird mit dem der
    // Entity verrechnet - Farbe und Deckkraft mal, Glanz plus, FX oder,
    // Texturen von der Entity ueberschrieben. Die Formel steht in
    // bb_brush.h und stammt aus blitz3d/brush.cpp.
    const size_t nsurf = (it.sp || it.md || it.pl || it.tr) ? 1 : it.me->surfaces().size();
    for (size_t si = 0; si < nsurf; ++si) {
      bb_MeshData_& surf = it.sp ? it.sp->quad
                         : it.md ? it.md->mesh
                         : it.pl ? it.pl->mesh
                         : it.tr ? it.tr->mesh
                         : deform ? it.me->skinned[si]
                                 : it.me->surfaces()[si];
      const bb_Brush_ br = (it.sp || it.md || it.pl || it.tr) ? me->brush
                                            : bb_brush_combine_(surf.brush, me->brush);

      if (want_blend && br.blend != blend_mode) {
        blend_mode = br.blend;
        switch (blend_mode) {
          case 2:  glBlendFunc(GL_DST_COLOR, GL_ZERO);            break;
          case 3:  glBlendFunc(GL_SRC_ALPHA, GL_ONE);             break;
          default: glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);  // 0 und 1: Alpha
        }
      }

      // Rueckseitenentfernung: das Original entfernt Rueckseiten
      // (die Kamera im Wuerfel sieht den Hintergrund), FX 16 schaltet das
      // ab - und ein zweiseitiges Material aus der Datei je Flaeche (3D-13).
      const bool want_cull = ((br.fx & 16) == 0) && !br.twosided;
      if (want_cull != cull_on) {
        cull_on = want_cull;
        if (want_cull) glEnable(GL_CULL_FACE); else glDisable(GL_CULL_FACE);
      }
      // Nebel (BUG-191): eine additiv gemischte Flaeche verblasst nach
      // Schwarz, eine multiplizierte nach Weiss - beides heisst "traegt
      // nichts mehr bei". Das Original (gxScene) mischt jede Flaeche zur
      // Nebelfarbe; ein Feuer-Sprite leuchtet dort im weissen Nebel als
      // weisser Fleck, statt darin zu verschwinden. Bewusste Abweichung.
      if (bb_fog_.on) {
        const int want_fog = (want_blend && (br.blend == 2 || br.blend == 3)) ? br.blend : 0;
        if (want_fog != fog_kind) {
          fog_kind = want_fog;
          if (want_fog == 3)      bb_shader_uniform_v3(shader, "u_fog_color", 0, 0, 0);
          else if (want_fog == 2) bb_shader_uniform_v3(shader, "u_fog_color", 1, 1, 1);
          else bb_shader_uniform_v3(shader, "u_fog_color",
                                    bb_fog_.rgb[0], bb_fog_.rgb[1], bb_fog_.rgb[2]);
        }
      }
      bb_shader_uniform_i(shader, "u_fx", br.fx);
      bb_shader_uniform_i(shader, "u_twolight", br.twolight ? 1 : 0);   // BUG-229
      float color[4] = { br.r / 255.0f,
                         br.g / 255.0f,
                         br.b / 255.0f,
                         br.alpha * it.fade };

      // Durchscheinende Flaechen pruefen den Z-Puffer, schreiben aber nicht
      // hinein: im Original landet jede Flaeche, deren Brush nicht "ersetzen"
      // mischt, im durchsichtigen Durchgang mit ZMODE_CMPONLY (world.cpp,
      // model.cpp). Sonst verdeckt ein fast unsichtbares Sprite alles, was
      // danach in gleicher Tiefe kommt - die Funken im Menue von
      // blox-n-balls hinter den Sprites mit Alpha 0.05 (BUG-169).
      const bool want_zwrite = !(bb_brush_translucent_(br) || color[3] < 1.0f);
      if (want_zwrite != zwrite_on) {
        zwrite_on = want_zwrite;
        glDepthMask(want_zwrite ? GL_TRUE : GL_FALSE);
      }
      bb_shader_uniform_f(shader, "u_shininess", br.shininess);
      bb_texture_bind_(shader, br.tex);
      bb_mesh_draw_(&surf, shader, mvp, model, color, nullptr);
      bb_tris_rendered_ += surf.triCount;
    }
  }

  if (blend_on)  glDisable(GL_BLEND);
  if (fog_kind)  bb_shader_uniform_v3(shader, "u_fog_color",   // naechster Durchgang (Spiegel)
                                      bb_fog_.rgb[0], bb_fog_.rgb[1], bb_fog_.rgb[2]);
  if (!zwrite_on) glDepthMask(GL_TRUE);  // sonst loescht glClear den Z-Puffer nicht
  if (!cull_on)  glEnable(GL_CULL_FACE);
  if (!depth_on) glEnable(GL_DEPTH_TEST);
}

#endif // BB_MESH_H
