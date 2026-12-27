/** How many times the prompt was edited. Only the count: never what was typed. */
export type KeyCount = number

export type PetName = 'deshi' | 'fox' | 'shiba' | 'cat' | 'toad' | 'owl' | 'dragon'
export type OutfitName = 'shadow' | 'snow' | 'bamboo' | 'sakura' | 'wave' | 'gold' | 'festive'
export type SeasonName = 'sakura' | 'fireflies' | 'maple' | 'snow'

/** What someone may be busy with: a scene for each kind of tool, or thinking. */
export type Busy = 'think' | 'read' | 'search' | 'cut' | 'seal' | 'crane' | 'stamp' | 'fan'
/** Every scene of the small ninja beside writing, resting and the forge. */
export type WorkName = Exclude<Busy, 'think'> | 'tumble' | 'target' | 'roll' | 'tea' | 'vanish' | 'wave' | 'cheer'

/** What the person picked in the dojo; kept across sessions. */
export type Choices = {
  /** Up to three companions, the first nearest to the ninja. */
  pets: PetName[]
  /** `auto` follows the season. */
  outfit: OutfitName | 'auto'
  /** What drifts through the window while Claude works; `auto` goes by the month. */
  season: SeasonName | 'auto' | 'off'
  /** Whether the ninja says a word now and then. */
  isChatty: boolean
  /** Whether the dashboard moves while Claude works. */
  isLively: boolean
  /** What of this mod is switched off; empty is all of it on. */
  off: Feature[]
}

/** A part this mod adds to Claude Code that can be switched off, leaving what Claude Code draws itself. */
export type Feature = 'welcome' | 'ninja' | 'hide' | 'send' | 'alert' | 'pets' | 'toasts' | 'weather' | 'dashboard' | 'words' | 'hints' | 'edge' | 'code' | 'war' | 'needs'

/** Who picks the models and the efforts of a war: a ready plan, or the person, role by role. */
export type WarMode = 'eco' | 'medium' | 'max' | 'advanced'
/**
 * What is settled at the table of `/dojo war`. A model goes by its short name; none is this window's
 * own. The models and efforts in here are the person's own, used in `advanced` alone, and kept while
 * another mode is on: ask `forces` in `hooks/war/plan.ts` who really fights.
 */
export type WarPlan = {
  mode: WarMode
  general: string
  /** An effort is one of the five levels; none is this window's own. */
  generalEffort: string
  soldier: string
  soldierEffort: string
  /** The most soldiers at the same time. */
  count: number
  /** None: nobody but the general looks the work over. */
  reviewer: string
  reviewerEffort: string
  /** Whether each soldier works in a git worktree of its own. */
  isApart: boolean
}
/** Another Claude process called by the general, by the job Claude Code knows it as. */
export type Aid = { job: string; name: string }
/** A war: ready for a task, its first or its next, or at one. */
export type Campaign = {
  stage: 'armed' | 'fighting'
  plan: WarPlan
  aids: Aid[]
  /** The plan as the general last heard it, where it was changed since. */
  told?: WarPlan
  /** Whether a task was done already, and it waits for the next. */
  isIdle?: boolean
}
/** What somebody in the dojo is in a war. */
export type WarPart = 'general' | 'soldier' | 'metsuke'
/** The war as the dashboard shows it. */
export type WarSight = {
  stage: Campaign['stage']
  mode: WarMode
  /** Soldiers that are out, and the most there may be. */
  out: number
  most: number
  /** Whether there is a metsuke, and whether it is at work. */
  hasMetsuke: boolean
  isReviewed: boolean
  /** Other Claude processes that were called. */
  aids: number
  /** With what the general thinks, as the plan says; an empty word is this window's own. */
  general?: { model: string; effort: string }
}
/** `mission` is the task that was written behind `/dojo war`, if any. */
export type WarTable = { plan: WarPlan; isGit: boolean; isDirty: boolean; mission?: string }

/** One session on this machine, as `/plist` shows it. */
export type Proc = {
  id: string
  number: number
  name: string
  /** The folder it is in, with `~` for home. */
  place: string
  isBackground: boolean
  isOwn: boolean
  isStopping: boolean
  status: 'busy' | 'waiting' | 'idle'
  since: number
  needs: string
  /** KB of memory its process holds, 0 where that is not known. */
  memory: number
  /** The last thing the person asked of it. */
  asked: string
}
export type Listing = { procs: Proc[]; now: number; note: string }

/** Something a window waits for the person with. */
export type Ask = {
  /** The helper that asks, by the name its files go by; none where Claude itself asks. */
  agent?: string
  /** The session, a slash, and what tells it from its others. */
  id: string
  /** Whose it is: the number its ninja wears, its name, and its folder. */
  number: number
  name: string
  place: string
  /** Whether it can be answered from another window: a permission, a question with choices, or not. */
  kind: 'permission' | 'question' | 'other'
  tool: string
  /** The helper that asks; empty where Claude does itself. */
  helper: string
  /** The whole of what is asked, line by line. */
  text: string
  options: { label: string; description: string }[]
  since: number
}
/** Everybody who waits, the longest first. */
export type Needs = { asks: Ask[]; now: number; note: string; isOff: boolean }

/** How many hearts each companion has for this person. */
export type Hearts = Record<PetName, number>

/** What Claude is doing, as a scene; `id` goes up with every change. */
export type Doing = { id: number; busy: Busy | 'roll' }
/** Something for the small ninja to play once. */
export type Beat = { id: number; name: WorkName }
/** A helper Claude sent out. */
export type Helper = { id: string; busy: Busy; name: string }
export type Said = { id: number; text: string }
/** The clock of the dashboard: `time` in milliseconds; at rest it does not tick. */
export type Pulse = { frame: number; time: number; isMoving: boolean }
/** The parts of the dojo. */
export type Room =
  'companions' | 'outfit' | 'season' | 'scrolls' | 'hall' | 'prompt' | 'settings' | 'needs'

export type Tone = 'gold' | 'blue' | 'violet' | 'green' | 'amber' | 'red' | 'faint'
/** A dojo one can go to: the one that windows share, or the camp of one at war. */
export type Tab = {
  id: string
  name: string
  isWar: boolean
  isHere: boolean
  /** Whether somebody there waits for the person. */
  isAsking: boolean
}
/** Who is out for a war, or for the wars of several windows. */
export type Force = { isArmed: boolean; soldiers: number; metsuke: number }
/** What the training hall says about who is in it. Places are in columns and rows of the hall. */
export type Hall = {
  /** Plates at the feet of those who are busy, `columns` wide; `more` shows while the pointer is on `spot`. */
  labels: { id: string; x: number; y: number; columns: number; text: string; more: string; tone: Tone; color?: string; spot: { x: number; y: number; columns: number; rows: number } }[]
  /** Whose plate the pointer asks for. */
  pointed: string | null
  /** Where the board on the wall takes words, and the last things that were done. */
  board: { x: number; y: number; width: number; height: number } | null
  lines: { text: string; tone: Tone }[]
  /** Everybody, for a terminal that shows no pictures. */
  crew: { id: string; act: string; text: string; tone: Tone }[]
  claude: 'idle' | 'working' | 'done'
  /** What Claude waits for from the person. */
  needs: string | null
  /** Tools used in the last turn, when it began and when it ended. */
  used: number
  startedAt: number
  endedAt: number
  helpers: number
  /** Open windows of Claude Code, and how many of them are at work. */
  windows: number
  working: number
  /** Which place the picture is of, 0 indoors, and how many train in a yard. */
  area: number
  outside: number
  /** Only there while a war is on and to be seen. */
  war?: Force
  /** The dojos to choose from, where there is more than one. */
  tabs?: Tab[]
  /** How often the hall was drawn anew in characters: its pane is drawn when this changes. */
  drawing?: number
}

declare module 'claude-code' {
  interface PluginState {
    flow: {
      keys: KeyCount
      /** Whether the session was started with `claude --dojo` and the dojo is still to open. */
      arrival: 'none' | 'waiting' | 'done'
      /** How many prompts were sent. */
      sent: number
      /** Null until they are read at the start of the session. */
      choices: Choices | null
      hearts: Hearts
      doing: Doing
      /** The last thing that happened. */
      beat: Beat | null
      helpers: Helper[]
      /** The last thing the ninja said. */
      said: Said | null
      /** How often something went well, and how often it did not. */
      cheers: number
      scares: number
      /** Whether this session was already greeted. */
      isGreeted: boolean
      /** Which part of the dojo is open. */
      room: Room
      /** Whether Claude is at work, for who waits in the dojo. */
      claude: 'idle' | 'working' | 'done'
      pulse: Pulse
      /** Whether the first prompt of this session was sent. */
      hasBegun: boolean
      /** What is said in the training hall, null until somebody has looked in. */
      hall: Hall | null
      /** Whether the dojo covers the window, so that nothing behind it needs to move. */
      isCovered: boolean
      listing: Listing
      needs: Needs
      /** How many other windows wait for the person, for the dashboard. */
      asking: number
      /** Null while there is no war. */
      campaign: Campaign | null
      table: WarTable
      /** Null while there is no war. Whether it is to be shown is a choice, `war` among the features. */
      warSight: WarSight | null
    }
  }
}
