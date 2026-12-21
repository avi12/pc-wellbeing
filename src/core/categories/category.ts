import { z } from "#src/core/zod.ts";

/** What an app is for; the ids are stored, so they stay as they are */
export const Category = {
  AUDIO: "audio",
  BOOKS: "books",
  BROWSER: "browser",
  BUSINESS: "business",
  COMMUNICATION: "communication",
  CREATIVITY: "creativity",
  DEVELOPMENT: "development",
  EDUCATION: "education",
  ENTERTAINMENT: "entertainment",
  FINANCE: "finance",
  GAMING: "gaming",
  NEWS: "news",
  PHOTOS: "photos",
  PRODUCTIVITY: "productivity",
  SHOPPING: "shopping",
  SOCIAL: "social",
  TOOLS: "tools",
  VIDEO: "video",
  UNKNOWN: "unknown"
} as const;

/** A category id as stored and sent */
export const categorySchema = z.enum(Category);
export type Category = z.infer<typeof categorySchema>;

// Where game stores install: an app under one of these is a game even when its name is in no list
const GAME_FOLDERS = [
  String.raw`\steamapps\common`,
  String.raw`\epic games`,
  String.raw`\gog games`,
  String.raw`\xboxgames`,
  String.raw`\riot games`,
  String.raw`\ea games`
];

/** What tells one category from another; everything else reads it */
interface CategoryDetails {
  /**
   * Windows tells nobody what an app is for, as the Play Store does, so this is the app's own list:
   * executable names without `.exe`, in lower case, joined by commas
   */
  readonly executables: string;
  /** Folders every app under which is of this category, even when its name is in no list */
  readonly folders: readonly string[];
  /** Whether it says what an app is for; the chart's top categories leave out the one that does not */
  readonly isNamed: boolean;
  /** Too vague to explain a change in a week, so no sentence is about it */
  readonly isVague: boolean;
  /** Its place among the categories people most often want less of, the most likely first; null outside them */
  readonly focusRank: number | null;
}

/** Every category: adding one is an entry here and its label in the window's text */
export const CATEGORY_DETAILS = {
  [Category.AUDIO]: {
    executables: "spotify,applemusic,itunes,foobar2000,audacity,tidal,deezer,musicbee,aimp,winamp,reaper,fl64",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.BOOKS]: {
    executables: "kindle,calibre,ebook-viewer,sumatrapdf,audible",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.BROWSER]: {
    executables:
      "chrome,msedge,firefox,brave,opera,opera_gx,vivaldi,arc,zen,chromium,thorium,librewolf,waterfox,floorp,comet,dia",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 4
  },
  [Category.BUSINESS]: {
    executables: "salesforce,quickbooks,zoho",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.COMMUNICATION]: {
    executables:
      "whatsapp,whatsapp.root,telegram,signal,slack,teams,ms-teams,zoom,skype,outlook,olk,thunderbird,hxoutlook,viber,line,wechat,weixin,element,beeper,phoneexperiencehost,webex,mailbird,messenger",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.CREATIVITY]: {
    executables:
      "photoshop,illustrator,indesign,afterfx,adobe premiere pro,blender,figma,inkscape,gimp,gimp-3,krita,mspaint,canva,affinity,resolve,capcut,obs64,obs32,camtasia,sketchup,fusion360,clipstudiopaint",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.DEVELOPMENT]: {
    executables:
      "code,code - insiders,cursor,windsurf,devenv,webstorm64,idea64,pycharm64,rider64,clion64,goland64,phpstorm64,rustrover64,datagrip64,studio64,sublime_text,notepad++,windowsterminal,wt,powershell,pwsh,cmd,conhost,openconsole,wezterm-gui,alacritty,warp,githubdesktop,gitkraken,postman,insomnia,docker desktop,dbeaver,zed,unity,unrealeditor,godot,fiddler,wireshark",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.EDUCATION]: {
    executables: "anki,duolingo,geogebra,matlab,mathematica,zotero,rstudio",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.ENTERTAINMENT]: {
    executables: "twitch,crunchyroll",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 2
  },
  [Category.FINANCE]: {
    executables: "tradingview,metatrader,ledger live,gnucash,exodus",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.GAMING]: {
    executables:
      "steam,steamwebhelper,epicgameslauncher,battle.net,riotclientux,leagueclientux,league of legends,valorant-win64-shipping,galaxyclient,eadesktop,ubisoftconnect,upc,xboxpcapp,gamebar,minecraft,minecraft.windows,minecraftlauncher,robloxplayerbeta,cs2,dota2,gta5,fortniteclient-win64-shipping,overwatch,playnite.desktopapp,playnite.fullscreenapp,retroarch,dolphin",
    folders: GAME_FOLDERS,
    isNamed: true,
    isVague: false,
    focusRank: 5
  },
  [Category.NEWS]: {
    executables: "feedly,inoreader,newsblur",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 7
  },
  [Category.PHOTOS]: {
    executables: "photos,lightroom,irfanview,i_view64,fsviewer,xnviewmp,digikam",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.PRODUCTIVITY]: {
    executables:
      "winword,excel,powerpnt,onenote,notion,notion calendar,obsidian,evernote,todoist,ticktick,acrobat,acrord32,foxitpdfeditor,notepad,wordpad,soffice,soffice.bin,trello,asana,linear,clickup,claude,chatgpt,perplexity,microsoft.notes,todo,onedrive",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: null
  },
  [Category.SHOPPING]: {
    executables: "amazon,ebay,aliexpress",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 6
  },
  [Category.SOCIAL]: {
    executables:
      "discord,discordcanary,discordptb,facebook,instagram,tiktok,reddit,twitter,snapchat,linkedin,bluesky,pinterest,vesktop",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 1
  },
  [Category.TOOLS]: {
    executables:
      "explorer,systemsettings,taskmgr,regedit,mmc,control,winstore.app,calculatorapp,snippingtool,7zfm,winrar,powertoys,everything,1password,bitwarden,keepassxc,anydesk,teamviewer,mstsc,vmware,virtualboxvm,hwinfo64,wiztree64,sharex,autohotkey64,nvidia app,time",
    folders: [],
    isNamed: true,
    isVague: true,
    focusRank: null
  },
  [Category.VIDEO]: {
    executables:
      "vlc,mpv,mpc-hc64,mpc-be64,potplayermini64,wmplayer,microsoft.media.player,netflix,disney+,primevideo,youtube,plex,plex htpc,stremio,kodi,jellyfinmediaplayer,freetube",
    folders: [],
    isNamed: true,
    isVague: false,
    focusRank: 3
  },
  [Category.UNKNOWN]: {
    executables: "",
    folders: [],
    isNamed: false,
    isVague: true,
    focusRank: null
  }
} as const satisfies Record<Category, CategoryDetails>;

const ALL_CATEGORIES = Object.values(Category);

/** Categories too vague to explain a change in a week */
export const VAGUE_CATEGORIES: ReadonlySet<Category> = new Set(
  ALL_CATEGORIES.filter(category => CATEGORY_DETAILS[category].isVague)
);

/** Categories that say nothing of what an app is for */
export const UNNAMED_CATEGORIES: ReadonlySet<Category> = new Set(
  ALL_CATEGORIES.filter(category => !CATEGORY_DETAILS[category].isNamed)
);

/** The categories people most often want less of, the most likely first; the cards on single apps look here */
export const FOCUS_CATEGORIES = ALL_CATEGORIES.flatMap(category => {
  const rank = CATEGORY_DETAILS[category].focusRank;
  return rank === null
    ? []
    : [
        {
          category,
          rank
        }
      ];
})
  .toSorted((first, second) => first.rank - second.rank)
  .map(({ category }) => category);
