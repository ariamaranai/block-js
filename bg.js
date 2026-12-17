chrome.commands.onCommand.addListener((_, { url }) => {
  let { javascript } = chrome.contentSettings;
  return javascript.get({ primaryUrl: url }, v =>
    javascript.set({
      primaryPattern: (new URL(url)).origin + "/*",
      setting: v.setting === "block" ? "allow" : "block"
    }, () =>
      chrome.tabs.reload()
    )
  )
});