{
  onunhandledrejection = e => (
    e.preventDefault(),
    runtime.onExtensionLoaded.dispatch()
  );
  let { commands, contentSettings, declarativeNetRequest, runtime, tabs, webRequest } = chrome;
  let { javascript } = contentSettings;
  let tabIds;
  let f = ($0, tab) => {
    let tabUrl = tab.url;
    let primaryPattern;
    return tabUrl[0] === "h" && javascript.get({ primaryUrl: tabUrl }, v => {
      ($0 || v.setting === "block") && (
        v = javascript.set({
          primaryPattern: primaryPattern = (new URL(tabUrl)).origin + "/*",
          setting: v.setting === "block" ? "allow" : "block"
        })
      );
      if ($0)
        return tabs.reload(tab.id);
      let tabId = tab.tabId;
      (tabIds ??= []).push(tabId);
      Promise.all([
        declarativeNetRequest.updateSessionRules({
          addRules: [{
            id: 65535,
            priority: 2147483647,
            action: { type: "block" },
            condition: {
              resourceTypes: ["main_frame"],
              requestMethods: ["get"],
              excludedInitiatorDomains: ["www.google.com"],
              responseHeaders: [{
                header: "cf-mitigated",
                values: ["challenge"]
              }],
              excludedTabIds: tabIds
            }
          }],
          removeRuleIds: [65534, 65535]
        }),
        new Promise(resolve =>
          tabs.get(tabId, $0 =>
            $0.status === "complete"
              ? resolve()
              : tabs.onUpdated.addListener($0 = (_tabId, info) =>
                  _tabId === tabId && info.status === "complete" &&
                  resolve(tabs.onUpdated.removeListener($0))
                )
          )
        ),
        v
      ])
      .then(() =>
        tabs.reload(tabId, () => {
          let onBeforeRequest = () => (
            primaryPattern && javascript.set({ primaryPattern, setting: "block" }),
            tabIds.splice(tabIds.indexOf(tabId), 1),
            declarativeNetRequest.updateSessionRules({
              addRules: [{
                id: 65534,
                priority: 2147483647,
                action: { type: "block" },
                condition: {
                  resourceTypes: ["main_frame"],
                  requestMethods: ["get"],
                  excludedInitiatorDomains: ["www.google.com"],
                  responseHeaders: [{
                    header: "cf-mitigated",
                    values: ["challenge"]
                  }],
                  tabIds: tabIds.length ? tabIds : null
                }
              }],
              removeRuleIds: [65534, 65535]
            }),
            webRequest.onBeforeRequest.removeListener(onBeforeRequest)
          );
          let tabsOnUpdated = (_tabId, info) =>
            (_tabId === tabId && info.status === "complete") && (
              primaryPattern
                 ? webRequest.onBeforeRequest.addListener(onBeforeRequest, {
                    types: ["main_frame"],
                    urls: ["<all_urls>"],
                    tabId
                  })
                  : onBeforeRequest(),
              tabs.onUpdated.removeListener(tabsOnUpdated)
            );
          tabs.onUpdated.addListener(tabsOnUpdated);
        })
      )
    });
  }
  commands.onCommand.addListener(f);
  declarativeNetRequest.onRuleMatchedDebug.addListener(({ rule, request }) =>
    rule.ruleId === 65534 &&
    request.documentLifecycle === "active" &&
    f(0, request)
  );
  runtime.onExtensionLoaded.addListener(() =>
    declarativeNetRequest.updateSessionRules({
      addRules: [{
        id: 65534,
        priority: 2147483647,
        action: { type: "block" },
        condition: {
          resourceTypes: ["main_frame"],
          requestMethods: ["get"],
          excludedInitiatorDomains: [
            "www.google.com"
          ],
          responseHeaders: [{
            header: "cf-mitigated",
            values: ["challenge"]
          }]
        }
      }],
      removeRuleIds: [65534, 65535]
    })
  )
}