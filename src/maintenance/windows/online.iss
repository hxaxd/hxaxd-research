#include "common.iss"

[Setup]
AppId=hxaxd-research-download
CreateAppDir=no
Uninstallable=no
DisableReadyPage=yes
DisableFinishedPage=yes
DisableWelcomePage=yes
CloseApplications=no

[Files]
Source: "{#PackageUrl}"; DestDir: "{tmp}"; DestName: "hxaxd-research-offline.exe"; ExternalSize: {#FileSize}; Hash: "{#Digest}"; Flags: external download ignoreversion

[Code]
var
  InstallerExitCode: Integer;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Args: String;
begin
  if CurStep <> ssPostInstall then exit;
  Args := '/LANG=' + ActiveLanguage;
  if WizardSilent then
    Args := Args + ' /VERYSILENT /SUPPRESSMSGBOXES /NORESTART';
  if not Exec(ExpandConstant('{tmp}\hxaxd-research-offline.exe'), Args, '', SW_SHOW, ewWaitUntilTerminated, InstallerExitCode) then
    RaiseException(SysErrorMessage(InstallerExitCode));
end;

function GetCustomSetupExitCode: Integer;
begin
  Result := InstallerExitCode;
end;
