import type { ExecutablePath } from "#src/core/usage/app-id.ts";

import { Category } from "./category.ts";

// Windows tells nobody what an app is for, as the Play Store does, so this is
// the app's own list: executable names without `.exe`, in lower case
const EXECUTABLES: Readonly<Record<Exclude<Category, typeof Category.UNKNOWN>, string>> = {
  [Category.AUDIO]: "spotify,applemusic,itunes,foobar2000,audacity,tidal,deezer,musicbee,aimp,winamp,reaper,fl64",
  [Category.BOOKS]: "kindle,calibre,ebook-viewer,sumatrapdf,audible",
  [Category.BROWSER]:
    "chrome,msedge,firefox,brave,opera,opera_gx,vivaldi,arc,zen,chromium,thorium,librewolf,waterfox,floorp,comet,dia",
  [Category.BUSINESS]: "salesforce,quickbooks,zoho",
  [Category.COMMUNICATION]:
    "whatsapp,whatsapp.root,telegram,signal,slack,teams,ms-teams,zoom,skype,outlook,olk,thunderbird,hxoutlook,viber,line,wechat,weixin,element,beeper,phoneexperiencehost,webex,mailbird,messenger",
  [Category.CREATIVITY]:
    "photoshop,illustrator,indesign,afterfx,adobe premiere pro,blender,figma,inkscape,gimp,gimp-3,krita,mspaint,canva,affinity,resolve,capcut,obs64,obs32,camtasia,sketchup,fusion360,clipstudiopaint",
  [Category.DEVELOPMENT]:
    "code,code - insiders,cursor,windsurf,devenv,webstorm64,idea64,pycharm64,rider64,clion64,goland64,phpstorm64,rustrover64,datagrip64,studio64,sublime_text,notepad++,windowsterminal,wt,powershell,pwsh,cmd,conhost,openconsole,wezterm-gui,alacritty,warp,githubdesktop,gitkraken,postman,insomnia,docker desktop,dbeaver,zed,unity,unrealeditor,godot,fiddler,wireshark",
  [Category.EDUCATION]: "anki,duolingo,geogebra,matlab,mathematica,zotero,rstudio",
  [Category.ENTERTAINMENT]: "twitch,crunchyroll",
  [Category.FINANCE]: "tradingview,metatrader,ledger live,gnucash,exodus",
  [Category.GAMING]:
    "steam,steamwebhelper,epicgameslauncher,battle.net,riotclientux,leagueclientux,league of legends,valorant-win64-shipping,galaxyclient,eadesktop,ubisoftconnect,upc,xboxpcapp,gamebar,minecraft,minecraft.windows,minecraftlauncher,robloxplayerbeta,cs2,dota2,gta5,fortniteclient-win64-shipping,overwatch,playnite.desktopapp,playnite.fullscreenapp,retroarch,dolphin",
  [Category.NEWS]: "feedly,inoreader,newsblur",
  [Category.PHOTOS]: "photos,lightroom,irfanview,i_view64,fsviewer,xnviewmp,digikam",
  [Category.PRODUCTIVITY]:
    "winword,excel,powerpnt,onenote,notion,notion calendar,obsidian,evernote,todoist,ticktick,acrobat,acrord32,foxitpdfeditor,notepad,wordpad,soffice,soffice.bin,trello,asana,linear,clickup,claude,chatgpt,perplexity,microsoft.notes,todo,onedrive",
  [Category.SHOPPING]: "amazon,ebay,aliexpress",
  [Category.SOCIAL]:
    "discord,discordcanary,discordptb,facebook,instagram,tiktok,reddit,twitter,snapchat,linkedin,bluesky,pinterest,vesktop",
  [Category.TOOLS]:
    "explorer,systemsettings,taskmgr,regedit,mmc,control,winstore.app,calculatorapp,snippingtool,7zfm,winrar,powertoys,everything,1password,bitwarden,keepassxc,anydesk,teamviewer,mstsc,vmware,virtualboxvm,hwinfo64,wiztree64,sharex,autohotkey64,nvidia app,time",
  [Category.VIDEO]:
    "vlc,mpv,mpc-hc64,mpc-be64,potplayermini64,wmplayer,microsoft.media.player,netflix,disney+,primevideo,youtube,plex,plex htpc,stremio,kodi,jellyfinmediaplayer,freetube"
};

// Where game stores install: an app under one of these is a game even when its name is in no list
const GAME_FOLDERS = [
  String.raw`\steamapps\common`,
  String.raw`\epic games`,
  String.raw`\gog games`,
  String.raw`\xboxgames`,
  String.raw`\riot games`,
  String.raw`\ea games`
];

const NAME_SEPARATOR = ",";
const FOLDER_SEPARATOR = "\\";

const categoryByExecutable = new Map(
  Object.values(Category).flatMap(category =>
    category === Category.UNKNOWN
      ? []
      : EXECUTABLES[category].split(NAME_SEPARATOR).map(executable => [executable, category] as const)
  )
);

/** The category of an app from the full path of its executable; unknown when no list has it, and then the user can pick one */
export function guessCategory(executablePath: ExecutablePath) {
  const path = executablePath.toLowerCase();
  const executable = path.slice(path.lastIndexOf(FOLDER_SEPARATOR) + 1).replace(/\.exe$/u, "");
  const listed = categoryByExecutable.get(executable);
  if (listed !== undefined) {
    return listed;
  }

  const isInGameFolder = GAME_FOLDERS.some(folder => path.includes(`${folder}${FOLDER_SEPARATOR}`));
  return isInGameFolder ? Category.GAMING : Category.UNKNOWN;
}
