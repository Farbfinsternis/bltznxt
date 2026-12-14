#ifndef BLITZNEXT_BB_API_H
#define BLITZNEXT_BB_API_H

// Was ein uebersetztes Blitz-Programm von der Laufzeit sieht (SPEED.md).
//
// Die Laufzeit selbst ist einmal fertig uebersetzt (libs/runtime/libbltzrt.a,
// aus bb_runtime.cpp); das Programm bindet nur diese Datei ein. Hier stehen:
//   - die leichten Teile ganz: Zeichenketten, Mathe, Typobjekte, Data. Sie
//     sind klein und heiss; g++ setzt sie im Programm direkt ein.
//   - von allen anderen Befehlen nur die Deklaration mit ihren Vorgabewerten.
//
// bb_runtime.h bindet diese Datei zuerst ein. So prueft g++ beim Bau der
// Laufzeit jede Definition gegen ihre Deklaration (Rueckgabetyp, Vorgaben),
// und -Werror=missing-declarations meldet einen Befehl, der hier fehlt.
// Ein neuer Befehl: Definition ohne inline und ohne Vorgabewerte im Header,
// Deklaration mit Vorgabewerten hier.

#include <array>
#include <cstdio>
#include <iostream>
#include <sstream>
#include <string>
#include <type_traits>
#include <vector>

#include "bb_string.h"   // bbString, Zeichenketten-Befehle
#include "bb_math.h"     // Mathe, Umwandlungen und Vergleiche des Emitters
#include "bb_object.h"   // Typobjekte: bb_ref, bb_obj_*
#include "bb_data.h"     // Data, Read, Restore
#include "bb_peek.h"     // Peek, Poke
#include "bb_array.h"    // Feldzugriffe mit Grenzpruefung

// ---- Werte statt Schalter ----

// Mit -d gebaut (BUG-208: Graphics-Modus 0 dann im Fenster). BB_DEBUG gibt
// blitzcc nur dem Programm mit; das erzeugte main() setzt bb_debug_build_.
#ifndef BB_DEBUG
#define BB_DEBUG 0
#endif
inline bool bb_debug_build_ = false;

// BackBuffer() und FrontBuffer() liefern diese Kennungen; bb_active_buffer_
// ist das aktuelle Zeichenziel und der Vorgabewert von LockBuffer & Co.
inline constexpr int BB_BACK_BUFFER_H  = 1;
inline constexpr int BB_FRONT_BUFFER_H = 2;
inline int bb_active_buffer_ = BB_BACK_BUFFER_H;

// ---- Print und Write ----

// Die Templates braucht das Programm ganz (es setzt sie mit seinen Typen
// ein); die Ausgabe selbst steht in bb_runtime.h (bb_console_out_).
// Nur echte Strings gehen als Text durch bb_console_text_. Typen mit eigenem
// operator<< oder einer Umwandlung nach bbString bleiben, wie sie sind.
template <typename T>
inline constexpr bool bb_is_text_v_ =
    std::is_same_v<std::decay_t<T>, bbString> || std::is_same_v<std::decay_t<T>, const char *> ||
    std::is_same_v<std::decay_t<T>, char *>;
void bb_console_out_(const bbString &s, bool text, bool newline);
template <typename T> inline void bb_Print(const T &val) {
  if constexpr (bb_is_text_v_<T>) bb_console_out_(bbString(val), true, true);
  else { std::ostringstream o; o << val; bb_console_out_(o.str(), false, true); }
}
template <typename T> inline void bb_Write(const T &val) {
  if constexpr (bb_is_text_v_<T>) bb_console_out_(bbString(val), true, false);
  else { std::ostringstream o; o << val; bb_console_out_(o.str(), false, false); }
}

// ---- Befehle der fertigen Laufzeit ----

// ---- bb_animation.h ----
void bb_SetAnimTime(int entity, float time, int anim_seq = 0);
void bb_Animate(int entity, int mode = 1, float speed = 1.0f, int sequence = 0, float transition = 0.0f);
void bb_SetAnimKey(int entity, int frame, int pos_key = 1, int rot_key = 1, int scale_key = 1);
int bb_AddAnimSeq(int entity, int length);
int bb_ExtractAnimSeq(int entity, int first_frame, int last_frame, int anim_seq = 0);
int bb_AnimSeq(int entity);
float bb_AnimTime(int entity);
int bb_AnimLength(int entity);
int bb_Animating(int entity);

// ---- bb_bank.h ----
int bb_CreateBank(int size = 0);
void bb_FreeBank(int handle);
int bb_BankSize(int handle);
void bb_ResizeBank(int handle, int newsize);
void bb_CopyBank(int src, int srcOffset, int dst, int dstOffset, int count);
int bb_WriteBytes(int bankHandle, int fileHandle, int offset, int count);
int bb_ReadBytes(int bankHandle, int fileHandle, int offset, int count);

// ---- bb_brush.h ----
int bb_CreateBrush(float r = 255.0f, float g = 255.0f, float b = 255.0f);
int bb_LoadBrush(const bbString& file, int flags = 1, float u_scale = 1.0f, float v_scale = 1.0f);
void bb_FreeBrush(int brush);
void bb_BrushColor(int brush, float r, float g, float b);
void bb_BrushAlpha(int brush, float alpha);
void bb_BrushShininess(int brush, float shininess);
void bb_BrushTexture(int brush, int texture, int frame = 0, int index = 0);
int bb_GetBrushTexture(int brush, int index = 0);
void bb_BrushBlend(int brush, int blend);
void bb_BrushFX(int brush, int fx);

// ---- bb_bsp.h ----
int bb_LoadBSP(const bbString& file, float gamma_adj = 0.0f, int parent = 0);
void bb_BSPLighting(int bsp, int use_lightmaps);
void bb_BSPAmbientLight(int bsp, float red, float green, float blue);

// ---- bb_camera.h ----
int bb_CreateCamera(int parent = 0);
void bb_CameraRange(int h, float near_clip, float far_clip);
void bb_CameraZoom(int h, float zoom);
void bb_CameraProjMode(int h, int mode);
void bb_CameraViewport(int h, int x, int y, int w, int hh);
void bb_CameraClsMode(int h, int cls_color, int cls_zbuf);
void bb_CameraClsColor(int h, float r, float g, float b);
void bb_CameraFogMode(int h, int mode);
void bb_CameraFogRange(int h, float near_, float far_);
void bb_CameraFogColor(int h, float r, float g, float b);

// ---- bb_camera_pick.h ----
int bb_CameraPick(int camera, float viewport_x, float viewport_y);
void bb_CameraProject(int camera, float x, float y, float z);
float bb_ProjectedX();
float bb_ProjectedY();
float bb_ProjectedZ();
int bb_EntityInView(int entity, int camera);

// ---- bb_canvas.h ----
int bb_LoadBuffer(int buf, const bbString& file);

// ---- bb_collision.h ----
void bb_ClearCollisions();
void bb_Collisions(int src_type, int dest_type, int method, int response);
void bb_EntityType(int entity, int type, int recursive = 0);
int bb_GetEntityType(int entity);
void bb_EntityPickMode(int entity, int mode, int obscurer = 1);
void bb_EntityRadius(int entity, float x_radius, float y_radius = 0);
void bb_EntityBox(int entity, float x, float y, float z, float w, float h, float d);
int bb_CountCollisions(int entity);
int bb_EntityCollided(int entity, int type);
float bb_CollisionX(int entity, int index);
float bb_CollisionY(int entity, int index);
float bb_CollisionZ(int entity, int index);
float bb_CollisionNX(int entity, int index);
float bb_CollisionNY(int entity, int index);
float bb_CollisionNZ(int entity, int index);
float bb_CollisionTime(int entity, int index);
int bb_CollisionEntity(int entity, int index);
int bb_CollisionTriangle(int entity, int index);
int bb_CollisionSurface(int entity, int index);
int bb_LinePick(float x, float y, float z, float dx, float dy, float dz, float radius = 0);
int bb_EntityPick(int entity, float range);
float bb_PickedX();
float bb_PickedY();
float bb_PickedZ();
float bb_PickedNX();
float bb_PickedNY();
float bb_PickedNZ();
float bb_PickedTime();
int bb_PickedEntity();
int bb_PickedTriangle();
int bb_PickedSurface();
int bb_EntityVisible(int src, int dest);

// ---- bb_entity_core.h ----
void bb_FreeEntity(int h);
int bb_CreatePivot(int parent = 0);
void bb_HideEntity(int h);
void bb_ShowEntity(int h);
void bb_NameEntity(int h, const bbString& name);
bbString bb_EntityName(int h);
void bb_TFormPoint(float x, float y, float z, int src, int dest);
void bb_TFormVector(float x, float y, float z, int src, int dest);
void bb_TFormNormal(float x, float y, float z, int src, int dest);
float bb_TFormedX();
float bb_TFormedY();
float bb_TFormedZ();
int bb_CopyEntity(int h, int parent = 0);
void bb_PositionEntity(int h, float x, float y, float z, int glob = 0);
void bb_MoveEntity(int h, float dx, float dy, float dz);
void bb_TranslateEntity(int h, float dx, float dy, float dz, int glob = 0);
void bb_RotateEntity(int h, float rx, float ry, float rz, int glob = 0);
void bb_TurnEntity(int h, float drx, float dry, float drz, int glob = 0);
void bb_ScaleEntity(int h, float sx, float sy, float sz, int /*glob*/ = 0);
void bb_PointEntity(int h, int target, float roll = 0.0f);
void bb_AlignToVector(int h, float nx, float ny, float nz, int axis, float rate = 1.0f);
void bb_ResetEntity(int h);
float bb_EntityX(int h, int glob = 0);
float bb_EntityY(int h, int glob = 0);
float bb_EntityZ(int h, int glob = 0);
float bb_EntityPitch(int h, int glob = 0);
float bb_EntityYaw(int h, int glob = 0);
float bb_EntityRoll(int h, int glob = 0);
float bb_EntityDistance(int h1, int h2);
float bb_VectorYaw(float x, float y, float z);
float bb_VectorPitch(float x, float y, float z);
float bb_DeltaYaw(int src_entity, int dest_entity);
float bb_DeltaPitch(int src_entity, int dest_entity);
float bb_GetMatElement(int entity, int row, int column);
void bb_EntityParent(int h, int new_parent, int glob = 1);
int bb_GetParent(int h);
int bb_FindChild(int h, const bbString& name);
int bb_CountChildren(int h);
int bb_GetChild(int h, int index);
void bb_EntityOrder(int h, int order);
void bb_EntityAlpha(int h, float alpha);
void bb_EntityColor(int h, float r, float g, float b);
void bb_EntityShininess(int h, float shininess);
void bb_EntityBlend(int h, int blend);
void bb_EntityFX(int h, int fx);
void bb_PaintEntity(int entity, int brush);
int bb_GetEntityBrush(int entity);
void bb_EntityAutoFade(int h, float near_dist, float far_dist);
bbString bb_EntityClass(int h);

// ---- bb_file.h ----
int bb_OpenFile(const bbString &path);
int bb_ReadFile(const bbString &path);
int bb_WriteFile(const bbString &path);
void bb_CloseFile(int handle);
int bb_FilePos(int handle);
int bb_SeekFile(int handle, int pos);
bool bb_Eof(int handle);
int bb_ReadAvail(int handle);
void bb_WriteByte(int handle, int val);
void bb_WriteShort(int handle, int val);
void bb_WriteInt(int handle, int val);
void bb_WriteFloat(int handle, float val);
void bb_WriteString(int handle, const bbString &s);
void bb_WriteLine(int handle, const bbString &s);
int bb_ReadByte(int handle);
int bb_ReadShort(int handle);
int bb_ReadInt(int handle);
float bb_ReadFloat(int handle);
bbString bb_ReadString(int handle);
bbString bb_ReadLine(int handle);
int bb_ReadDir(const bbString &path);
bbString bb_NextFile(int handle);
void bb_CloseDir(int handle);
bbString bb_CurrentDir();
void bb_ChangeDir(const bbString &path);
void bb_CreateDir(const bbString &path);
void bb_DeleteDir(const bbString &path);
int bb_FileType(const bbString &path);
int bb_FileSize(const bbString &path);
void bb_CopyFile(const bbString &src, const bbString &dst);
void bb_DeleteFile(const bbString &path);

// ---- bb_gfxmode.h ----
int bb_CountGfxModes3D();
int bb_CountGfxModes();
int bb_GfxModeWidth(int mode);
int bb_GfxModeHeight(int mode);
int bb_GfxModeDepth(int mode);
int bb_GfxModeExists(int width, int height, int depth);
int bb_Windowed3D();
int bb_GfxMode3DExists(int width, int height, int depth);
int bb_GfxMode3D(int mode);
int bb_CountGfxDrivers();
bbString bb_GfxDriverName(int driver);
int bb_GfxDriver3D(int driver);
int bb_GfxDriverCaps3D();
void bb_SetGfxDriver(int driver);

// ---- bb_gl_ctx.h ----
void bb_Graphics3D(int w, int h, int depth = 32, int mode = 0);

// ---- bb_graphics2d.h ----
void bb_Graphics(int width, int height, int depth = 32, int mode = 0);
void bb_EndGraphics();
int bb_GraphicsWidth();
int bb_GraphicsHeight();
int bb_GraphicsDepth();
int bb_GraphicsRate();
int bb_TotalVidMem();
int bb_AvailVidMem();
int bb_GraphicsLost();
int bb_ScanLine();
void bb_VWait(int frames = 1);
void bb_SetGamma(int r, int g, int b, float dr, float dg, float db);
void bb_UpdateGamma(int calibrate = 0);
float bb_GammaRed(int n);
float bb_GammaGreen(int n);
float bb_GammaBlue(int n);
void bb_BufferDirty(int buffer);
void bb_GraphicsMode(int w, int h, int depth, int rate);
int bb_GraphicsBuffer();
int bb_BackBuffer();
int bb_FrontBuffer();
void bb_SetBuffer(int buf);
void bb_Origin(int x, int y);
void bb_Viewport(int x, int y, int w, int h);
void bb_Cls();
void bb_Flip(int vblank = 1);
void bb_CopyRect(int sx, int sy, int sw, int sh, int dx, int dy, int srcbuf = 0, int dstbuf = 0);
void bb_Color(int r, int g, int b);
void bb_ClsColor(int r, int g, int b);
int bb_ColorRed();
int bb_ColorGreen();
int bb_ColorBlue();
void bb_GetColor(int x, int y);
int bb_Rgb(int r, int g, int b);
void bb_Plot(int x, int y);
void bb_Line(int x1, int y1, int x2, int y2);
void bb_Rect(int x, int y, int w, int h, int solid = 1);
void bb_Oval(int x, int y, int w, int h, int solid = 1);
void bb_Poly(int x0, int y0, int x1, int y1, int x2, int y2);
void bb_Write(float val);
void bb_Write(double val);
void bb_Write(const bb_Ext &val);
void bb_Locate(int x, int y);
int bb_LoadFont(const bbString& name, int height = 12, int bold = 0, int italic = 0, int underline = 0);
void bb_SetFont(int handle);
void bb_FreeFont(int handle);
int bb_FontWidth();
int bb_FontHeight();
int bb_StringWidth(const bbString& s);
int bb_StringHeight(const bbString& s);
void bb_Text_ttf_(int x, int y, const bbString& s, int centerX, int centerY);
void bb_Text(int x, int y, const bbString& s, int centerX = 0, int centerY = 0);

// ---- bb_graphics3d.h ----
float bb_Stats3D(int type);
void bb_UpdateWorld(float elapsed_time = 1.0f);
void bb_RenderWorld(float tween = 1.0f);
void bb_ClearWorld(int entities = 1, int brushes = 1, int textures = 1);
void bb_CaptureWorld();
int bb_TrisRendered();
void bb_AmbientLight(float r, float g, float b);
void bb_Dither(int);
void bb_WBuffer(int);
void bb_AntiAlias(int);
void bb_Wireframe(int on);
void bb_HWMultiTex(int);

// ---- bb_image.h ----
int bb_LoadImage(const bbString& file);
int bb_CreateImage(int w, int h, int nframes = 1);
void bb_FreeImage(int handle);
int bb_ImageWidth(int handle);
int bb_ImageHeight(int handle);
void bb_DrawImage(int handle, int x, int y, int frame = 0);
void bb_DrawImageRect(int handle, int x, int y, int sx, int sy, int sw, int sh, int frame = 0);
void bb_DrawBlock(int handle, int x, int y, int frame = 0);
void bb_DrawBlockRect(int handle, int x, int y, int sx, int sy, int sw, int sh, int frame = 0);
void bb_HandleImage(int handle, int hx, int hy);
void bb_MidHandle(int handle);
void bb_AutoMidHandle(int on);
int bb_ImageXHandle(int handle);
int bb_ImageYHandle(int handle);
void bb_TFormFilter(int enable);
void bb_TFormImage(int handle, float a, float b, float c, float d);
void bb_ScaleImage(int handle, float sx, float sy);
void bb_ResizeImage(int handle, float width, float height);
void bb_RotateImage(int handle, float deg);
void bb_MaskImage(int handle, int r, int g, int b);
void bb_TileImage(int handle, int x = 0, int y = 0, int frame = 0);
void bb_TileBlock(int handle, int x = 0, int y = 0, int frame = 0);
void bb_DrawImageEllipse(int handle, int x, int y, int rx, int ry, int frame = 0);
int bb_RectsOverlap(int x1, int y1, int width1, int height1, int x2, int y2, int width2, int height2);
int bb_ImagesOverlap(int h1, int x1, int y1, int h2, int x2, int y2);
int bb_ImageRectOverlap(int handle, int x, int y, int rx, int ry, int rw, int rh);
int bb_ImagesColl(int h1, int x1, int y1, int h2, int x2, int y2);
int bb_ImageXColl(int h1, int x1, int y1, int h2, int x2, int y2);
int bb_ImageYColl(int h1, int x1, int y1, int h2, int x2, int y2);
int bb_ImagesCollide(int h1, int x1, int y1, int f1, int h2, int x2, int y2, int f2);
int bb_ImageRectCollide(int handle, int x, int y, int frame, int rx, int ry, int rw, int rh);
int bb_ImageBuffer(int img, int frame = 0);
void bb_LockBuffer(int buf = bb_active_buffer_);
void bb_UnlockBuffer(int buf = bb_active_buffer_);
int bb_ReadPixel(int x, int y, int buf = bb_active_buffer_);
void bb_WritePixel(int x, int y, int color, int buf = bb_active_buffer_);
int bb_ReadPixelFast(int x, int y, int buf = bb_active_buffer_);
void bb_WritePixelFast(int x, int y, int color, int buf = bb_active_buffer_);
void bb_CopyPixel(int sx, int sy, int sbuf, int dx, int dy, int dbuf = bb_active_buffer_);
void bb_CopyPixelFast(int sx, int sy, int sbuf, int dx, int dy, int dbuf = bb_active_buffer_);
int bb_SaveBuffer(int buf, const bbString& file);
int bb_SaveImage(int handle, const bbString& file, int frame = 0);
int bb_BufferWidth(int buf);
int bb_BufferHeight(int buf);
int bb_LoadAnimImage(const bbString& file, int fw, int fh, int first, int count);
void bb_GrabImage(int handle, int x, int y, int frame = 0);
int bb_CopyImage(int handle);
void bb_FlipImage(int handle, int frame = 0);
void bb_MirrorImage(int handle, int frame = 0);

// ---- bb_input.h ----
int bb_KeyDown(int code);
int bb_KeyHit(int code);
int bb_GetKey();
void bb_FlushKeys();
int bb_MouseX();
int bb_MouseY();
int bb_MouseZ();
int bb_MouseXSpeed();
int bb_MouseYSpeed();
int bb_MouseZSpeed();
int bb_MouseDown(int btn);
int bb_MouseHit(int btn);
int bb_WaitMouse();
int bb_GetMouse();
void bb_FlushMouse();
void bb_MoveMouse(int x, int y);
void bb_HidePointer();
void bb_ShowPointer();
int bb_JoyType(int port = 0);
float bb_JoyX(int port = 0);
float bb_JoyY(int port = 0);
float bb_JoyZ(int port = 0);
float bb_JoyU(int port = 0);
float bb_JoyV(int port = 0);
float bb_JoyPitch(int port = 0);
float bb_JoyYaw(int port = 0);
float bb_JoyRoll(int port = 0);
int bb_JoyHat(int port = 0);
int bb_JoyXDir(int port = 0);
int bb_JoyYDir(int port = 0);
int bb_JoyZDir(int port = 0);
int bb_JoyUDir(int port = 0);
int bb_JoyVDir(int port = 0);
int bb_JoyDown(int btn, int port = 0);
int bb_JoyHit(int btn, int port = 0);
int bb_GetJoy(int port = 0);
int bb_WaitJoy(int port = 0);
int bb_MouseWait();
int bb_JoyWait(int port = 0);
void bb_EnableDirectInput(int enable);
int bb_DirectInputEnabled();
void bb_FlushJoy();

// ---- bb_light.h ----
int bb_CreateLight(int type = 1, int parent = 0);
void bb_LightColor(int light, float r, float g, float b);
void bb_LightRange(int light, float range);
void bb_LightConeAngles(int light, float inner_angle, float outer_angle);

// ---- bb_listener.h ----
int bb_CreateListener(int parent, float rolloff = 1.0f, float doppler = 1.0f, float distance = 1.0f);
int bb_EmitSound(int snd, int entity);

// ---- bb_loader.h ----
void bb_LoaderMatrix(const bbString& file_ext, float xx, float xy, float xz, float yx, float yy, float yz, float zx, float zy, float zz);
int bb_LoadMesh(const bbString& file, int parent = 0);
int bb_LoadAnimMesh(const bbString& file, int parent = 0);
int bb_LoadAnimSeq(int entity, const bbString& file);

// ---- bb_md2.h ----
int bb_LoadMD2(const bbString& file, int parent = 0);
void bb_AnimateMD2(int md2, int mode = 1, float speed = 1.0f, int first = 0, int last = 9999, float trans = 0.0f);
float bb_MD2AnimTime(int md2);
int bb_MD2AnimLength(int md2);
int bb_MD2Animating(int md2);

// ---- bb_mesh.h ----
int bb_CreateCube(int parent = 0);
int bb_CreateSphere(int segs = 8, int parent = 0);
int bb_CreateCylinder(int segs = 8, int solid = 1, int parent = 0);
int bb_CreateCone(int segs = 8, int solid = 1, int parent = 0);
void bb_EntityTexture(int entity, int texture, int frame = 0, int index = 0);
void bb_PaintMesh(int mesh, int brush);
float bb_MeshWidth(int h);
float bb_MeshHeight(int h);
float bb_MeshDepth(int h);
void bb_MeshCullBox(int mesh, float x, float y, float z, float width, float height, float depth);
int bb_CreateMesh(int parent = 0);
int bb_CountSurfaces(int h);
void bb_ScaleMesh(int h, float x_scale, float y_scale, float z_scale);
void bb_PositionMesh(int h, float x, float y, float z);
void bb_RotateMesh(int h, float pitch, float yaw, float roll);
void bb_FitMesh(int h, float x, float y, float z, float width, float height, float depth, int uniform = 0);
void bb_FlipMesh(int h);
void bb_UpdateNormals(int h);
void bb_LightMesh(int h, float red, float green, float blue, float range = 0.0f, float light_x = 0.0f, float light_y = 0.0f, float light_z = 0.0f);
void bb_AddMesh(int source_mesh, int dest_mesh);
int bb_CopyMesh(int mesh, int parent = 0);
int bb_MeshesIntersect(int mesh_a, int mesh_b);

// ---- bb_mirror.h ----
int bb_CreateMirror(int parent = 0);

// ---- bb_movie.h ----
int bb_OpenMovie(const bbString& file);
int bb_DrawMovie(int movie, int x = 0, int y = 0, int w = -1, int h = -1);
int bb_MovieWidth(int movie);
int bb_MovieHeight(int movie);
int bb_MoviePlaying(int movie);
void bb_CloseMovie(int movie);

// ---- bb_net.h ----
int bb_StartNetGame();
int bb_HostNetGame(const bbString& game_name);
int bb_JoinNetGame(const bbString& game_name, const bbString& ip_address);
void bb_StopNetGame();
int bb_CreateNetPlayer(const bbString& name);
void bb_DeleteNetPlayer(int player);
bbString bb_NetPlayerName(int player);
int bb_NetPlayerLocal(int player);
void bb_SendNetMsg(int type, const bbString& msg, int from_player, int to_player = 0, int reliable = 1);
int bb_RecvNetMsg();
int bb_NetMsgType();
int bb_NetMsgFrom();
int bb_NetMsgTo();
bbString bb_NetMsgData();
int bb_FindNetGames(int timeout = 1000);
bbString bb_NetGameName(int index);
bbString bb_NetGameIP(int index);
int bb_NetGamePlayers(int index);
int bb_NetGameLAN(int index);
int bb_NetGameHost();
void bb_NetGameApp(const bbString& id);
void bb_NetGamePort(int port);
void bb_NetGameServer(const bbString& url);
void bb_NetGameUPnP(int enable);
void bb_NetGameStun(const bbString& servers);
void bb_NetGameLog(const bbString& file);
int bb_NetGameServerStatus();
int bb_NetGameReport(const bbString& text);
int bb_NetGameForwarded();

// ---- bb_plane.h ----
int bb_CreatePlane(int segs = 1, int parent = 0);

// ---- bb_runtime.h ----
void bbInit(int argc = 0, char** argv = nullptr);
void bbEnd();
void bb_Print(float val);
void bb_Print(double val);
void bb_Print(const bb_Ext &val);
void bb_Print();
bbString bb_Input(const bbString &prompt = "");

// ---- bb_sdl.h ----
bool bb_PollEvents();
int bb_WaitKey();

// ---- bb_socket.h ----
bbString bb_DottedIP(int ip);
int bb_CountHostIPs(const bbString& host_name);
int bb_HostIP(int host_index);
int bb_OpenTCPStream(const bbString& server, int server_port, int local_port = 0);
void bb_CloseTCPStream(int tcp_stream);
int bb_CreateTCPServer(int port);
void bb_CloseTCPServer(int tcp_server);
int bb_AcceptTCPStream(int tcp_server);
int bb_TCPStreamIP(int tcp_stream);
int bb_TCPStreamPort(int tcp_stream);
void bb_TCPTimeouts(int read_millis, int accept_millis);
int bb_CreateUDPStream(int port = 0);
void bb_CloseUDPStream(int udp_stream);
int bb_RecvUDPMsg(int udp_stream);
void bb_SendUDPMsg(int udp_stream, int dest_ip, int dest_port = 0);
int bb_UDPStreamIP(int udp_stream);
int bb_UDPStreamPort(int udp_stream);
int bb_UDPMsgIP(int udp_stream);
int bb_UDPMsgPort(int udp_stream);
void bb_UDPTimeouts(int recv_timeout);
void bb_CopyStream(int src_stream, int dest_stream, int buffer_size = 1024);

// ---- bb_sound.h ----
int bb_LoadSound(const bbString& file);
int bb_Load3DSound(const bbString& file);
void bb_FreeSound(int snd);
int bb_PlaySound(int snd);
void bb_LoopSound(int snd);
void bb_StopChannel(int ch);
void bb_PauseChannel(int ch);
void bb_ResumeChannel(int ch);
int bb_ChannelPlaying(int ch);
void bb_ChannelVolume(int ch, float vol);
void bb_ChannelPan(int ch, float pan);
void bb_ChannelPitch(int ch, int hz);
void bb_StopMusic();
int bb_PlayMusic(const bbString& file, int flags = -1);
int bb_MusicPlaying();
int bb_PlayCDTrack(int track, int mode = 1);
void bb_SoundVolume(int snd, float vol);
void bb_SoundPan(int snd, float pan);
void bb_SoundPitch(int snd, int hz);

// ---- bb_sprite.h ----
int bb_CreateSprite(int parent = 0);
int bb_LoadSprite(const bbString& file, int texture_flags = 1, int parent = 0);
void bb_RotateSprite(int sprite, float angle);
void bb_ScaleSprite(int sprite, float x_scale, float y_scale);
void bb_HandleSprite(int sprite, float x_handle, float y_handle);
void bb_SpriteViewMode(int sprite, int view_mode);

// ---- bb_surface.h ----
int bb_GetSurface(int mesh, int surface_index);
int bb_CreateSurface(int mesh, int brush = 0);
int bb_FindSurface(int mesh, int brush);
int bb_GetSurfaceBrush(int surface);
void bb_PaintSurface(int surface, int brush);
void bb_ClearSurface(int surface, int clear_vertices = 1, int clear_triangles = 1);
int bb_CountVertices(int surface);
int bb_CountTriangles(int surface);
int bb_AddVertex(int surface, float x, float y, float z, float u = 0.0f, float v = 0.0f, float w = 1.0f);
int bb_AddTriangle(int surface, int v0, int v1, int v2);
void bb_VertexCoords(int surface, int index, float x, float y, float z);
void bb_VertexNormal(int surface, int index, float nx, float ny, float nz);
void bb_VertexColor(int surface, int index, float red, float green, float blue, float alpha = 1.0f);
void bb_VertexTexCoords(int surface, int index, float u, float v, float w = 1.0f, int coord_set = 0);
float bb_VertexX(int surface, int index);
float bb_VertexY(int surface, int index);
float bb_VertexZ(int surface, int index);
float bb_VertexNX(int surface, int index);
float bb_VertexNY(int surface, int index);
float bb_VertexNZ(int surface, int index);
float bb_VertexRed(int surface, int index);
float bb_VertexGreen(int surface, int index);
float bb_VertexBlue(int surface, int index);
float bb_VertexAlpha(int surface, int index);
float bb_VertexU(int surface, int index, int coord_set = 0);
float bb_VertexV(int surface, int index, int coord_set = 0);
float bb_VertexW(int surface, int index, int coord_set = 0);
int bb_TriangleVertex(int surface, int index, int vertex);

// ---- bb_system.h ----
int bb_MilliSecs();
bbString bb_CurrentDate();
bbString bb_CurrentTime();
int bb_CreateTimer(int hz);
int bb_WaitTimer(int handle);
void bb_FreeTimer(int handle);
void bb_Delay(int ms);
void bb_AppTitle(const bbString &title, const bbString &close_prompt = "");
bbString bb_CommandLine();
void bb_ExecFile(const bbString &command);
void bb_DebugLog(const bbString &text);
void bb_Stop();
void bb_RuntimeStats();
void bb_RuntimeError(const bbString &msg);
bbString bb_GetEnv(const bbString &key);
void bb_SetEnv(const bbString &key, const bbString &val);
bbString bb_SystemProperty(const bbString &prop);
int bb_CallDLL(const bbString &dll, const bbString &func, int /*in_bank*/ = 0, int /*out_bank*/ = 0);
void bb_Notify(const bbString &msg, int serious = 0);
int bb_Confirm(const bbString &msg, int serious = 0);
int bb_Proceed(const bbString &msg, int serious = 0);

// ---- bb_terrain.h ----
int bb_CreateTerrain(int grid_size, int parent = 0);
int bb_LoadTerrain(const bbString& heightmap_file, int parent = 0);
void bb_TerrainDetail(int terrain, int detail_level, int morph = 0);
void bb_TerrainShading(int terrain, int enable);
int bb_TerrainSize(int terrain);
float bb_TerrainHeight(int terrain, int terrain_x, int terrain_z);
void bb_ModifyTerrain(int terrain, int terrain_x, int terrain_z, float height, int realtime = 0);
float bb_TerrainX(int terrain, float world_x, float world_y, float world_z);
float bb_TerrainY(int terrain, float world_x, float world_y, float world_z);
float bb_TerrainZ(int terrain, float world_x, float world_y, float world_z);

// ---- bb_texture.h ----
void bb_ClearTextureFilters();
void bb_TextureFilter(const bbString &match_text, int texture_flags = 1);
int bb_LoadTexture(const bbString &file, int flags = 1);
int bb_LoadAnimTexture(const bbString &file, int flags, int width, int height, int first, int count);
int bb_CreateTexture(int width, int height, int flags = 1, int frames = 1);
void bb_FreeTexture(int texture);
int bb_TextureWidth(int texture);
int bb_TextureHeight(int texture);
bbString bb_TextureName(int texture);
int bb_ActiveTextures();
int bb_HWTexUnits();
void bb_ScaleTexture(int texture, float u_scale, float v_scale);
void bb_PositionTexture(int texture, float u_offset, float v_offset);
void bb_RotateTexture(int texture, float angle);
void bb_TextureBlend(int texture, int blend);
void bb_TextureCoords(int texture, int coords);
int bb_TextureBuffer(int texture, int frame = 0);
void bb_SetCubeFace(int /*texture*/, int /*face*/);
void bb_SetCubeMode(int /*texture*/, int /*mode*/);

#endif // BLITZNEXT_BB_API_H
