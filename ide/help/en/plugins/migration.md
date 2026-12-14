---
id: topic.plugins.migration
kind: topic
title: Moving from UserLibs and CallDLL to plugins
category: plugins
summary: Replace a legacy DLL call or .decls declaration with a named BLTZNXT command and check which plugin the project uses.
aliases: [UserLibs, UserLib, CallDLL, DLL, decls, native library, migration, plugin, bltzplug, ABI]
---

## Find a replacement

BLTZNXT does not import Blitz3D UserLibs declarations. The compatibility command `CallDLL` writes a diagnostic to standard error and returns 0 without calling the library. A zero result cannot tell you whether the old operation succeeded.

1. Find the old declaration or call site. Record the argument types, result and ownership of any banks or handles.
2. Open **Plugins** in the help toolbar. Search for the operation or the plugin name. Check the version and the status for the current program.
3. Replace the old call with the plugin's named command. Pass exactly the arguments in its signature. An old bank layout only applies if the plugin explicitly supports it.
4. Test the result and the error path before removing the old code. Check how the plugin releases resources.

## Where the compiler looks

A project plugin belongs in `plugins/<name>/` beside the main source file. With no project open, the active saved source file determines the folder. A plugin installed in the BLTZNXT `plugins/` folder is available globally. A project copy takes precedence over a global copy of the same name.

The folder contains a matching `<name>.bltzplug` description, the native library for the target system and any required supporting files. The IDE reads metadata through the compiler. Opening the catalog neither runs a library nor grants approval.

## Read the status

| Status | What to check |
| --- | --- |
| Availability unknown | The compiler is missing or cannot list plugins. Bundled documentation remains readable. |
| Not installed for this program | Check the selected project, its main file and the plugin folder. |
| Detected | A description was found but approval information is incomplete. |
| Approval required | Review the source and files before allowing the project plugin in the build dialog. A changed binary can require new approval. |
| Available | The compiler recognizes the approved plugin. Check any external service requirements separately. |
| Missing from this version | The bundled documentation includes a symbol absent from the detected version. |
| Command conflict | The name is already in use. Review the conflicting description and choose a plugin with a distinct command prefix. |

## If you maintain the library

Use `sdk/plugin_template/` and `PLUGIN_AUTHORS.md` in the BLTZNXT distribution. Expose a small typed interface using the plugin ABI. A 32-bit Windows library requires a compatible rebuild or a replacement for the 64-bit target. Renaming a DLL or copying a .decls file cannot convert it.

The template's `test.bb` uses `MyPlugAdd(2, 40)` to return 42 and reads the constant `MyPlugAnswer`. Compare those names with the template description. For a service that also needs initialization, see [SteamInit](help:plugin.bltzsteam.steaminit).
