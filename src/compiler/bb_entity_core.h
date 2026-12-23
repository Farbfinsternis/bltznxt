#ifndef BB_ENTITY_CORE_H
#define BB_ENTITY_CORE_H

// Entity Handle System (3D-03) + Transform System (3D-04).
//
// Defines bb_Entity_ base struct, global handle map, Pivot entity, matrix math
// helpers, and all transform API (PositionEntity, RotateEntity, MoveEntity, …).
// All other entity types (Mesh, Camera, Light, Sprite) are defined in their
// own headers and inherit from bb_Entity_.

#include <algorithm>
#include <cmath>
#include <cstring>
#include <memory>
#include <unordered_map>
#include <vector>
#include "bb_string.h"
#include "bb_brush.h"   // bb_Brush_ - das Aussehen als Wert (3D-15)
#include "bb_system.h"  // bb_RuntimeError

// ============================================================
// Entity kind tag
// ============================================================

enum class bb_EntityKind_ {
  Pivot, Mesh, Camera, Light, Sprite, Mirror, Md2, Listener, Plane, Terrain
};

// stats3d[] des Originals (world.cpp): 0 = in der letzten UpdateWorld
// gepruefte Kollisionsdreiecke (bb_collision.h), 1 und 2 = die meisten Vertices
// und Dreiecke, die ein Terrain bisher gezeichnet hat (bb_terrain.h).
inline float bb_stats3d_[10] = {};

// Animation (3D-19, bb_animation.h). Hier nur vorab genannt: die Entity
// haelt beides ueber shared_ptr, das kommt mit einem unvollstaendigen Typ
// aus.
struct bb_AnimKeys_;
struct bb_Animator_;
inline std::shared_ptr<bb_Animator_> bb_animator_clone_(const bb_Animator_& a);

// ============================================================
// bb_Entity_ — polymorphic base for all 3D scene objects
// ============================================================

// Ein eingetragener Zusammenstoss, wie ObjCollision im Original: mit wem,
// wo, wann auf der Strecke, die Normale und welche Flaeche/welches Dreieck.
struct bb_ObjColl_ {
  int    with = 0;
  float  coords[3] = { 0, 0, 0 };
  float  time = 0;
  float  normal[3] = { 0, 0, 0 };
  int    surface = 0;   // Handle wie von GetSurface
  int    index = 65535; // wie Collision::index (unsigned short, ~0)
};

struct bb_Entity_ {
  int      handle  = 0;
  bbString name;
  int      parent  = 0;         // handle of parent entity, 0 = root
  std::vector<int> children;    // handles of direct children
  // Einfuegenummer: wann das Entity zuletzt in eine Geschwisterliste kam
  // (Erzeugung oder EntityParent). Im Original haengt Entity::insert() ans
  // Ende der Liste der Wurzeln bzw. der Kinder, und RenderWorld zaehlt die
  // Kameras in dieser Reihenfolge auf (BUG-129). Die Kinder stehen bei uns
  // ohnehin geordnet in `children`; fuer die Wurzeln sortiert diese Nummer.
  unsigned long long seq = 0;
  bool     visible = true;
  // Zeichenreihenfolge (3D-10). Am Original gemessen: > 0 zuerst und damit
  // hinter allem, < 0 zuletzt und damit vor allem; bei einem Wert ungleich 0
  // ist der Z-Puffer fuer dieses Entity abgeschaltet.
  int      order   = 0;

  // ---- Aussehen (3D-10, seit 3D-15 ein Brush) ----
  // Im Original ist das Aussehen einer Entity genau ein Brush: EntityColor
  // ruft m->setColor, und das schreibt in den Brush des Modells. Hier steht
  // es deshalb auch als einer - dann sind PaintEntity und GetEntityBrush
  // nichts weiter als Zuweisung und Kopie.
  bb_Brush_ brush;
  bool     autoFade = false;                  // EntityAutoFade gerufen?
  float    fadeNear = 0.0f, fadeFar = 0.0f;   // 0,0 blendet aus, nicht ab (BUG-268)

  // Local transform
  float px = 0, py = 0, pz = 0;   // position
  float rx = 0, ry = 0, rz = 0;   // rotation (Euler degrees, YXZ — same as Blitz3D)
  float sx = 1, sy = 1, sz = 1;   // scale

  // ---- Kollision und Picking (3D-17, 3D-18) ----
  // Vorgaben wie Object::Object im Original: Radien 1, Box -1..1, kein Typ,
  // kein Pick. `prev` ist die Weltlage beim letzten UpdateWorld - von dort
  // aus bewegt die Kollision das Entity (Object::getPrevWorldTform).
  int      collType = 0;
  float    collRadX = 1, collRadY = 1;
  float    collBoxA[3] = { -1, -1, -1 };
  float    collBoxB[3] = {  1,  1,  1 };
  int      pickMode = 0;
  bool     obscurer = false;
  std::vector<bb_ObjColl_> colls;
  float    prev[16] = {
    1,0,0,0,
    0,1,0,0,
    0,0,1,0,
    0,0,0,1
  };

  // ---- Animation (3D-19) ----
  // Wie Object im Original: `anim` sammelt, was SetAnimKey setzt (und was
  // ein Lader an Schluesseln mitbringt), bis AddAnimSeq bzw. der Lader es
  // als Sequenz in einen Animator uebernimmt. `animator` spielt die
  // Sequenzen ab; er sitzt an der Wurzel und bewegt alle Entities seiner
  // Liste. Beides wandert beim Klonen nicht mit - Object(const Object&)
  // laesst es leer, CopyEntity baut den Animator eigens nach.
  // `lastCopy` ist Object::last_copy: die zuletzt gemachte Kopie, damit der
  // kopierte Animator seine Entities in der Kopie wiederfindet.
  std::shared_ptr<const bb_AnimKeys_> anim;
  std::shared_ptr<bb_Animator_>       animator;
  int                                 lastCopy = 0;
  // Gewichte der Morph Targets (glTF, 3D-24), je Ziel eines. Steht hier und
  // nicht am Mesh, damit der Animator sie setzen kann wie Lage und Drehung;
  // Blitz3D selbst kennt keine Morph Targets.
  std::vector<float>                  morph_w;

  // World matrix (column-major 4×4), updated by UpdateWorld
  float world[16] = {
    1,0,0,0,
    0,1,0,0,
    0,0,1,0,
    0,0,0,1
  };

  virtual ~bb_Entity_() = default;
  virtual bb_EntityKind_ kind() const = 0;

  // Eine Kopie dieser Entity ohne Verwandtschaft (kein Handle, kein Parent,
  // keine Kinder) - das Gegenstueck zu Entity::clone() im Original.
  //
  // Die Vorgabe liefert einen **Pivot**, und das ist kein Notbehelf, sondern
  // die gemessene Regel: im Original ueberschreiben Camera, Light und Terrain
  // `clone()` nicht, erben also `Object::clone()`, das ein nacktes `Object`
  // baut (`blitz3d/object.h:29`). `EntityClass$(CopyEntity(light))` meldet im
  // Original darum "Pivot", ebenso fuer eine Kamera (gemessen 2026-09-11).
  // Wer eine Art wirklich kopierbar machen will, ueberschreibt hier.
  virtual std::unique_ptr<bb_Entity_> clone() const;

  // Nach CopyEntity, wenn der ganze Teilbaum kopiert ist: Verweise auf
  // andere Entities umhaengen (glTF-Knochen, 3D-24). `stamp` ist bb_entity_seq_
  // vor dem Kopieren - wer danach entstand, gehoert zu dieser Kopie.
  virtual void after_copy(unsigned long long /*stamp*/) {}
};

// ============================================================
// PivotEntity — empty transform node (no geometry)
// ============================================================

struct bb_PivotEntity_ : bb_Entity_ {
  bb_EntityKind_ kind() const override { return bb_EntityKind_::Pivot; }
};

// Den Entity-Teil von `src` nach `dst` uebernehmen: Name, Sichtbarkeit,
// Reihenfolge, Aussehen und die **lokale** Lage. Handle, Parent und Kinder
// bleiben aus, die setzt der Aufrufer.
//
// Das Original kopiert beim Pivot-Klon streng genommen kein Aussehen (der
// Brush sitzt dort in Model, nicht in Entity). Bei uns liegt er in
// bb_Entity_; ihn mitzunehmen ist nicht beobachtbar, weil ein Pivot nicht
// gezeichnet wird.
inline void bb_entity_copy_fields_(bb_Entity_& dst, const bb_Entity_& src) {
  dst.name     = src.name;
  dst.visible  = src.visible;
  dst.order    = src.order;
  dst.brush    = src.brush;
  dst.autoFade = src.autoFade;
  dst.fadeNear = src.fadeNear;
  dst.fadeFar  = src.fadeFar;
  dst.px = src.px; dst.py = src.py; dst.pz = src.pz;
  dst.rx = src.rx; dst.ry = src.ry; dst.rz = src.rz;
  dst.sx = src.sx; dst.sy = src.sy; dst.sz = src.sz;
  memcpy(dst.world, src.world, sizeof(dst.world));
  // Object::Object(const Object&) uebernimmt Kollisionstyp, Radien, Box und
  // Pickmodus und ruft danach reset(): die Trefferliste bleibt leer, die
  // vorige Lage ist die aktuelle.
  dst.collType = src.collType;
  dst.collRadX = src.collRadX; dst.collRadY = src.collRadY;
  memcpy(dst.collBoxA, src.collBoxA, sizeof(dst.collBoxA));
  memcpy(dst.collBoxB, src.collBoxB, sizeof(dst.collBoxB));
  dst.pickMode = src.pickMode;
  dst.obscurer = src.obscurer;
  dst.morph_w  = src.morph_w;
  dst.colls.clear();
  memcpy(dst.prev, src.world, sizeof(dst.prev));
}

inline std::unique_ptr<bb_Entity_> bb_Entity_::clone() const {
  auto c = std::make_unique<bb_PivotEntity_>();
  bb_entity_copy_fields_(*c, *this);
  return c;
}

// ============================================================
// Global entity registry
// ============================================================

inline std::unordered_map<int, std::unique_ptr<bb_Entity_>> bb_entities_;
inline int bb_entity_next_id_ = 1;
inline unsigned long long bb_entity_seq_ = 0;

// Returns a raw pointer to the entity, or nullptr if handle is invalid.
inline bb_Entity_* bb_entity_get_(int h) {
  auto it = bb_entities_.find(h);
  return (it != bb_entities_.end()) ? it->second.get() : nullptr;
}

// ---- Handle-Pruefung der Befehle (BUG-170) ----
// Wie der Debug-Modus des Originals (debugEntity, debugModel, debugParent in
// bbblitz3d.cpp), aber immer: ein ungueltiges Handle beendet das Programm
// mit dessen Meldung. Im Release-Modus prueft das Original nichts - dort
// stuerzt Handle 0 mit "Memory access violation" ab, ein freigegebenes
// Entity liefert still seinen alten Wert, und CameraZoom auf einen Wuerfel
// schreibt in fremden Speicher (gemessen 2026-09-23). Das ist Zufall und
// wird nicht nachgebaut. Die Helfer ohne _chk_ bleiben fuer interne Wege,
// in denen ein fehlendes Entity erlaubt ist.
inline bb_Entity_* bb_ent_chk_(int h) {
  bb_Entity_* e = bb_entity_get_(h);
  if (!e) bb_RuntimeError("Entity does not exist");
  return e;
}

// Parent 0 heisst "keiner" und ist erlaubt.
inline void bb_parent_chk_(int p) {
  if (p && !bb_entity_get_(p)) bb_RuntimeError("Parent entity does not exist");
}

// Model im Original: Mesh, Sprite, MD2, Plane, Terrain (auch BSP, das es hier
// noch nicht gibt). Kamera, Licht, Pivot und Spiegel sind keine.
inline bb_Entity_* bb_model_chk_(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  const bb_EntityKind_ k = e->kind();
  if (k != bb_EntityKind_::Mesh && k != bb_EntityKind_::Sprite &&
      k != bb_EntityKind_::Md2 && k != bb_EntityKind_::Plane &&
      k != bb_EntityKind_::Terrain)
    bb_RuntimeError("Entity is not a model");
  return e;
}

// ============================================================
// Internal: register a freshly-created entity with an optional parent.
// Returns the assigned handle.
// ============================================================

inline int bb_entity_register_(std::unique_ptr<bb_Entity_> ent, int parent) {
  bb_parent_chk_(parent);   // debugParent in jedem Create/Load des Originals
  int h = bb_entity_next_id_++;
  ent->handle = h;
  ent->parent = parent;
  ent->seq = ++bb_entity_seq_;
  if (parent) {
    bb_Entity_* p = bb_entity_get_(parent);
    if (p) p->children.push_back(h);
  }
  bb_entities_[h] = std::move(ent);
  return h;
}

// ============================================================
// FreeEntity — recursively destroys an entity and all its descendants.
// ============================================================

inline void bb_free_entity_(int h) {
  bb_Entity_* e = bb_entity_get_(h);
  if (!e) return;

  // Recurse into children first (copy vector — it gets modified during recursion)
  std::vector<int> kids = e->children;
  for (int c : kids) bb_free_entity_(c);

  // Detach from parent's child list
  if (e->parent) {
    bb_Entity_* p = bb_entity_get_(e->parent);
    if (p) {
      auto& ch = p->children;
      ch.erase(std::remove(ch.begin(), ch.end(), h), ch.end());
    }
  }

  bb_entities_.erase(h);
}

// Handle 0 ist erlaubt und tut nichts, auch im Debug-Modus des Originals
// (bbFreeEntity: "if( !e ) return" vor debugEntity). Alte Programme raeumen so
// Variablen auf, die nie belegt waren (BUG-264, DGX9142).
void bb_FreeEntity(int h) {
  if (!h) return;
  bb_ent_chk_(h);
  bb_free_entity_(h);
}

// ============================================================
// CreatePivot
// ============================================================

int bb_CreatePivot(int parent) {
  return bb_entity_register_(std::make_unique<bb_PivotEntity_>(), parent);
}

// ============================================================
// Visibility
// ============================================================

void bb_HideEntity(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (e) e->visible = false;
}

// bbShowEntity ruft danach Object::reset: Trefferliste leer, vorige Lage =
// aktuelle, damit ein Entity, das versteckt bewegt wurde, nicht durch alles
// hindurch "zurueckfaehrt" (BUG-260).
void bb_ResetEntity(int h);
void bb_ShowEntity(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  e->visible = true;
  bb_ResetEntity(h);
}

// Wirkt ein Entity in RenderWorld mit? Nur, wenn es selbst und jeder Vorfahr
// sichtbar ist - Entity::enumVisible im Original bricht an einem versteckten
// Entity ab, bevor es die Kinder durchlaeuft. Gemessen am 2026-09-17 fuer
// Meshes, Lichter und Kameras (BUG-136). Das eigene Flag bleibt dabei
// unberuehrt: ein selbst verstecktes Kind bleibt versteckt, wenn der
// Elternteil wieder gezeigt wird.
inline bool bb_entity_shown_(const bb_Entity_* e) {
  while (e) {
    if (!e->visible) return false;
    e = e->parent ? bb_entity_get_(e->parent) : nullptr;
  }
  return true;
}

// ============================================================
// Name (NameEntity = setter, EntityName = getter, like Blitz3D)
// ============================================================

void bb_NameEntity(int h, const bbString& name) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (e) e->name = name;
}

bbString bb_EntityName(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  return e ? e->name : bbString{};
}

// ============================================================
// Matrix math helpers (column-major 4×4)
// Convention: m[col*4 + row], so m[12/13/14] = translation.
// ============================================================

static const float BB_PI_ = 3.14159265358979323846f;
static const float BB_D2R_ = BB_PI_ / 180.0f;
static const float BB_R2D_ = 180.0f / BB_PI_;

static inline void mat4_identity_(float m[16]) {
  memset(m, 0, 64);
  m[0] = m[5] = m[10] = m[15] = 1.0f;
}

// C = A * B  (both column-major)
static inline void mat4_mul_(float out[16], const float a[16], const float b[16]) {
  float tmp[16];
  for (int col = 0; col < 4; ++col)
    for (int row = 0; row < 4; ++row) {
      float v = 0;
      for (int k = 0; k < 4; ++k) v += a[k*4+row] * b[col*4+k];
      tmp[col*4+row] = v;
    }
  memcpy(out, tmp, 64);
}

static inline void mat4_make_translate_(float m[16], float x, float y, float z) {
  mat4_identity_(m);
  m[12] = x; m[13] = y; m[14] = z;
}

static inline void mat4_make_scale_(float m[16], float x, float y, float z) {
  mat4_identity_(m);
  m[0] = x; m[5] = y; m[10] = z;
}

// Combined Euler rotation YXZ (Blitz3D convention): R = Ry * Rx * Rz
// Derived analytically to avoid 3× matmul overhead.
//
// Die drei Einzelmatrizen stehen im Original in `blitz3d/geom.h:450`, jeweils
// als ihre drei Spalten geschrieben:
//
//   pitchMatrix(q)  (1,0,0)      (0,cos,sin)   (0,-sin,cos)
//   yawMatrix(q)    (cos,0,sin)  (0,1,0)       (-sin,0,cos)
//   rollMatrix(q)   (cos,sin,0)  (-sin,cos,0)  (0,0,1)
//
// und rotationMatrix ist yawMatrix*pitchMatrix*rollMatrix - dieselbe
// Reihenfolge wie hier. Bis zum 2026-09-11 stand **sy hier mit umgekehrtem
// Vorzeichen**: Pitch und Roll stimmten, die Gierdrehung lief herum
// (BUG-84). Gemessen hat das eine Kamera gezeigt, die nach `RotateEntity
// cam,0,90,0` im Original nach -X blickt und bei uns nach +X.
static inline void mat4_make_euler_YXZ_(float m[16],
                                         float rx_d, float ry_d, float rz_d) {
  float rx = rx_d * BB_D2R_, ry = ry_d * BB_D2R_, rz = rz_d * BB_D2R_;
  float cx = cosf(rx), sx = sinf(rx);
  float cy = cosf(ry), sy = sinf(ry);
  float cz = cosf(rz), sz = sinf(rz);
  // Column 0
  m[0] = cy*cz - sy*sx*sz;   m[1] = cx*sz;  m[2]  = sy*cz + cy*sx*sz;   m[3]  = 0;
  // Column 1
  m[4] = -cy*sz - sy*sx*cz;  m[5] = cx*cz;  m[6]  = -sy*sz + cy*sx*cz;  m[7]  = 0;
  // Column 2
  m[8] = -sy*cx;              m[9] = -sx;    m[10] = cy*cx;               m[11] = 0;
  // Column 3
  m[12] = 0; m[13] = 0; m[14] = 0; m[15] = 1;
}

// Local TRS matrix:  T * (Ry*Rx*Rz) * S
static inline void mat4_local_(float out[16], const bb_Entity_* e) {
  float R[16], S[16], RS[16], T[16];
  mat4_make_euler_YXZ_(R, e->rx, e->ry, e->rz);
  mat4_make_scale_(S, e->sx, e->sy, e->sz);
  mat4_mul_(RS, R, S);
  mat4_make_translate_(T, e->px, e->py, e->pz);
  mat4_mul_(out, T, RS);
}

// General 4×4 inverse (Mesa GLU algorithm, column-major).
// Returns false if matrix is singular.
static inline bool mat4_inverse_(float inv[16], const float m[16]) {
  inv[0]  =  m[5]*m[10]*m[15] - m[5]*m[11]*m[14] - m[9]*m[6]*m[15]
           + m[9]*m[7]*m[14]  + m[13]*m[6]*m[11]  - m[13]*m[7]*m[10];
  inv[4]  = -m[4]*m[10]*m[15] + m[4]*m[11]*m[14]  + m[8]*m[6]*m[15]
           - m[8]*m[7]*m[14]  - m[12]*m[6]*m[11]  + m[12]*m[7]*m[10];
  inv[8]  =  m[4]*m[9]*m[15]  - m[4]*m[11]*m[13]  - m[8]*m[5]*m[15]
           + m[8]*m[7]*m[13]  + m[12]*m[5]*m[11]  - m[12]*m[7]*m[9];
  inv[12] = -m[4]*m[9]*m[14]  + m[4]*m[10]*m[13]  + m[8]*m[5]*m[14]
           - m[8]*m[6]*m[13]  - m[12]*m[5]*m[10]  + m[12]*m[6]*m[9];
  inv[1]  = -m[1]*m[10]*m[15] + m[1]*m[11]*m[14]  + m[9]*m[2]*m[15]
           - m[9]*m[3]*m[14]  - m[13]*m[2]*m[11]  + m[13]*m[3]*m[10];
  inv[5]  =  m[0]*m[10]*m[15] - m[0]*m[11]*m[14]  - m[8]*m[2]*m[15]
           + m[8]*m[3]*m[14]  + m[12]*m[2]*m[11]  - m[12]*m[3]*m[10];
  inv[9]  = -m[0]*m[9]*m[15]  + m[0]*m[11]*m[13]  + m[8]*m[1]*m[15]
           - m[8]*m[3]*m[13]  - m[12]*m[1]*m[11]  + m[12]*m[3]*m[9];
  inv[13] =  m[0]*m[9]*m[14]  - m[0]*m[10]*m[13]  - m[8]*m[1]*m[14]
           + m[8]*m[2]*m[13]  + m[12]*m[1]*m[10]  - m[12]*m[2]*m[9];
  inv[2]  =  m[1]*m[6]*m[15]  - m[1]*m[7]*m[14]   - m[5]*m[2]*m[15]
           + m[5]*m[3]*m[14]  + m[13]*m[2]*m[7]   - m[13]*m[3]*m[6];
  inv[6]  = -m[0]*m[6]*m[15]  + m[0]*m[7]*m[14]   + m[4]*m[2]*m[15]
           - m[4]*m[3]*m[14]  - m[12]*m[2]*m[7]   + m[12]*m[3]*m[6];
  inv[10] =  m[0]*m[5]*m[15]  - m[0]*m[7]*m[13]   - m[4]*m[1]*m[15]
           + m[4]*m[3]*m[13]  + m[12]*m[1]*m[7]   - m[12]*m[3]*m[5];
  inv[14] = -m[0]*m[5]*m[14]  + m[0]*m[6]*m[13]   + m[4]*m[1]*m[14]
           - m[4]*m[2]*m[13]  - m[12]*m[1]*m[6]   + m[12]*m[2]*m[5];
  inv[3]  = -m[1]*m[6]*m[11]  + m[1]*m[7]*m[10]   + m[5]*m[2]*m[11]
           - m[5]*m[3]*m[10]  - m[9]*m[2]*m[7]    + m[9]*m[3]*m[6];
  inv[7]  =  m[0]*m[6]*m[11]  - m[0]*m[7]*m[10]   - m[4]*m[2]*m[11]
           + m[4]*m[3]*m[10]  + m[8]*m[2]*m[7]    - m[8]*m[3]*m[6];
  inv[11] = -m[0]*m[5]*m[11]  + m[0]*m[7]*m[9]    + m[4]*m[1]*m[11]
           - m[4]*m[3]*m[9]   - m[8]*m[1]*m[7]    + m[8]*m[3]*m[5];
  inv[15] =  m[0]*m[5]*m[10]  - m[0]*m[6]*m[9]    - m[4]*m[1]*m[10]
           + m[4]*m[2]*m[9]   + m[8]*m[1]*m[6]    - m[8]*m[2]*m[5];
  float det = m[0]*inv[0] + m[1]*inv[4] + m[2]*inv[8] + m[3]*inv[12];
  if (fabsf(det) < 1e-10f) return false;
  float idet = 1.0f / det;
  for (int i = 0; i < 16; ++i) inv[i] *= idet;
  return true;
}

// Transform a point (w=1) by a column-major 4×4 matrix.
static inline void mat4_xform_pt_(float out[3], const float m[16],
                                   float x, float y, float z) {
  out[0] = m[0]*x + m[4]*y + m[8]*z  + m[12];
  out[1] = m[1]*x + m[5]*y + m[9]*z  + m[13];
  out[2] = m[2]*x + m[6]*y + m[10]*z + m[14];
}

// Die drei Achsen einer Matrix senkrecht zueinander stellen, wie
// Matrix::orthogonalize in geom.h: k normieren, i = (j x k) normiert,
// j = k x i. Die Verschiebung bleibt stehen.
static inline void mat4_orthogonalize_(float out[16], const float m[16]) {
  float i[3], j[3], k[3];
  for (int n = 0; n < 3; ++n) { i[n] = m[n]; j[n] = m[4+n]; k[n] = m[8+n]; }
  auto norm = [](float* v) {
    const float l = sqrtf(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]);
    if (l > 0) { v[0] /= l; v[1] /= l; v[2] /= l; }
  };
  auto cross = [](const float* a, const float* b, float* o) {
    const float x = a[1]*b[2] - a[2]*b[1];
    const float y = a[2]*b[0] - a[0]*b[2];
    const float z = a[0]*b[1] - a[1]*b[0];
    o[0] = x; o[1] = y; o[2] = z;
  };
  norm(k);
  cross(j, k, i);
  norm(i);
  cross(k, i, j);
  memcpy(out, m, 64);
  for (int n = 0; n < 3; ++n) { out[n] = i[n]; out[4+n] = j[n]; out[8+n] = k[n]; }
}

// Extract YXZ Euler angles (degrees) from a column-major world matrix
// (upper 3×3 may include uniform or non-uniform scale — columns are normalized).
static inline void mat4_extract_euler_YXZ_(const float m[16],
                                            float& rx, float& ry, float& rz) {
  float sx = sqrtf(m[0]*m[0] + m[1]*m[1] + m[2]*m[2]);
  float sy = sqrtf(m[4]*m[4] + m[5]*m[5] + m[6]*m[6]);
  float sz = sqrtf(m[8]*m[8] + m[9]*m[9] + m[10]*m[10]);
  if (sx < 1e-8f) sx = 1;
  if (sy < 1e-8f) sy = 1;
  if (sz < 1e-8f) sz = 1;
  // Normalised rotation elements (row 1)
  float r10 = m[1]/sx;   // cx*sz
  // Bei einer halben Drehung ist dieser Zaehler eine Null, und ihr
  // VORZEICHEN entscheidet im atan2 unten, ob der Rollwert +180 oder
  // -180 wird - zwei Namen fuer dieselbe Lage. Am Original gemessen
  // (2026-09-10) ist es dort +180: "RotateEntity e,200,0,0" liefert
  // Roll 180, ebenso "RotateEntity e,100,30,0". Eine negative Null aus
  // der Matrixmultiplikation wuerde uns -180 liefern, deshalb wird sie
  // hier eingeebnet. Der YAW-Zaehler bleibt unberuehrt: dort meldet das
  // Original im selben Kippfall -180, hat also dieselbe negative Null.
  if (r10 == 0.0f) r10 = 0.0f;
  float r11 = m[5]/sy;   // cx*cz
  float r12 = m[9]/sz;   // -sx  → rx = asin(-r12)
  float r02 = m[8]/sz;   // -sy*cx  (das Vorzeichen kommt unten dazu, BUG-84)
  float r22 = m[10]/sz;  // cy*cx
  float pit = asinf(std::max(-1.0f, std::min(1.0f, -r12)));
  rx = pit * BB_R2D_;
  float cp = cosf(pit);
  if (cp > 1e-4f) {
    ry = atan2f(-r02/cp, r22/cp) * BB_R2D_;
    rz = atan2f(r10/cp, r11/cp) * BB_R2D_;
  } else {
    // Gimbal lock — roll assigned arbitrarily, yaw=0
    ry = 0;
    rz = atan2f(-m[4]/sy, m[0]/sx) * BB_R2D_;
  }
}

// ============================================================
// Scene-graph update helpers
// ============================================================

// Recursive DFS: compute world matrix for e and all its descendants.
static inline void bb_update_entity_world_(bb_Entity_* e,
                                            const float* parent_world) {
  float local[16];
  mat4_local_(local, e);
  if (parent_world) mat4_mul_(e->world, parent_world, local);
  else              memcpy(e->world, local, 64);
  for (int ch : e->children) {
    bb_Entity_* c = bb_entity_get_(ch);
    if (c) bb_update_entity_world_(c, e->world);
  }
}

// Called by bb_UpdateWorld() in bb_graphics3d.h.
inline void bb_entity_update_all_() {
  for (auto& [h, e] : bb_entities_)
    if (e->parent == 0)
      bb_update_entity_world_(e.get(), nullptr);
}

// Die Weltmatrix **dieser einen** Entity auffrischen, ohne die ganze Szene zu
// durchlaufen: die Elternkette hinauf sammeln, dann von der Wurzel herab
// rechnen. Die Kinder bleiben unberuehrt - wer sie braucht, nimmt
// bb_update_entity_world_.
//
// Das Original kennt diesen Schritt nicht, weil `getWorldTform()` dort
// verzoegert nachrechnet, sobald jemand liest. Bei uns schreibt nur
// bb_UpdateWorld die Matrix, weshalb ein `PositionEntity` gefolgt von einem
// lesenden Befehl mit der Lage der vorigen Runde rechnet (BUG-71). Gemessen
// am Original (2026-09-11): `TFormPoint` liefert dort **ohne** UpdateWorld
// dasselbe wie damit.
inline void bb_entity_refresh_world_(bb_Entity_* e) {
  if (!e) return;
  std::vector<bb_Entity_*> kette;
  for (bb_Entity_* p = e; p; p = p->parent ? bb_entity_get_(p->parent) : nullptr)
    kette.push_back(p);
  for (auto it = kette.rbegin(); it != kette.rend(); ++it) {
    bb_Entity_* c = *it;
    float local[16];
    mat4_local_(local, c);
    bb_Entity_* p = c->parent ? bb_entity_get_(c->parent) : nullptr;
    if (p) mat4_mul_(c->world, p->world, local);
    else   memcpy(c->world, local, 64);
  }
}

// ============================================================
// TFormPoint / TFormVector / TFormNormal (+ TFormedX/Y/Z)
// ============================================================

// Das Ergebnis der letzten Umrechnung. Im Original genau dasselbe: ein
// statisches `Vector tformed` in bbblitz3d.cpp, das alle drei Befehle
// beschreiben und die drei Getter lesen.
inline float bb_tformed_[3] = { 0, 0, 0 };

// Nur den 3x3-Anteil anwenden - ein Vektor traegt keine Verschiebung.
static inline void mat4_xform_vec_(float out[3], const float m[16],
                                    float x, float y, float z) {
  out[0] = m[0]*x + m[4]*y + m[8]*z;
  out[1] = m[1]*x + m[5]*y + m[9]*z;
  out[2] = m[2]*x + m[6]*y + m[10]*z;
}

// Die Kofaktormatrix des 3x3-Anteils, Spalte fuer Spalte aus
// `Matrix::cofactor()` (`blitz3d/geom.h:304`) uebernommen. Unsere Spalten
// m[0..2], m[4..6], m[8..10] entsprechen dort i, j, k.
//
// Sie ist det(M) * (M^-1)^T und damit die richtige Matrix fuer eine
// **Normale**: bei ungleichmaessiger Skalierung bleibt sie senkrecht auf der
// Flaeche, waehrend die Matrix selbst sie verkippen wuerde.
static inline void mat4_cofactor3_(float out[9], const float m[16]) {
  const float ix = m[0], iy = m[1], iz = m[2];
  const float jx = m[4], jy = m[5], jz = m[6];
  const float kx = m[8], ky = m[9], kz = m[10];
  out[0] =  (jy*kz - jz*ky); out[1] = -(jx*kz - jz*kx); out[2] =  (jx*ky - jy*kx);
  out[3] = -(iy*kz - iz*ky); out[4] =  (ix*kz - iz*kx); out[5] = -(ix*ky - iy*kx);
  out[6] =  (iy*jz - iz*jy); out[7] = -(ix*jz - iz*jx); out[8] =  (ix*jy - iy*jx);
}

static inline void mat3_xform_vec_(float out[3], const float c[9],
                                    float x, float y, float z) {
  out[0] = c[0]*x + c[3]*y + c[6]*z;
  out[1] = c[1]*x + c[4]*y + c[7]*z;
  out[2] = c[2]*x + c[5]*y + c[8]*z;
}

// Die aufgefrischte Weltmatrix einer Entity.
//
// **Jeder Befehl, der die Weltlage liest, geht hier durch** - das ist die
// Antwort auf BUG-71. Im Original stellt sich die Frage nicht: dort rechnet
// `getWorldTform()` nach, sobald jemand liest, und ein frisches
// `PositionEntity` wirkt sofort. Bei uns schrieb lange nur bb_UpdateWorld die
// Matrix, also rechnete jeder Leser mit der Lage der vorigen Runde.
//
// Die Korrektheit sitzt bewusst **am Lesepunkt** und nicht in einem
// Gueltig-Kennzeichen an den einundzwanzig Stellen, die die lokale Lage
// setzen. Ein vergessenes Kennzeichen waere genau die Sorte Fehler, die wir
// jagen - still und ohne Meldung; ein vergessener Lesepunkt faellt dagegen im
// Vergleich gegen das Original sofort auf.
static inline const float* bb_entity_world_(bb_Entity_* e) {
  bb_entity_refresh_world_(e);
  return e->world;
}

// Dasselbe ueber ein Handle. Gibt nullptr fuer Handle 0 - das ist im Original
// der Weltraum, und dort geschieht nichts.
// 0 ist der Weltraum; jedes andere Handle muss existieren (bbTFormPoint:
// `if( src ) debugEntity(src)`).
static inline const float* bb_tform_world_(int h) {
  if (!h) return nullptr;
  return bb_entity_world_(bb_ent_chk_(h));
}

// Weltdrehung wie Entity::getWorldRotation im Original: das Produkt der
// Drehungen von der Wurzel bis `e`, **ohne Skalierung** (BUG-149). Die
// Weltmatrix taugt dafuer nicht - unter ungleichmaessiger Skalierung eines
// Vorfahren stehen ihre Spalten nicht mehr senkrecht. `self` = false laesst
// die eigene Drehung weg und liefert die des Elternteils.
static inline void bb_entity_world_rot_(const bb_Entity_* e, float M[16], bool self = true) {
  mat4_identity_(M);
  if (self) mat4_make_euler_YXZ_(M, e->rx, e->ry, e->rz);
  for (bb_Entity_* q = e->parent ? bb_entity_get_(e->parent) : nullptr; q;
       q = q->parent ? bb_entity_get_(q->parent) : nullptr) {
    float R[16];
    mat4_make_euler_YXZ_(R, q->rx, q->ry, q->rz);
    mat4_mul_(M, R, M);
  }
}

// Gegenstueck zu Entity::setWorldRotation: lokale Drehung = P^T * W mit P
// der Weltdrehung des Elternteils (orthonormal, also P^-1 = P^T).
static inline void bb_entity_set_world_rot_(bb_Entity_* e, const float W[16]) {
  float P[16], Pt[16], N[16];
  bb_entity_world_rot_(e, P, false);
  mat4_identity_(Pt);
  for (int c = 0; c < 3; ++c)
    for (int r = 0; r < 3; ++r) Pt[c*4+r] = P[r*4+c];
  mat4_mul_(N, Pt, W);
  mat4_extract_euler_YXZ_(N, e->rx, e->ry, e->rz);
}

// src == 0 bedeutet Weltraum, dest == 0 ebenso. Die Reihenfolge ist die des
// Originals: erst mit der Quelle in den Weltraum, dann mit der Inversen des
// Ziels hinein (`bbblitz3d.cpp:1608`).
void bb_TFormPoint(float x, float y, float z, int src, int dest) {
  float p[3] = { x, y, z };
  if (const float* w = bb_tform_world_(src))
    mat4_xform_pt_(p, w, p[0], p[1], p[2]);
  if (const float* w = bb_tform_world_(dest)) {
    float inv[16];
    if (mat4_inverse_(inv, w)) mat4_xform_pt_(p, inv, p[0], p[1], p[2]);
  }
  bb_tformed_[0] = p[0]; bb_tformed_[1] = p[1]; bb_tformed_[2] = p[2];
}

void bb_TFormVector(float x, float y, float z, int src, int dest) {
  float p[3] = { x, y, z };
  if (const float* w = bb_tform_world_(src))
    mat4_xform_vec_(p, w, p[0], p[1], p[2]);
  if (const float* w = bb_tform_world_(dest)) {
    float inv[16];
    if (mat4_inverse_(inv, w)) mat4_xform_vec_(p, inv, p[0], p[1], p[2]);
  }
  bb_tformed_[0] = p[0]; bb_tformed_[1] = p[1]; bb_tformed_[2] = p[2];
}

// **Nicht** dasselbe wie TFormVector plus Normalisierung, auch wenn die Doku
// genau das behauptet ("This is exactly the same as TFormVector but with one
// added feature"). Der Quelltext nimmt die Kofaktormatrix, und gemessen am
// Original (2026-09-11) trennen sich beide, sobald ungleichmaessig skaliert
// wird: bei Skalierung 1,2,4 und Gierung 90 liefert `TFormNormal 1,1,0` die
// Werte (0, 0.447, 0.894), ein von Hand normalisiertes `TFormVector` dagegen
// (0, 0.894, 0.447).
//
// Der Nullvektor ergibt NaN, weil `Vector::normalize()` im Original ohne
// Schutz durch die Laenge teilt - hier ebenso, und zwar absichtlich.
void bb_TFormNormal(float x, float y, float z, int src, int dest) {
  float p[3] = { x, y, z };
  if (const float* w = bb_tform_world_(src)) {
    float c[9];
    mat4_cofactor3_(c, w);
    mat3_xform_vec_(p, c, p[0], p[1], p[2]);
  }
  if (const float* w = bb_tform_world_(dest)) {
    float inv[16];
    if (mat4_inverse_(inv, w)) {
      float c[9];
      mat4_cofactor3_(c, inv);
      mat3_xform_vec_(p, c, p[0], p[1], p[2]);
    }
  }
  float len = sqrtf(p[0]*p[0] + p[1]*p[1] + p[2]*p[2]);
  bb_tformed_[0] = p[0]/len; bb_tformed_[1] = p[1]/len; bb_tformed_[2] = p[2]/len;
}

float bb_TFormedX() { return bb_tformed_[0]; }
float bb_TFormedY() { return bb_tformed_[1]; }
float bb_TFormedZ() { return bb_tformed_[2]; }

// ============================================================
// CopyEntity
// ============================================================

// Steht hier unten und nicht bei CreatePivot, weil die frische Kopie ihre
// Weltmatrix braucht: unsere Getter lesen `world` direkt und nur
// bb_UpdateWorld schreibt es, im Original rechnet der Getter selbst nach.
// Ohne das traegt eine Kopie mit Parent bis zum naechsten UpdateWorld die
// Weltlage des Originals.

// Den Teilbaum kopieren - erst die Entity selbst, dann rekursiv die Kinder
// an die Kopie. Genau die Reihenfolge von Object::copy() im Original
// (`blitz3d/object.cpp:28`), damit auch die Handles in derselben Folge
// vergeben werden.
inline int bb_copy_entity_tree_(int h, int parent) {
  bb_Entity_* e = bb_entity_get_(h);
  if (!e) return 0;

  std::unique_ptr<bb_Entity_> c = e->clone();
  if (!c) return 0;
  // Die Kopie ist immer sichtbar, auch jedes mitkopierte Kind - gemessen am
  // 2026-09-17 mit versteckter Vorlage, verstecktem Kind in sichtbarer
  // Vorlage und beidem (BUG-128). Der Quelltext (Entity::Entity(const
  // Entity&)) uebernimmt _visible zwar, das laufende 11.8 tut es nicht.
  c->visible = true;

  // Kopie der Kinderliste: die Rekursion haengt an die **Kopie** an, aber
  // ein Kind koennte im Prinzip dieselbe Liste beruehren.
  const std::vector<int> kids = e->children;

  int nh = bb_entity_register_(std::move(c), parent);
  e->lastCopy = nh;
  for (int k : kids) bb_copy_entity_tree_(k, nh);
  // Erst nach den Kindern, wie Object::copy: der Animator der Kopie sucht
  // seine Entities ueber lastCopy, und die gibt es jetzt alle.
  if (e->animator) bb_entity_get_(nh)->animator = bb_animator_clone_(*e->animator);
  return nh;
}

// Am Original gemessen (2026-09-11): Name, lokale Lage und Winkel wandern
// mit, die Kinder werden rekursiv mitkopiert (samt Enkeln), ohne Parent ist
// die Kopie eine Wurzel, und mit Parent bleibt die **lokale** Lage stehen -
// die Doku ("created at the parent entity's position") beschreibt nur den
// Fall, dass das Original lokal auf 0,0,0 sitzt. Die Sichtbarkeit wandert
// nicht mit: jede Kopie ist sichtbar (BUG-128, siehe bb_copy_entity_tree_).
int bb_CopyEntity(int h, int parent) {
  bb_ent_chk_(h);
  bb_parent_chk_(parent);
  const unsigned long long stamp = bb_entity_seq_;
  int nh = bb_copy_entity_tree_(h, parent);
  if (!nh) return 0;
  std::vector<int> todo{ nh };
  while (!todo.empty()) {
    bb_Entity_* e = bb_entity_get_(todo.back());
    todo.pop_back();
    if (!e) continue;
    e->after_copy(stamp);
    todo.insert(todo.end(), e->children.begin(), e->children.end());
  }

  bb_Entity_* ne = bb_entity_get_(nh);
  bb_Entity_* p  = parent ? bb_entity_get_(parent) : nullptr;
  if (ne) bb_update_entity_world_(ne, p ? p->world : nullptr);
  return nh;
}

// ============================================================
// Position / Move / Translate
// ============================================================

// Set local (glob=0) or world (glob=1) position.
void bb_PositionEntity(int h, float x, float y, float z, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  if (!glob || e->parent == 0) {
    e->px = x; e->py = y; e->pz = z;
  } else {
    // Convert world position to parent-local space.
    bb_Entity_* p = bb_entity_get_(e->parent);
    if (!p) { e->px = x; e->py = y; e->pz = z; return; }
    float inv[16];
    if (mat4_inverse_(inv, bb_entity_world_(p))) {
      float lp[3];
      mat4_xform_pt_(lp, inv, x, y, z);
      e->px = lp[0]; e->py = lp[1]; e->pz = lp[2];
    } else {
      e->px = x; e->py = y; e->pz = z;
    }
  }
}

// Move in entity-local orientation (forward/up/right relative to entity).
void bb_MoveEntity(int h, float dx, float dy, float dz) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  float R[16];
  mat4_make_euler_YXZ_(R, e->rx, e->ry, e->rz);
  // R columns 0/1/2 are entity X/Y/Z axes in parent-local space
  e->px += dx * R[0] + dy * R[4] + dz * R[8];
  e->py += dx * R[1] + dy * R[5] + dz * R[9];
  e->pz += dx * R[2] + dy * R[6] + dz * R[10];
}

// Translate by delta.  glob=0 → parent space; glob=1 → world space.
// Anders als MoveEntity wirkt die eigene Drehung nicht (BUG-145, am Original
// gemessen 2026-09-17): der lokale Zweig addiert das Delta unveraendert zur
// Position im Raum des Elternteils.
void bb_TranslateEntity(int h, float dx, float dy, float dz, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  if (glob == 0) {
    e->px += dx; e->py += dy; e->pz += dz;
  } else {
    // World space delta → convert to parent-local space
    if (e->parent == 0) {
      e->px += dx; e->py += dy; e->pz += dz;
    } else {
      bb_Entity_* p = bb_entity_get_(e->parent);
      if (!p) { e->px += dx; e->py += dy; e->pz += dz; return; }
      float inv[16];
      if (mat4_inverse_(inv, bb_entity_world_(p))) {
        float d[3];
        // Transform delta as a vector (no translation)
        d[0] = inv[0]*dx + inv[4]*dy + inv[8]*dz;
        d[1] = inv[1]*dx + inv[5]*dy + inv[9]*dz;
        d[2] = inv[2]*dx + inv[6]*dy + inv[10]*dz;
        e->px += d[0]; e->py += d[1]; e->pz += d[2];
      } else {
        e->px += dx; e->py += dy; e->pz += dz;
      }
    }
  }
}

// ============================================================
// Rotation
// ============================================================

// Set absolute rotation.  glob=0 → set local; glob=1 → set world rotation.
void bb_RotateEntity(int h, float rx, float ry, float rz, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  if (!glob || e->parent == 0) {
    e->rx = rx; e->ry = ry; e->rz = rz;
  } else {
    // Weltdrehung setzen wie setWorldRotation, ohne Skalierung der Eltern
    // (BUG-149).
    float W[16];
    mat4_make_euler_YXZ_(W, rx, ry, rz);
    bb_entity_set_world_rot_(e, W);
  }
}

// Apply relative rotation delta.  glob=0 → entity-local; glob=1 → world space.
// Wie bbTurnEntity (bbblitz3d.cpp, BUG-148, am Original gemessen 2026-09-17):
// lokal wird die Drehung an die bestehende angehaengt (Lage * Delta), also um
// die eigenen Achsen gedreht - Winkel addieren stimmt nur fuer einen einzelnen
// Aufruf ab Nulllage. Global kommt sie vor die Weltdrehung (Delta * Welt) und
// wird in den Raum des Elternteils zurueckgerechnet (setWorldRotation). Die
// Weltdrehung ist wie Entity::getWorldRotation reine Drehung, Skalierungen der
// Eltern wirken nicht.
void bb_TurnEntity(int h, float drx, float dry, float drz, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  float L[16], D[16], N[16];
  mat4_make_euler_YXZ_(L, e->rx, e->ry, e->rz);
  mat4_make_euler_YXZ_(D, drx, dry, drz);
  if (glob == 0) {
    mat4_mul_(N, L, D);
  } else {
    // neu Welt = D * Welt, zurueck in den Raum des Elternteils
    float W[16], T[16];
    bb_entity_world_rot_(e, W);
    mat4_mul_(T, D, W);
    bb_entity_set_world_rot_(e, T);
    return;
  }
  mat4_extract_euler_YXZ_(N, e->rx, e->ry, e->rz);
}

// ============================================================
// Scale
// ============================================================

// Wie Entity::setWorldScale: global teilt je Achse durch die Weltskalierung
// des Elternteils, das Produkt der lokalen Skalierungen der Kette ohne
// Drehung (Entity::getWorldScale). Bis BUG-259 wirkte global wie lokal -
// gemessen 2026-12-14: Elternteil 2,3,4, Kind global 1,1,1 -> Weltmatrix des
// Kindes 1,1,1 im Original, hier 2,3,4.
void bb_ScaleEntity(int h, float sx, float sy, float sz, int global) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  if (global) {
    float px = 1, py = 1, pz = 1;
    for (bb_Entity_* q = e->parent ? bb_entity_get_(e->parent) : nullptr; q;
         q = q->parent ? bb_entity_get_(q->parent) : nullptr) {
      px *= q->sx; py *= q->sy; pz *= q->sz;
    }
    if (px != 0) sx /= px;
    if (py != 0) sy /= py;
    if (pz != 0) sz /= pz;
  }
  e->sx = sx; e->sy = sy; e->sz = sz;
}

// ============================================================
// PointEntity — rotate entity to face target
// ============================================================

void bb_PointEntity(int h, int target, float roll) {
  bb_Entity_* e  = bb_ent_chk_(h);
  bb_Entity_* tg = bb_ent_chk_(target);
  if (!e || !tg) return;
  const float* wt = bb_entity_world_(tg);
  const float* we = bb_entity_world_(e);
  float dx = wt[12] - we[12];
  float dy = wt[13] - we[13];
  float dz = wt[14] - we[14];
  float xz = sqrtf(dx*dx + dz*dz);
  // Gier und Nick einer Richtung, wie Vector::yaw()/pitch() im Original
  // (blitz3d/geom.h:108): beide mit fuehrendem Minus. Das Minus beim Gier
  // fehlte hier und fiel nicht auf, solange die Gierdrehung selbst herumlief
  // (BUG-84) - zwei Vorzeichenfehler, die sich gegenseitig verdeckten.
  float yaw = -atan2f(dx, dz) * BB_R2D_;
  float pitch = -atan2f(dy, xz) * BB_R2D_;
  // Das Original setzt die **Welt**drehung (setWorldRotation); unter einem
  // Elternteil ist die lokale Drehung eine andere (BUG-149).
  bb_RotateEntity(h, pitch, yaw, roll, 1);
}

// ============================================================
// AlignToVector — eine Achse der Entity auf einen Weltvektor drehen
// axis: 1=X, 2=Y, 3=Z  |  rate: 0 = gar nicht, 1 = sofort
// ============================================================

// Das Original (`bbblitz3d.cpp:1855`) setzt **keine** Winkel neu zusammen. Es
// nimmt die vorhandene Weltrotation, sucht deren Achse `tv` (i, j oder k),
// und dreht sie auf dem kuerzesten Weg auf das Ziel:
//
//   dp = ax . tv                      wie weit ist es noch
//   cp = ax x tv                      worum gedreht wird
//   neue Rotation = Quat(Winkel um cp) * alte
//
// Dass die **vorhandene** Lage der Ausgangspunkt ist, ist der ganze Punkt des
// Befehls: die uebrigen zwei Freiheitsgrade bleiben, wie sie waren. Unsere
// frueherere Fassung baute stattdessen Eulerwinkel aus zwei atan2 je Achse
// neu auf und warf die Ausgangslage damit weg - sie traf 2 von 15 gemessenen
// Faellen (BUG-86).
//
// Hier ohne Quaternionen, weil unsere Lage in Eulerwinkeln steht: dieselbe
// Drehung als Matrix nach Rodrigues, von links auf die Weltrotation, danach
// zurueck in Winkel und als **Welt**rotation gesetzt (das Original ruft
// setWorldRotation, nicht setLocalRotation - bei einem Elternteil ist das ein
// Unterschied).
void bb_AlignToVector(int h, float nx, float ny, float nz,
                              int axis, float rate) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;

  // EPSILON ist im Original .000001f (geom.h).
  const float EPS = 1e-6f;
  float len = sqrtf(nx*nx + ny*ny + nz*nz);
  if (len <= EPS) return;
  nx /= len; ny /= len; nz /= len;

  // Die drei Achsen der Weltrotation (getWorldRotation, ohne Skalierung der
  // Eltern - die Spalten der Weltmatrix stehen darunter schief, BUG-149).
  float w[16];
  bb_entity_world_rot_(e, w);
  float spalte[3][3];
  for (int c = 0; c < 3; ++c) {
    spalte[c][0] = w[c*4 + 0]; spalte[c][1] = w[c*4 + 1]; spalte[c][2] = w[c*4 + 2];
  }

  const int a = (axis == 1) ? 0 : (axis == 2 ? 1 : 2);
  const float* tv = spalte[a];

  float dp = nx*tv[0] + ny*tv[1] + nz*tv[2];
  if (dp >= 1 - EPS) return;            // schon ausgerichtet

  float achse[3], winkel;
  if (dp <= -1 + EPS) {
    // Genau entgegengesetzt: das Kreuzprodukt gibt keine Achse her. Das
    // Original nimmt dann die naechste Achse der Entity selbst - zu x das j,
    // zu y das k, zu z das i - und dreht um eine halbe Umdrehung.
    const int b = (axis == 1) ? 1 : (axis == 2 ? 2 : 0);
    achse[0] = spalte[b][0]; achse[1] = spalte[b][1]; achse[2] = spalte[b][2];
    winkel = BB_PI_ * rate;
  } else {
    // Das Original schreibt `cp = ax.cross(tv)`, hier steht **tv x ax**.
    // Das ist kein Fluechtigkeitsfehler: die Quaternionen dort drehen
    // andersherum als eine Rodrigues-Matrix (vgl. pitchQuat mit p/-2 in
    // geom.h). Am laufenden Original nachgemessen - mit der woertlichen
    // Reihenfolge kamen alle fuenfzehn Winkeltripel vorzeichengespiegelt
    // heraus.
    achse[0] = tv[1]*nz - tv[2]*ny;
    achse[1] = tv[2]*nx - tv[0]*nz;
    achse[2] = tv[0]*ny - tv[1]*nx;
    float al = sqrtf(achse[0]*achse[0] + achse[1]*achse[1] + achse[2]*achse[2]);
    if (al < 1e-8f) return;
    achse[0] /= al; achse[1] /= al; achse[2] /= al;
    winkel = acosf(std::max(-1.0f, std::min(1.0f, dp))) * rate;
  }

  // Rodrigues: Drehung um `achse` mit `winkel`, spaltenweise.
  const float c = cosf(winkel), s = sinf(winkel), t = 1 - c;
  const float ux = achse[0], uy = achse[1], uz = achse[2];
  float R[16];
  R[0]  = t*ux*ux + c;     R[1]  = t*ux*uy + s*uz;  R[2]  = t*ux*uz - s*uy;  R[3]  = 0;
  R[4]  = t*ux*uy - s*uz;  R[5]  = t*uy*uy + c;     R[6]  = t*uy*uz + s*ux;  R[7]  = 0;
  R[8]  = t*ux*uz + s*uy;  R[9]  = t*uy*uz - s*ux;  R[10] = t*uz*uz + c;     R[11] = 0;
  R[12] = 0; R[13] = 0; R[14] = 0; R[15] = 1;

  // Die alte Weltrotation als Matrix (ohne Lage und Skalierung), dann R davor.
  float W[16] = {
    spalte[0][0], spalte[0][1], spalte[0][2], 0,
    spalte[1][0], spalte[1][1], spalte[1][2], 0,
    spalte[2][0], spalte[2][1], spalte[2][2], 0,
    0, 0, 0, 1
  };
  float neu[16];
  mat4_mul_(neu, R, W);

  float rx, ry, rz;
  mat4_extract_euler_YXZ_(neu, rx, ry, rz);
  bb_RotateEntity(h, rx, ry, rz, 1);
}

// ============================================================
// Reset
// ============================================================

// Object::reset im Original: Trefferliste leeren, Geschwindigkeit auf null
// und die vorige Weltlage auf die aktuelle setzen. Die Lage des Entity
// selbst bleibt unangetastet (BUG-154).
void bb_ResetEntity(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return;
  e->colls.clear();
  memcpy(e->prev, bb_entity_world_(e), sizeof(e->prev));
}

// ============================================================
// Transform queries
// ============================================================

float bb_EntityX(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  return glob ? bb_entity_world_(e)[12] : e->px;
}
float bb_EntityY(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  return glob ? bb_entity_world_(e)[13] : e->py;
}
float bb_EntityZ(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  return glob ? bb_entity_world_(e)[14] : e->pz;
}

// Die drei Winkel-Getter lesen die LAGE zurueck, nicht das Hineingegebene
// (BUG-83). Am Original gemessen (2026-09-10):
//
//   RotateEntity e,0,370,0   ->  Yaw 10        (nicht 370)
//   RotateEntity e,0,181.2,0 ->  Yaw -178.8    (Bereich (-180,180])
//   RotateEntity e,200,0,0   ->  -20/-180/180  (jenseits 90 Grad Nick kippt
//                                               die Zerlegung, es wird nicht
//                                               nur der Wert umgeschlagen)
//   RotateEntity e,100,30,0  ->  80/-150/180
//
// Bis dahin gaben wir fuer den lokalen Fall e->rx/ry/rz zurueck, also genau
// das, was RotateEntity hineingeschrieben hatte. Solange alle drei Winkel im
// Bereich liegen, ist das dasselbe - deshalb faellt es erst an einem echten
// Programm auf. Jedes Programm, das einen Winkel ZURUECKLIEST und damit
// rechnet, bekam davor ein stilles Falschergebnis.
//
// Der gespeicherte Wert bleibt absichtlich unberuehrt: normalisiert wird nur
// beim Lesen. Wuerde RotateEntity selbst normalisieren, ginge jede Transform
// durch eine zusaetzliche Zerlegung, und die Bahnen wuerden sich um
// Rundungsstellen verschieben - die Gegenprobe an der BirdDemo haengt genau
// daran.
static inline void bb_entity_local_euler_(const bb_Entity_* e,
                                          float& rx, float& ry, float& rz) {
  float R[16];
  mat4_make_euler_YXZ_(R, e->rx, e->ry, e->rz);
  mat4_extract_euler_YXZ_(R, rx, ry, rz);
}


// Weltwinkel aus der Weltdrehung ohne Skalierung (BUG-149).
static inline void bb_entity_world_euler_(const bb_Entity_* e,
                                          float& rx, float& ry, float& rz) {
  float W[16];
  bb_entity_world_rot_(e, W);
  mat4_extract_euler_YXZ_(W, rx, ry, rz);
}

float bb_EntityPitch(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  float rx, ry, rz;
  if (glob) bb_entity_world_euler_(e, rx, ry, rz);
  else      bb_entity_local_euler_(e, rx, ry, rz);
  return rx;
}
float bb_EntityYaw(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  float rx, ry, rz;
  if (glob) bb_entity_world_euler_(e, rx, ry, rz);
  else      bb_entity_local_euler_(e, rx, ry, rz);
  return ry;
}
float bb_EntityRoll(int h, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return 0;
  float rx, ry, rz;
  if (glob) bb_entity_world_euler_(e, rx, ry, rz);
  else      bb_entity_local_euler_(e, rx, ry, rz);
  return rz;
}

float bb_EntityDistance(int h1, int h2) {
  bb_Entity_* a = bb_ent_chk_(h1);
  bb_Entity_* b = bb_ent_chk_(h2);
  if (!a || !b) return 0;
  const float* wa = bb_entity_world_(a);
  const float* wb = bb_entity_world_(b);
  float dx = wa[12] - wb[12];
  float dy = wa[13] - wb[13];
  float dz = wa[14] - wb[14];
  return sqrtf(dx*dx + dy*dy + dz*dz);
}

// ============================================================
// Winkel und Matrix (BUG-195, Gruppe 2)
// ============================================================
//
// Wie bbblitz3d.cpp und Vector::yaw/pitch in geom.h des Originals, in float
// gerechnet: yaw = -atan2(x, z), pitch = -atan2(y, sqrt(x*x + z*z)), mal
// rtod. DeltaYaw/DeltaPitch vergleichen die z-Achse der Quelle mit der
// Richtung zum Ziel und legen den Unterschied in [-180, 180).

static constexpr float bb_PI_f_    = 3.14159265359f;
static constexpr float bb_TWOPI_f_ = bb_PI_f_ * 2.0f;
static constexpr float bb_rtod_f_  = 180.0f / bb_PI_f_;

static inline float bb_vec_yaw_(float x, float, float z)   { return -atan2f(x, z); }
static inline float bb_vec_pitch_(float x, float y, float z) {
  return -atan2f(y, sqrtf(x * x + z * z));
}

float bb_VectorYaw(float x, float y, float z)   { return bb_vec_yaw_(x, y, z) * bb_rtod_f_; }
float bb_VectorPitch(float x, float y, float z) { return bb_vec_pitch_(x, y, z) * bb_rtod_f_; }

static inline float bb_delta_angle_(int src, int dest, bool pitch) {
  bb_Entity_* a = bb_ent_chk_(src);
  bb_Entity_* b = bb_ent_chk_(dest);
  if (!a || !b) return 0;
  const float* wa = bb_entity_world_(a);
  const float* wb = bb_entity_world_(b);
  const float dx = wb[12] - wa[12], dy = wb[13] - wa[13], dz = wb[14] - wa[14];
  const float x = pitch ? bb_vec_pitch_(wa[8], wa[9], wa[10]) : bb_vec_yaw_(wa[8], wa[9], wa[10]);
  const float y = pitch ? bb_vec_pitch_(dx, dy, dz) : bb_vec_yaw_(dx, dy, dz);
  float d = y - x;
  if (d < -bb_PI_f_) d += bb_TWOPI_f_;
  else if (d >= bb_PI_f_) d -= bb_TWOPI_f_;
  return d * bb_rtod_f_;
}

float bb_DeltaYaw(int src_entity, int dest_entity)   { return bb_delta_angle_(src_entity, dest_entity, false); }
float bb_DeltaPitch(int src_entity, int dest_entity) { return bb_delta_angle_(src_entity, dest_entity, true); }

// bbGetMatElement: m[row][col] der Weltmatrix, Zeile 0-2 sind die Achsen der
// Entity (Matrix::i, j, k), jede weitere Zeile die Lage. In der spaltenweisen
// Matrix hier steht m[row][col] bei world[row*4 + col]. Eine Spalte ausserhalb
// 0-2 liest im Original fremden Speicher; hier 0.
float bb_GetMatElement(int entity, int row, int column) {
  bb_Entity_* e = bb_ent_chk_(entity);
  if (!e || column < 0 || column > 2) return 0;
  const float* w = bb_entity_world_(e);
  return row < 3 && row >= 0 ? w[row * 4 + column] : w[12 + column];
}

// ============================================================
// Hierarchy (3D-05)
// ============================================================

// Umhaengen. Der Schalter ist im Original **vorbelegt**:
// `EntityParent%entity%parent%global=1`, ein Aufruf ohne ihn haelt also die
// Weltlage fest (gemessen 2026-09-17, BUG-155). Mit `False` bleibt die
// lokale Lage stehen und das Entity springt mit dem Elternteil mit.
void bb_EntityParent(int h, int new_parent, int glob) {
  bb_Entity_* e = bb_ent_chk_(h);
  bb_parent_chk_(new_parent);
  // Wie bbEntityParent im Debug-Modus (BUG-262): weder an sich selbst noch an
  // einen eigenen Nachfahren, das gaebe eine Schleife im Baum.
  for (bb_Entity_* t = new_parent ? bb_entity_get_(new_parent) : nullptr; t;
       t = t->parent ? bb_entity_get_(t->parent) : nullptr)
    if (t == e) bb_RuntimeError("Entity cannot be parented to itself!");
  if (e->handle == new_parent) return;

  // If preserving world coords, snapshot world matrix before any change.
  float saved_world[16];
  if (glob) memcpy(saved_world, bb_entity_world_(e), 64);

  // Umhaengen wie Entity::setParent im Original: derselbe Elternteil aendert
  // nichts, sonst ans Ende der neuen Geschwisterliste (BUG-129).
  if (e->parent != new_parent) {
    if (e->parent) {
      bb_Entity_* old_p = bb_entity_get_(e->parent);
      if (old_p) {
        auto& ch = old_p->children;
        ch.erase(std::remove(ch.begin(), ch.end(), h), ch.end());
      }
    }
    e->parent = new_parent;
    if (new_parent) {
      bb_Entity_* np = bb_entity_get_(new_parent);
      if (np) np->children.push_back(h);
    }
    e->seq = ++bb_entity_seq_;
  }

  if (glob) {
    // Compute new local matrix: inv(new_parent_world) * old_world
    float local[16];
    if (new_parent) {
      bb_Entity_* np = bb_entity_get_(new_parent);
      float inv_pw[16];
      if (np && mat4_inverse_(inv_pw, bb_entity_world_(np)))
        mat4_mul_(local, inv_pw, saved_world);
      else
        memcpy(local, saved_world, 64);
    } else {
      memcpy(local, saved_world, 64);
    }
    // Zerlegen wie Entity::setLocalTform: die Groesse sind die Laengen der
    // drei Spalten, die Drehung kommt aus `matrixQuat`, und das
    // **orthogonalisiert** erst (k normieren, i = j x k, j = k x i). Unter
    // einem ungleichmaessig skalierten Elternteil ist die lokale Matrix
    // schiefwinklig, und spaltenweises Normieren liefert dort einen anderen
    // Rollwinkel - gemessen 23,5 Grad daneben (BUG-155).
    e->px = local[12]; e->py = local[13]; e->pz = local[14];
    e->sx = sqrtf(local[0]*local[0] + local[1]*local[1] + local[2]*local[2]);
    e->sy = sqrtf(local[4]*local[4] + local[5]*local[5] + local[6]*local[6]);
    e->sz = sqrtf(local[8]*local[8] + local[9]*local[9] + local[10]*local[10]);
    float ortho[16];
    mat4_orthogonalize_(ortho, local);
    mat4_extract_euler_YXZ_(ortho, e->rx, e->ry, e->rz);
  }
}

int bb_GetParent(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  return e ? e->parent : 0;
}

// Recursive depth-first search for first child with matching name.
static inline int bb_find_child_rec_(int h, const bbString& name) {
  bb_Entity_* e = bb_entity_get_(h);
  if (!e) return 0;
  for (int c : e->children) {
    bb_Entity_* ch = bb_entity_get_(c);
    if (!ch) continue;
    if (ch->name == name) return c;
    int found = bb_find_child_rec_(c, name);
    if (found) return found;
  }
  return 0;
}

int bb_FindChild(int h, const bbString& name) {
  bb_ent_chk_(h);
  return bb_find_child_rec_(h, name);
}

int bb_CountChildren(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  return e ? static_cast<int>(e->children.size()) : 0;
}

// 1-based child index.
int bb_GetChild(int h, int index) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e || index < 1 || index > static_cast<int>(e->children.size())) return 0;
  return e->children[index - 1];
}

void bb_EntityOrder(int h, int order) {
  bb_Entity_* e = bb_ent_chk_(h);
  // bbEntityOrder: nur Models und Kameras (BUG-262).
  {
    const bb_EntityKind_ k = e->kind();
    if (k != bb_EntityKind_::Mesh && k != bb_EntityKind_::Sprite && k != bb_EntityKind_::Md2 &&
        k != bb_EntityKind_::Plane && k != bb_EntityKind_::Terrain && k != bb_EntityKind_::Camera)
      bb_RuntimeError("Entity is not a model or camera");
  }
  if (e) e->order = order;
}

// ============================================================
// Aussehen (3D-10)
//
// Alle Zusagen sind am laufenden Original nachgemessen, nicht dem eigenen
// Roadmap-Entwurf entnommen - der hatte bei EntityBlend die Modi 2 und 3
// vertauscht (siehe DEVLOG). Gemessen wurde jeweils der Bildpunkt in der
// Mitte einer Wuerfelflaeche ueber bekanntem Hintergrund.
// ============================================================

// 0-1, Vorgabe 1. Ein Wert von 0 wird laut Doku gar nicht gezeichnet, bleibt
// aber im Gegensatz zu HideEntity fuer Kollisionen vorhanden - gemessen:
// der Hintergrund steht unveraendert da.
void bb_EntityAlpha(int h, float alpha) {
  bb_Entity_* e = bb_model_chk_(h);
  if (!e) return;
  e->brush.alpha = (alpha < 0.0f) ? 0.0f : (alpha > 1.0f ? 1.0f : alpha);
}

// 0-255, Vorgabe 255,255,255. Die Farbe wird mit dem Beleuchtungsergebnis
// und der Textur multipliziert; geklemmt wird erst danach.
void bb_EntityColor(int h, float r, float g, float b) {
  bb_Entity_* e = bb_model_chk_(h);
  if (!e) return;
  e->brush.r = r; e->brush.g = g; e->brush.b = b;
}

void bb_EntityShininess(int h, float shininess) {
  bb_Entity_* e = bb_model_chk_(h);
  if (e) e->brush.shininess = shininess;
}

// 1 = Alpha, 2 = Multiply, 3 = Add. Die Vorgabe ist 0 - "nicht gesetzt";
// das Original leitet daraus "deckend" ab, solange weder die Deckkraft noch
// eine Textur etwas anderes verlangt.
void bb_EntityBlend(int h, int blend) {
  bb_Entity_* e = bb_model_chk_(h);
  if (e) e->brush.blend = blend;
}

void bb_EntityFX(int h, int fx) {
  bb_Entity_* e = bb_model_chk_(h);
  if (e) e->brush.fx = fx;
}

// ============================================================
// Brush einer Entity (3D-15)
// ============================================================

// Legt den Brush **ab**, er wird nicht gemerkt: das Original ruft
// m->setBrush( *b ) mit einer Wertklasse. Wer den Brush danach aendert,
// aendert diese Entity nicht mehr. Und weil es der ganze Brush ist, setzt
// PaintEntity auch Deckkraft, Glanz, Blend, FX und Texturen neu - ein
// vorher gesetztes EntityColor ist danach weg.
void bb_PaintEntity(int entity, int brush) {
  bb_brush_chk_(brush);   // BUG-262
  bb_Entity_* e = bb_model_chk_(entity);
  bb_Brush_*  b = bb_brush_get_(brush);
  if (!e || !b) return;
  e->brush = *b;
}

// Eine Kopie, kein Handle auf das Original - deshalb sagt die Doku, man
// solle sie mit FreeBrush wieder loswerden.
int bb_GetEntityBrush(int entity) {
  bb_Entity_* e = bb_model_chk_(entity);
  if (!e) return 0;
  return bb_brush_register_(e->brush);
}

// Gemessen: alpha = (far - Abstand) / (far - near), geklemmt auf 0..1, wobei
// der Abstand von der Kamera zum **Ursprung** des Entity zaehlt. Bei near
// und naeher ist es deckend, bei far und weiter unsichtbar.
void bb_EntityAutoFade(int h, float near_dist, float far_dist) {
  bb_Entity_* e = bb_model_chk_(h);
  if (!e) return;
  e->autoFade = true;
  e->fadeNear = near_dist;
  e->fadeFar  = far_dist;
}

bbString bb_EntityClass(int h) {
  bb_Entity_* e = bb_ent_chk_(h);
  if (!e) return "";
  switch (e->kind()) {
    case bb_EntityKind_::Pivot:  return "Pivot";
    case bb_EntityKind_::Mesh:   return "Mesh";
    case bb_EntityKind_::Camera: return "Camera";
    case bb_EntityKind_::Light:  return "Light";
    case bb_EntityKind_::Sprite: return "Sprite";
    case bb_EntityKind_::Mirror: return "Mirror";
    case bb_EntityKind_::Md2:    return "MD2";   // bbblitz3d.cpp: p="MD2"
    case bb_EntityKind_::Listener: return "Listener";
    case bb_EntityKind_::Plane:  return "Plane";
    case bb_EntityKind_::Terrain: return "Terrain";
  }
  return "";
}

// ============================================================
// Quit hook — free all entities on shutdown
// ============================================================

inline void bb_entity_quit_() {
  bb_entities_.clear();
  bb_entity_next_id_ = 1;
}

// Registered into bb_entity_quit_hook_ (declared in bb_sdl.h, set here).
// The extern declaration avoids including bb_sdl.h from this header.
extern void (*bb_entity_quit_hook_)();
inline const bool bb_entity_hook_reg_ = (bb_entity_quit_hook_ = bb_entity_quit_, true);

#endif // BB_ENTITY_CORE_H
