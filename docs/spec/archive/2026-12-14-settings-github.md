# Open Daily’s source repository in the default browser

## Why

The Source link in Settings currently opens GitHub in a separate Daily window. Users should be able to browse the repository with their usual GitHub session and keep Settings open where they left it.

## Spec

+ settings#source-opens-in-default-browser
About: The Settings window where users configure Daily and view app information.
The Source link in Settings → General → About opens https://github.com/scheron/Daily once per activation in the system default browser. Settings stays on General and Daily opens no additional window.
Why: The default browser gives users access to their usual GitHub session.
Done: Click the Source link once -> the repository opens once in the default browser, Settings stays on General and the number of Daily windows stays the same.
Done: Focus the Source link with the keyboard and press Enter once -> the repository opens once in the default browser, Settings stays on General and no new Daily window appears.
