#include "common.iss"

[Setup]
AppId=hxaxd-research
AppMutex=hxaxd-research
SourceDir={#Stage}
DefaultDirName={localappdata}\hxaxd-research
UninstallDisplayIcon={app}\hxaxd-research.exe
Compression=lzma2/fast
SolidCompression=yes
UsePreviousTasks=no

[CustomMessages]
en.StartAtLogin=Start at sign-in
zhCN.StartAtLogin=登录时启动
zhTW.StartAtLogin=登入時啟動

[Tasks]
Name: "startup"; Description: "{cm:StartAtLogin}"
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked

[InstallDelete]
Type: filesandordirs; Name: "{app}\src\skills\diagram-design"; Check: FileExists(ExpandConstant('{app}\hxaxd-research.exe'))
Type: filesandordirs; Name: "{app}\src\skills\research"; Check: FileExists(ExpandConstant('{app}\hxaxd-research.exe'))
Type: filesandordirs; Name: "{app}\src\skills\writing"; Check: FileExists(ExpandConstant('{app}\hxaxd-research.exe'))

[Files]
Source: "hxaxd-research.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "node.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "Node-LICENSE.txt"; DestDir: "{app}"
Source: "LICENSE"; DestDir: "{app}"
Source: "package.json"; DestDir: "{app}"
Source: "config.default.jsonc"; DestDir: "{app}"
Source: "src\*"; DestDir: "{app}\src"; Excludes: "\maintenance"; Flags: recursesubdirs ignoreversion
Source: "public\*"; DestDir: "{app}\public"; Flags: recursesubdirs ignoreversion
Source: "node_modules\*"; DestDir: "{app}\node_modules"; Excludes: "\.bin,\@next\swc-*,*.map"; Flags: recursesubdirs ignoreversion
Source: ".next\*"; DestDir: "{app}\.next"; Excludes: "\cache,\build,\diagnostics,\node_modules,\types,\trace*,*.map,*.nft.json"; Flags: recursesubdirs ignoreversion
Source: "externals\*"; DestDir: "{app}\.next\node_modules"; Excludes: "*.map"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{userprograms}\hxaxd-research"; Filename: "{app}\hxaxd-research.exe"
Name: "{userdesktop}\hxaxd-research"; Filename: "{app}\hxaxd-research.exe"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "hxaxd-research"; ValueData: """{app}\hxaxd-research.exe"" --background"; Tasks: startup; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueName: "hxaxd-research"; Tasks: not startup; Flags: deletevalue uninsdeletevalue

[Run]
Filename: "{app}\hxaxd-research.exe"; Description: "{cm:LaunchProgram,hxaxd-research}"; Flags: postinstall nowait skipifsilent

[Code]
procedure InitializeWizard;
begin
  if RegKeyExists(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\hxaxd-research_is1') then begin
    if not RegValueExists(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', 'hxaxd-research') then
      WizardSelectTasks('!startup');
    if FileExists(ExpandConstant('{userdesktop}\hxaxd-research.lnk')) then
      WizardSelectTasks('desktopicon');
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
begin
  if CurStep = ssPostInstall then
    if not Exec(ExpandConstant('{app}\node.exe'), 'src\app\install.mjs', ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Code)
      or (Code <> 0) then
      RaiseException('hxaxd-research: src\app\install.mjs (' + IntToStr(Code) + ')');
end;
