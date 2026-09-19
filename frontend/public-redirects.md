This app is a single-page React build with no client-side router, so no rewrite
rule is strictly required. If you later add routing, add this rule in the Amplify
console under Hosting -> Rewrites and redirects:

  Source:  </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff2?|ttf|map|json)$)([^.]+$)/>
  Target:  /index.html
  Type:    200 (Rewrite)
