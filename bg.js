{
  onunhandledrejection = e => e.preventDefault(runtime.onExtensionLoaded.dispatch());
  let { commands, contentSettings, declarativeNetRequest, privacy, runtime, tabs, webRequest } = chrome;
  let { javascript } = contentSettings;
  let tabIds;
  let f = (flag, tabOrReq) => {
    let $0 = tabOrReq.url;
    let primaryPattern;
    return $0[0] === "h" && javascript.get({ primaryUrl: $0 }, v => {
      (flag || v.setting === "block") && (
        javascript.set({
          primaryPattern: primaryPattern = (new URL($0)).origin + "/*",
          setting: v.setting === "block" ? "allow" : "block"
        })
      );
      if (flag)
        return tabs.reload(tabOrReq.id);
      let tabId = tabOrReq.tabId;
      (tabIds ??= []).push(tabId);
      declarativeNetRequest.updateSessionRules({
        addRules: [{
          id: 2,
          priority: 2147483647,
          action: { type: "block" },
          condition: {
            resourceTypes: ["main_frame"],
            requestMethods: ["get"],
            responseHeaders: [{
              header: "cf-mitigated",
              values: ["challenge"]
            }],
            excludedTabIds: tabIds
          }
        }],
        removeRuleIds: [1, 2]
      });
      tabs.get(tabId, $1 =>
        $1.status === "complete"
          ? tabs.reload(tabId, $0)
          : tabs.onUpdated.addListener($1 = (_tabId, info) =>
            _tabId === tabId && info.status === "complete" && (
              tabs.onUpdated.removeListener($1),
              tabs.reload(tabId, $0)
            )
          )
      );
      return $0 = () =>
        tabs.onUpdated.addListener($0 = (_tabId, info) =>
          (_tabId === tabId && info.status === "complete") && (
            tabs.onUpdated.removeListener($0),
            $0 = () => (
              primaryPattern && javascript.set({ primaryPattern, setting: "block" }),
              tabIds.splice(tabIds.indexOf(tabId), 1),
              declarativeNetRequest.updateSessionRules({
                addRules: [{
                  id: 1,
                  priority: 2147483647,
                  action: { type: "block" },
                  condition: {
                    resourceTypes: ["main_frame"],
                    requestMethods: ["get"],
                    responseHeaders: [{
                      header: "cf-mitigated",
                      values: ["challenge"]
                    }],
                    tabIds: tabIds.length ? tabIds : null
                  }
                }],
                removeRuleIds: [1, 2]
              }),
              webRequest.onBeforeRequest.removeListener($0)
            ),
            primaryPattern
              ? webRequest.onBeforeRequest.addListener($0, {
                types: ["main_frame"],
                urls: ["<all_urls>"],
                tabId
              })
              : $0()
          )
        );
    });
  }
  commands.onCommand.addListener(f);
  declarativeNetRequest.onRuleMatchedDebug.addListener(({ rule, request }) =>
    rule.ruleId === 1 &&
    request.documentLifecycle === "active" &&
    f(0, request)
  );
  runtime.onExtensionLoaded.addListener(() => (
    declarativeNetRequest.updateSessionRules({
      addRules: [{
        id: 1,
        priority: 2147483647,
        action: { type: "block" },
        condition: {
          resourceTypes: ["main_frame"],
          requestMethods: ["get"],
          responseHeaders: [{
            header: "cf-mitigated",
            values: ["challenge"]
          }]
        }
      }],
      removeRuleIds: [1, 2]
    }),
    privacy.network.networkPredictionEnabled.set({ value: !1 })
  ))
}