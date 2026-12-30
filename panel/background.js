// A press on the krill opens the panel. This also swaps in a new version, once the panel is closed.
const SITE = ['https://krillion.io/*', 'https://www.krillion.io/*']
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})
// Tabs that were open before it was added or updated need the new reader.
chrome.runtime.onInstalled.addListener(async () => {
  for (const t of await chrome.tabs.query({ url: SITE })) chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['reader.js'] }).catch(() => {})
})
let open = 0; let ready = false
chrome.runtime.onConnect.addListener(p => { if (p.name !== 'panel') return; open++; p.onDisconnect.addListener(() => { open--; if (ready && open < 1) chrome.runtime.reload() }) })
chrome.runtime.onMessage.addListener(m => { if (m?.ready) ready = true })
