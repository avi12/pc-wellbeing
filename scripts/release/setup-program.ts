import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const SETUP_SCRIPT = "setup.cmd";
const UNPACKED_FOLDER = "app";
const IEXPRESS = path.join(process.env["SystemRoot"] ?? String.raw`C:\Windows`, "System32", "iexpress.exe");

/** Unpacks the release zip next to itself, runs the app (which installs itself and starts the installed copy), then cleans up */
function setupScript({ zipName, programName }: { zipName: string; programName: string }) {
  return [
    "@echo off",
    "setlocal",
    `set "unpacked=%~dp0${UNPACKED_FOLDER}"`,
    'mkdir "%unpacked%"',
    `tar -xf "%~dp0${zipName}" -C "%unpacked%" || exit /b 1`,
    `"%unpacked%\\${programName}"`,
    'rmdir /s /q "%unpacked%"',
    ""
  ].join("\r\n");
}

/** IExpress's directive file: one hidden, per-user package that runs the setup script and asks nothing */
function directives({
  target,
  title,
  sourceFolder,
  files
}: {
  target: string;
  title: string;
  sourceFolder: string;
  files: readonly string[];
}) {
  return [
    "[Version]",
    "Class=IEXPRESS",
    "SEDVersion=3",
    "[Options]",
    "PackagePurpose=InstallApp",
    "ShowInstallProgramWindow=1",
    "HideExtractAnimation=1",
    "UseLongFileName=1",
    "InsideCompressed=0",
    "CAB_FixedSize=0",
    "CAB_ResvCodeSigning=0",
    "RebootMode=N",
    "InstallPrompt=",
    "DisplayLicense=",
    "FinishMessage=",
    `TargetName=${target}`,
    `FriendlyName=${title}`,
    `AppLaunched=cmd.exe /d /c ${SETUP_SCRIPT}`,
    "PostInstallCmd=<None>",
    "AdminQuietInstCmd=",
    "UserQuietInstCmd=",
    "SourceFiles=SourceFiles",
    "[SourceFiles]",
    `SourceFiles0=${sourceFolder}\\`,
    "[SourceFiles0]",
    ...files.map(file => `${file}=`),
    ""
  ].join("\r\n");
}

/**
 * Wraps the release zip into one setup program with IExpress, which every Windows ships: it unpacks into a temporary
 * folder and runs the app from there, which copies itself into the user's install root
 */
export async function buildSetupProgram({
  zip,
  programName,
  target,
  title,
  workFolder
}: {
  zip: string;
  programName: string;
  target: string;
  title: string;
  workFolder: string;
}) {
  const sourceFolder = path.dirname(zip);
  const zipName = path.basename(zip);
  await mkdir(workFolder, {
    recursive: true
  });
  await writeFile(
    path.join(sourceFolder, SETUP_SCRIPT),
    setupScript({
      zipName,
      programName
    })
  );
  const directivesPath = path.join(workFolder, "setup.sed");
  await writeFile(
    directivesPath,
    directives({
      target,
      title,
      sourceFolder,
      files: [SETUP_SCRIPT, zipName]
    })
  );
  execFileSync(IEXPRESS, ["/N", "/Q", directivesPath], {
    stdio: "inherit"
  });
  await rm(path.join(sourceFolder, SETUP_SCRIPT));
}
