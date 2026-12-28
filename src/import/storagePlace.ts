// Import page: where the browser keeps an import on the disk. A web page cannot ask for that, so this
// is the browser's usual place, told from its user agent. DH2 addition, no CE counterpart.

export interface StoragePlace {
    browser: string
    /** the usual folder, null when it is not known */
    folder: string | null
    /** how to find it when it is not there */
    hint: string
}

type System = 'windows' | 'mac' | 'linux'

const CHROMIUM: Record<'Chrome' | 'Edge', Record<System, string>> = {
    Chrome: {
        windows: '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\File System',
        mac: '~/Library/Application Support/Google/Chrome/Default/File System',
        linux: '~/.config/google-chrome/Default/File System',
    },
    Edge: {
        windows: '%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\File System',
        mac: '~/Library/Application Support/Microsoft Edge/Default/File System',
        linux: '~/.config/microsoft-edge/Default/File System',
    },
}

const FIREFOX: Record<System, string> = {
    windows: '%APPDATA%\\Mozilla\\Firefox\\Profiles\\<your profile>\\storage\\default',
    mac: '~/Library/Application Support/Firefox/Profiles/<your profile>/storage/default',
    linux: '~/.mozilla/firefox/<your profile>/storage/default',
}

export function storagePlace(userAgent: string): StoragePlace {
    const system: System | null = /Android|iPhone|iPad/.test(userAgent)
        ? null
        : /Windows/.test(userAgent)
          ? 'windows'
          : /Macintosh/.test(userAgent)
            ? 'mac'
            : /Linux/.test(userAgent)
              ? 'linux'
              : null
    if (/Firefox\//.test(userAgent)) {
        return {
            browser: 'Firefox',
            folder: system && FIREFOX[system],
            hint: 'The page about:profiles shows your profile folder.',
        }
    }
    if (/Chrome\//.test(userAgent)) {
        const other = /OPR\/|Vivaldi\/|Electron\//.test(userAgent)
        const browser = /Edg\//.test(userAgent) ? 'Edge' : 'Chrome'
        return {
            browser: other ? 'this browser' : browser,
            folder: other || !system ? null : CHROMIUM[browser][system],
            hint: 'Not there (another profile, or a browser based on Chrome)? The page chrome://version shows your "Profile Path"; the import is in its folder "File System".',
        }
    }
    return {
        browser: 'this browser',
        folder: null,
        hint: 'It is part of the website data the browser keeps for this page.',
    }
}
