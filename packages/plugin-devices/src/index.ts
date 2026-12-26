/**
 * @ifloom/plugin-devices — a phone, a laptop, a desk drawer: devices with apps
 * the game declares, badges, and opening one without leaving the room.
 *
 * An app is not a place. Opening it does not move the player or pass time;
 * what is done inside it costs what each action says. Locks still apply, so
 * "no phone at work" is a lock on `devices/open`.
 *
 * An app is built from sections, each one a thing the engine already has:
 * prose, actions (the same buttons a room has, with prices and reasons), a list
 * (the things of a kind, such as those the player owns, or the people the player can call), another plugin's view (a
 * messages channel, a feed), or a panel the UI draws by name.
 */
import {
  amountOf,
  artSrc,
  commandOf,
  entityDescription,
  entityImage,
  entityName,
  entitiesOf,
  holds,
  parseRef,
  pluginQuery,
  reasonOf,
  stringOf,
  whyNot,
  type ActionDef,
  type Amount,
  type Block,
  type Blocked,
  type Command,
  type CommandRef,
  type Condition,
  type Game,
  type GameState,
  type RenderedChoice,
  type SceneBeat,
} from '@ifloom/engine'
import {
  actionReferences,
  anyOf,
  arg,
  bindCurrent,
  defineCalls,
  defineData,
  definePlugin,
  list,
  renderAction,
  type CommandsOf,
  type ConditionsOf,
  type DefinedPlugin,
  type PluginContext,
  type PluginProblem,
  type Reference,
} from '@ifloom/engine/plugin'
import { SHAPES } from './shapes.ts'

/** A contact as the cast's `cast/contacts` query answers it, asked by name: the fields the contacts list reads. */
type Contact = { id: string; name: string; description: string | null; portrait: string | null; command: CommandRef }
/** A device the game declares in `data.devices.devices`, such as a phone or a laptop. Its apps name it in their `on`. */
export type DeviceDef = {
  /** The device's id, unique among the game's devices. */
  id: string
  /** The device's name. */
  name: string
  /** The device's frame, a name such as `'phone'` or `'laptop'` that a UI renders it in. The device's id if left out. */
  frame?: string
  /** Offers the device from the sidebar, when true. */
  sidebar?: boolean
  /** The picture behind the device's home screen. */
  wallpaper?: string
}

/** A section of an app, one entry of an app's `sections`. Each form is told apart by its key. */
export type Section =
  /** Words, written as a scene's body is, such as `{ blocks: [text('…'), { prose: 'bank.balance' }] }`. */
  | { blocks: Block[] }
  /**
   * Actions, as a location's are. One with a cost or effects runs as `{ type: 'action', id: 'devices/<id>' }`, so give
   * each an id no other app's action has.
   */
  | { actions: ActionDef[] }
  /**
   * The things of a kind, such as `{ things: { of: 'photo', where: { owned: '$' } } }` for the photos the player has.
   * `where` narrows them with `'$'` as each; every one of the kind in the game if left out.
   *
   * The things come in reverse entity order, so the newest made in play come first.
   */
  | { things: { of: string; where?: Condition } }
  /** The people the player has met and can call (the cast's `cast/contacts`), each with a Call button. Empty without the cast. */
  | { contacts: true }
  /** Another plugin's view, such as a messages channel or a feed, which a UI renders with that plugin's components. */
  | { plugin: string; with?: Record<string, unknown> }
  /** A panel a UI renders by name, as one the `panel` effect opens is, with the values it opens with. */
  | { panel: string; with?: Record<string, unknown> }

/** An app the game declares in `data.devices.apps`. Opening it changes no location and passes no time. */
export type AppDef = {
  /** The app's id, unique among the game's apps. */
  id: string
  /** The app's name. */
  name: string
  /** The app's icon, a name a UI maps to a picture. */
  icon: string
  /** The id of the device the app is on. */
  on: string
  /** The app's install condition. The app stays off the home screen until it holds. */
  when?: Condition
  /** The app's refusals. The first entry whose `when` holds disables the app with its reason, or leaves it off the home screen with `hide`. */
  blocked?: Blocked[]
  /**
   * The app's badge, a count or a dot. A count is an {@link Amount}, such as a value asked with its arguments
   * (`{ value: 'messages/unread', with: { channel: 'texts' } }`), a stat or a kv key's number.
   *
   * `{ when }` shows a dot while the condition holds.
   */
  badge?: Amount | { when: Condition }
  /** The app's sections, top to bottom. Each is a {@link Section}. */
  sections: Section[]
}

/**
 * The devices a save keeps out, each mapped to its open app, or null on its home screen. A device left out of `shown`
 * is put away.
 *
 * The plugin reads definitions from content.
 */
export type DevicesState = {
  /** The devices out, each id mapped to the open app's id, or null on the home screen. */
  shown: Record<string, string | null>
}

/** An app's section as the player sees it, in an {@link AppView}'s `sections`. Each form is told apart by its `type`. */
export type SectionView =
  /** Words, the section's blocks rendered as beats, and their words joined as `text` for a UI that renders no beats. */
  | { type: 'prose'; text: string; beats: SceneBeat[] }
  /** Actions, each rendered as a button. Actions whose `when` fails, or that a `hide` entry refuses, are left out. */
  | { type: 'actions'; actions: RenderedChoice[] }
  /** A list of things or contacts, each entry with a title, a line, a picture's path or null, and its buttons. */
  | {
      type: 'list'
      entries: { id: string; title: string; text: string; image: string | null; actions: RenderedChoice[] }[]
    }
  /** Another plugin's view, named by its plugin id, with the section's `with` (`{}` if left out). */
  | { type: 'plugin'; plugin: string; with: Record<string, unknown> }
  /** A panel named by its id, with the section's `with` (`{}` if left out). */
  | { type: 'panel'; panel: string; with: Record<string, unknown> }

/** An app as the player sees it, in a {@link DeviceView}'s `apps` and `open`. */
export type AppView = {
  /** The app's id. */
  id: string
  /** The app's name. */
  name: string
  /** The app's icon, a name a UI maps to a picture. */
  icon: string
  /** The app's badge, a count, a dot (`true`), or nothing (`0` or `false`). */
  badge: number | boolean
  /** The reason the app can't open now, from its `blocked` or a lock on `devices/open`. Left out when it can open. */
  disabled?: string
  /** The `devices/open` command that opens the app. */
  command: Command
  /** The app's sections. They're filled in only for the open app, and empty otherwise. */
  sections: SectionView[]
}

/** A device as the player sees it, in `view.plugins.devices.devices`. */
export type DeviceView = {
  /** The device's id. */
  id: string
  /** The device's name. */
  name: string
  /** The device's frame, such as `'phone'` or `'laptop'`. The device's id when it gives none. */
  frame: string
  /** True when the sidebar offers the device. */
  sidebar: boolean
  /** The device's `wallpaper` as written, or null when it has none. */
  wallpaper: string | null
  /** The device's badge, the sum of its apps' counts plus one for each dot. The sidebar button shows it. */
  badge: number
  /** The device's installed apps, in declared order. A `hide` entry that holds leaves an app out. */
  apps: AppView[]
  /** True while the device is out, on its home screen or an app. A UI renders a device only while it's shown. */
  shown: boolean
  /** The app open on the device while it's shown, or null on its home screen or while put away. */
  open: AppView | null
  /** The button that shows the device's home screen, from put away or from an app. Its label is the `devices/home` string, "Home". */
  home: RenderedChoice
  /** The button that puts the device away, labelled with the `devices/close` string, "Close". Null while the device isn't shown. */
  close: RenderedChoice | null
}

/** The devices as the player sees them, in `view.plugins.devices`. */
export type DevicesView = {
  /** The game's devices, in declared order, whether shown or not. */
  devices: DeviceView[]
}

/**
 * What content writes for each of the plugin's calls (from `CALLS`), its
 * queries' answers and its view, so a call with a misspelled argument fails
 * to compile.
 */
declare module '@ifloom/engine' {
  interface ConditionRegistry extends ConditionsOf<typeof CALLS> {}
  interface CommandRegistry extends CommandsOf<typeof CALLS> {}
  interface ViewRegistry {
    devices: DevicesView
  }
}

const ID = 'devices'

/** The plugin's two lists, as content writes them in `data.devices.devices` and `data.devices.apps` (a plugin's `data` holds its lists by name), with the words a player reads in each, for a translation's `words` table. */
const DATA = defineData(ID, {
  devices: list<DeviceDef>({ noun: 'device', words: { name: true } }),
  apps: list<AppDef>({ noun: 'app', words: { name: true, blocked: [{ reason: true }], sections: [{ blocks: 'blocks', actions: ['button'] }] } }),
})

/** The plugin's calls, and what each takes. */
const CALLS = defineCalls(ID, {
  conditions: {
    /** The `app` is open on a device that's shown; with `device` instead, that device is shown, on any screen. One or the other. */
    open: { app: arg.entry(DATA.apps).optional(), device: arg.entry(DATA.devices).optional() },
  },
  commands: {
    /** Open the app `id`, showing its device on it. Free: no time passes. */
    open: { id: arg.entry(DATA.apps) },
    /** Show the device `id` on its home screen, from put away or from an app. */
    home: { id: arg.entry(DATA.devices) },
    /** Put the device `id` away. */
    close: { id: arg.entry(DATA.devices) },
  },
})

/** Returns the game's devices, `data.devices.devices` from its content and packs, in declared order. */
export function devicesOf(game: Game): DeviceDef[] {
  return DATA.devices.all(game)
}

/** Returns the game's apps on every device, `data.devices.apps` from its content and packs, in declared order. */
export function appsOf(game: Game): AppDef[] {
  return DATA.apps.all(game)
}

/**
 * The plugin. Add it to the game's `plugins`, and put the devices and the
 * apps on them in the content's `data.devices.devices` and `data.devices.apps`, so
 * a mod can add an app or a device.
 */
function devicesPlugin(): DefinedPlugin<DevicesState, DevicesView> {
  const apps = appsOf
  const known = (game: Game, id: string) => DATA.devices.get(game, id) !== undefined

  function refusal(state: GameState, game: Game, app: AppDef | undefined): string | undefined {
    if (!app) return stringOf(game, 'devices/noSuchApp')
    if (!holds(state, game, app.when)) return stringOf(game, 'devices/notInstalled')
    const blocked = app.blocked?.find((entry) => holds(state, game, entry.when))
    return blocked ? reasonOf(game, blocked.reason) : undefined
  }

  /** Is something left off the screen by one of its `blocked` entries that hides? */
  function hides(state: GameState, game: Game, blocked: readonly Blocked[] | undefined): boolean {
    return Boolean(blocked?.some((entry) => entry.hide && holds(state, game, entry.when)))
  }

  function badgeOf(state: GameState, game: Game, app: AppDef): number | boolean {
    if (app.badge === undefined) return 0
    if (typeof app.badge === 'object' && 'when' in app.badge) return holds(state, game, app.badge.when)
    return amountOf(state, game, app.badge)
  }

  function sectionView(state: GameState, context: PluginContext<DevicesState>, app: AppDef, section: Section, index: number): SectionView {
    const { game } = context
    if ('blocks' in section) {
      const beats = context.beats(section.blocks, `${app.id}.${index}`)
      return { type: 'prose', text: beats.flatMap((beat) => ('text' in beat ? [beat.text] : [])).join('\n\n'), beats }
    }
    if ('actions' in section) {
      return {
        type: 'actions',
        actions: section.actions
          .filter((action) => holds(state, game, action.when) && !hides(state, game, action.blocked))
          .map((action) => renderAction(state, game, action, ID)),
      }
    }
    if ('things' in section) {
      const { of, where } = section.things
      return {
        type: 'list',
        entries: entitiesOf(state, game, of)
          .filter((ref) => parseRef(ref)?.kind === of && (where === undefined || holds(state, game, bindCurrent(where, ref))))
          .reverse()
          .map((ref) => {
            const image = entityImage(state, game, ref)
            return {
              id: ref,
              title: entityName(state, game, ref),
              text: entityDescription(state, game, ref) ?? '',
              image: image ? artSrc(image) : null,
              actions: [],
            }
          }),
      }
    }
    if ('contacts' in section) {
      return {
        type: 'list',
        // The cast's, asked by name: everyone met who can be called. None without the cast.
        entries: (pluginQuery<Contact[]>(game, 'cast/contacts')?.(state) ?? []).map((contact) => ({
          id: contact.id,
          title: contact.name,
          text: contact.description ?? '',
          image: contact.portrait,
          actions: [renderAction(state, game, { id: `call-${contact.id}`, label: stringOf(game, 'devices/call'), command: contact.command })],
        })),
      }
    }
    if ('plugin' in section) return { type: 'plugin', plugin: section.plugin, with: section.with ?? {} }
    return { type: 'panel', panel: section.panel, with: { ...section.with } }
  }

  function appView(state: GameState, context: PluginContext<DevicesState>, app: AppDef, open: boolean): AppView {
    const { game } = context
    return {
      id: app.id,
      name: app.name,
      icon: app.icon,
      badge: badgeOf(state, game, app),
      // The same answer opening it gets: the app's own `blocked`, and any lock on `devices/open`.
      disabled: whyNot(state, game, openApp(app.id)),
      command: commandOf(openApp(app.id)),
      sections: open ? app.sections.map((section, index) => sectionView(state, context, app, section, index)) : [],
    }
  }

  return definePlugin<DevicesState, DevicesView, typeof CALLS>({
    id: ID,
    version: 1,
    shapes: SHAPES,
    calls: CALLS,
    data: DATA,
    // The contacts section lists the cast's characters when the game has the cast.
    cooperates: ['cast'],
    strings: {
      noSuchApp: 'There is no such app.',
      notInstalled: 'That is not installed.',
      noSuchDevice: 'There is no such device.',
      notShown: 'That is put away.',
      call: 'Call',
      // The view's buttons.
      home: 'Home',
      close: 'Close',
    },
    start: () => ({ shown: {} }),
    conditions: {
      /** `{ 'devices/open': { app } }`: that app is open on a device that's shown; with `device` instead, that device is shown, on any screen. */
      open: (_state, { app, device }, { slice }) =>
        app !== undefined ? Object.values(slice.shown).includes(app) : device !== undefined && device in slice.shown,
    },
    commands: {
      /** `{ 'devices/open': { id } }`: open the app `id`, showing its device on it. Free: no time passes. */
      open: {
        whyNot: (state, { id }, { game }) => refusal(state, game, DATA.apps.get(game, id)),
        run: (_state, { id }, { slice, set, game }) => {
          const app = DATA.apps.get(game, id)!
          return set({ shown: { ...slice.shown, [app.on]: app.id } })
        },
      },
      /** `{ 'devices/home': { id } }`: show the device `id` on its home screen, from put away or from an app. */
      home: {
        whyNot: (_state, { id }, { game }) => (known(game, id) ? undefined : stringOf(game, 'devices/noSuchDevice')),
        run: (_state, { id }, { slice, set }) => set({ shown: { ...slice.shown, [id]: null } }),
      },
      /** `{ 'devices/close': { id } }`: put the device `id` away. */
      close: {
        whyNot: (_state, { id }, { game, slice }) => {
          if (!known(game, id)) return stringOf(game, 'devices/noSuchDevice')
          return id in slice.shown ? undefined : stringOf(game, 'devices/notShown')
        },
        run: (_state, { id }, { slice, set }) => {
          const { [id]: _away, ...rest } = slice.shown
          return set({ shown: rest })
        },
      },
    },
    // An app's action with a cost or effects is done as `devices/<id>`, from whichever app has it.
    action: (_state, id, { game }) =>
      apps(game)
        .flatMap((app) => app.sections.flatMap((section) => ('actions' in section ? section.actions : [])))
        .find((action) => action.id === id),
    // An app that could not be opened now — not installed, blocked, or a lock on
    // the device (no phone at work) — closes, so its buttons are not left live.
    // An app closed so goes back to its device's home screen; the device stays out.
    onCommand: (_before, after, { slice, set, game }) => {
      let shown = slice.shown
      for (const [device, id] of Object.entries(slice.shown)) {
        if (id && whyNot(after, game, openApp(id))) shown = { ...shown, [device]: null }
      }
      return shown === slice.shown ? after : set({ shown })
    },
    view: (state, context): DevicesView => ({
      devices: devicesOf(context.game).map((device): DeviceView => {
        const { slice, game } = context
        const installed = apps(game).filter((app) => app.on === device.id && holds(state, game, app.when) && !hides(state, game, app.blocked))
        const listed = installed.map((app) => appView(state, context, app, false))
        const out = device.id in slice.shown
        const openId = slice.shown[device.id] ?? null
        const openApp = installed.find((app) => app.id === openId)
        return {
          id: device.id,
          name: device.name,
          frame: device.frame ?? device.id,
          sidebar: Boolean(device.sidebar),
          wallpaper: device.wallpaper ?? null,
          badge: listed.reduce((sum, app) => sum + (typeof app.badge === 'number' ? app.badge : app.badge ? 1 : 0), 0),
          apps: listed,
          shown: out,
          open: out && openApp ? appView(state, context, openApp, true) : null,
          home: renderAction(state, game, { id: `home.${device.id}`, label: stringOf(game, `${ID}/home`), command: homeScreen(device.id) }),
          close: out ? renderAction(state, game, { id: `close.${device.id}`, label: stringOf(game, `${ID}/close`), command: closeApp(device.id) }) : null,
        }
      }),
    }),
    references: {
      // The condition asks after an app or a device: one of them.
      calls: (table, name, args) =>
        table === 'conditions' && name === 'open' && (args.app === undefined) === (args.device === undefined)
          ? [{ problem: '"devices/open" takes an app or a device, one of them' }]
          : [],
      content: (game) =>
        DATA.apps.content(game, (app) => [
          DATA.devices.ref(app.on),
          { when: app.when },
          ...(app.blocked ?? []).flatMap((entry): Reference[] => [{ when: entry.when }, { reason: entry.reason }]),
          ...(app.badge !== undefined && !(typeof app.badge === 'object' && 'when' in app.badge) ? [{ amount: app.badge }] : []),
          ...(typeof app.badge === 'object' && 'when' in app.badge ? [{ when: app.badge.when }] : []),
          ...app.sections.flatMap((section): Reference[] => {
            if ('things' in section) return [{ kind: section.things.of }, { when: bindCurrent(section.things.where, anyOf(section.things.of)) }]
            if ('panel' in section) return [{ openPanel: section.panel, with: section.with ?? {} }]
            if ('blocks' in section) return [{ blocks: section.blocks }]
            if ('actions' in section)
              return section.actions.map((action) => ({
                within: `action ${action.id}`,
                refs: [
                  ...actionReferences(action),
                  ...(action.each === undefined ? [] : [{ problem: 'an action in an app takes no each, since an app has no entities to put it on' }]),
                ],
              }))
            return []
          }),
        ]),
    },
    check: (game) => {
      const problems: PluginProblem[] = []
      const pluginIds = new Set((game.plugins ?? []).map((plugin) => plugin.id))
      for (const app of apps(game)) {
        const say = (what: string) => problems.push(DATA.apps.problem(app.id, what))
        for (const section of app.sections) {
          if ('plugin' in section && !pluginIds.has(section.plugin)) say(`the game has no plugin named "${section.plugin}"`)
        }
      }
      return problems
    },
  })
}

/** A command: open this app. */
const openApp = (app: string): CommandRef => CALLS.commands.open({ id: app })
/** A command: show this device on its home screen, from put away or from an app. */
const homeScreen = (device: string): CommandRef => CALLS.commands.home({ id: device })
/** A command: put this device away. */
const closeApp = (device: string): CommandRef => CALLS.commands.close({ id: device })
/** A condition: this app is open. */
const appOpen = (app: string): Condition => CALLS.conditions.open({ app })

/**
 * Returns the devices plugin, for the game's `plugins`. It cooperates with the cast, whose people a `contacts` section
 * lists.
 *
 * Content declares devices and apps in `data.devices.devices` and `data.devices.apps`, and the helpers write its calls,
 * such as `devices.open('camera')`.
 */
export const devices = Object.assign(devicesPlugin, {
  /** Returns the `devices/open` command, which opens the app and shows its device. It passes no time. */
  open: openApp,
  /** Returns the `devices/home` command, which shows the device on its home screen, from put away or from an app. */
  home: homeScreen,
  /** Returns the `devices/close` command, which puts the device away. */
  close: closeApp,
  /** Returns the `devices/open` condition, which holds while the app is open on a device that's shown. */
  appOpen,
})
